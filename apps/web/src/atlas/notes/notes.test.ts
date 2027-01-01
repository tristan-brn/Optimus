import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import card from "../../components/chat/ThreadDetailsCard.tsx?raw";
import panel from "../../components/chat/ThreadDetailsPanel.tsx?raw";
import editor from "../../components/ComposerPromptEditorTiptap.tsx?raw";

import { createNotes, noteKey, type NoteRef } from "./notes";

const server = { files: new Map<string, string>(), down: false };
const { useNotes, loadNote, editNote } = createNotes(async (note, text) => {
  if (server.down) throw new Error("hors ligne");
  if (text === undefined) return new Response(server.files.get(noteKey(note)) ?? "");
  server.files.set(noteKey(note), text);
  return new Response(null, { status: 204 });
});

const status = (note: NoteRef) => useNotes.getState()[noteKey(note)]?.status;
beforeEach(() => {
  vi.useFakeTimers();
  server.down = false;
  server.files.clear();
});
afterEach(() => vi.useRealTimers());

it("enregistre seule, une note par projet", async () => {
  const [a, b] = [
    { scope: "project", id: "a" },
    { scope: "project", id: "b" },
  ] as const;
  await loadNote(a);
  editNote(a, "un");
  editNote(a, "un deux");
  await vi.runAllTimersAsync();
  await loadNote(b);
  expect(server.files).toEqual(new Map([["project:a", "un deux"]]));
  expect(status(a)).toBe("saved");
  expect(useNotes.getState()[noteKey(b)]?.text).toBe("");
});

it("garde le texte et réessaie quand l'enregistrement échoue", async () => {
  const note = { scope: "session", id: "s" } as const;
  await loadNote(note);
  server.down = true;
  editNote(note, "à ne pas perdre");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(status(note)).toBe("unsaved");
  await loadNote(note);
  expect(useNotes.getState()[noteKey(note)]?.text).toBe("à ne pas perdre");
  server.down = false;
  await vi.runAllTimersAsync();
  expect(server.files.get("session:s")).toBe("à ne pas perdre");
});

it("ne montre pas une note vide quand elle n'a pas pu être lue", async () => {
  const note = { scope: "session", id: "illisible" } as const;
  server.down = true;
  await loadNote(note);
  expect(status(note)).toBe("unreadable");
});

it("reste branché dans le panneau de détails", () => {
  expect(panel).toContain("<OptimusNotesRow");
  expect(panel).toContain("<OptimusNotes\n");
  expect(card).toContain("{below}");
});

it("écrit avec l'éditeur des messages, sans être pris pour lui : Ctrl + Entrée enverrait le message", () => {
  expect(editor).toContain('"data-testid": props.testId ?? "composer-editor"');
});
