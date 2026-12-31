// [Optimus] O4 : les notes ouvertes. Une seule copie par note, pour que deux panneaux montrent le même texte,
// et l'enregistrement continue quand le panneau se ferme.
import { create } from "zustand";

import { atlasRequest } from "../request";

export type NoteScope = "general" | "session" | "project";
export interface NoteRef {
  readonly scope: NoteScope;
  readonly id: string;
}
interface Note {
  readonly text: string;
  readonly status: "loading" | "unreadable" | "saved" | "saving" | "unsaved";
}

const SAVE_DELAY_MS = 500;
const RETRY_DELAY_MS = 5_000;

export const noteKey = ({ scope, id }: NoteRef) => (scope === "general" ? scope : `${scope}:${id}`);

/** `send` lit une note, ou l'enregistre quand un texte est donné. */
export function createNotes(send: (note: NoteRef, text?: string) => Promise<Response>) {
  const useNotes = create<Readonly<Record<string, Note | undefined>>>()(() => ({}));
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const sending = new Set<string>();
  const setNote = (key: string, note: Note) => useNotes.setState({ [key]: note });
  const request = async (note: NoteRef, text?: string) => {
    const response = await send(note, text);
    if (!response.ok) throw new Error(`notes ${response.status}`);
    return response;
  };

  /** Relit la note, sauf si ce qui est à l'écran n'est pas encore enregistré. */
  async function loadNote(note: NoteRef) {
    const key = noteKey(note);
    const before = useNotes.getState()[key];
    if (before?.status === "saving" || before?.status === "unsaved") return;
    if (before?.status !== "saved") setNote(key, { text: "", status: "loading" });
    const shown = useNotes.getState()[key];
    const text = await request(note)
      .then((response) => response.text())
      .catch(() => null);
    // Modifiée pendant la lecture : garder ce qui vient d'être écrit.
    if (useNotes.getState()[key] !== shown) return;
    if (text !== null) setNote(key, { text, status: "saved" });
    // Sans avoir lu la note, écrire effacerait son contenu.
    else if (before?.status !== "saved") setNote(key, { text: "", status: "unreadable" });
  }

  const saveLater = (note: NoteRef, delay: number) => {
    const key = noteKey(note);
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => void saveNote(note), delay),
    );
  };

  function editNote(note: NoteRef, text: string) {
    setNote(noteKey(note), { text, status: "saving" });
    saveLater(note, SAVE_DELAY_MS);
  }

  /** Un seul envoi à la fois par note : un ancien texte n'arrive jamais après un nouveau. */
  async function saveNote(note: NoteRef) {
    const key = noteKey(note);
    const current = useNotes.getState()[key];
    if (current?.status !== "saving" && current?.status !== "unsaved") return;
    clearTimeout(timers.get(key));
    if (sending.has(key)) return saveLater(note, SAVE_DELAY_MS);
    sending.add(key);
    const saved = await request(note, current.text).then(
      () => true,
      () => false,
    );
    sending.delete(key);
    if (useNotes.getState()[key]?.text !== current.text) return;
    setNote(key, { text: current.text, status: saved ? "saved" : "unsaved" });
    if (!saved) saveLater(note, RETRY_DELAY_MS);
  }

  return { useNotes, loadNote, editNote, saveNote };
}

export const { useNotes, loadNote, editNote, saveNote } = createNotes((note, text) =>
  atlasRequest(
    "/api/atlas/notes",
    { scope: note.scope, ...(note.scope === "general" ? {} : { id: note.id }) },
    text === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(text),
        },
  ),
);
