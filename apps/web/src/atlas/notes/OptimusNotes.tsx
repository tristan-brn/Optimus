// [Optimus] O4 : bloc-notes sous le panneau de détails, avec une note générale, une par session et une par projet.
import * as Schema from "effect/Schema";
import { ChevronDownIcon, NotebookPenIcon, XIcon } from "lucide-react";
import { useEffect } from "react";

import { ThreadDetailsControl } from "../../components/chat/ThreadDetailsControl";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
} from "../../components/chat/threadDetailsPanelStyles";
import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/textarea";
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { cn } from "../../lib/utils";
import { editNote, loadNote, noteKey, saveNote, useNotes, type NoteScope } from "./notes";

const useNotesOpen = () => useLocalStorage("optimus:notes:open", false, Schema.Boolean);
const NoteScopeSchema = Schema.Literals(["general", "session", "project"]);

const TABS: ReadonlyArray<{ readonly scope: NoteScope; readonly label: string }> = [
  { scope: "general", label: "Général" },
  { scope: "session", label: "Session" },
  { scope: "project", label: "Projet" },
];
const STATUS = {
  loading: "Lecture…",
  unreadable: "",
  saved: "Enregistré",
  saving: "Enregistrement…",
  unsaved: "Pas enregistré, nouvel essai…",
} as const;

export function OptimusNotesRow() {
  const [open, setOpen] = useNotesOpen();
  return (
    <div data-atlas="O4" className="border-t border-border/65 p-2">
      <ThreadDetailsControl aria-expanded={open} onClick={() => setOpen(!open)}>
        <NotebookPenIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        Bloc-notes
        <ChevronDownIcon
          aria-hidden
          className={cn(THREAD_DETAILS_PANEL_CHEVRON_CLASS, "ms-auto", open && "rotate-180")}
        />
      </ThreadDetailsControl>
    </div>
  );
}

interface NotesProps {
  readonly sessionId: string;
  readonly projectId: string;
  readonly projectName: string | undefined;
}

export function OptimusNotes(props: NotesProps) {
  const [open, setOpen] = useNotesOpen();
  return open ? <NotesCard {...props} onClose={() => setOpen(false)} /> : null;
}

function NotesCard({
  sessionId,
  projectId,
  projectName,
  onClose,
}: NotesProps & { readonly onClose: () => void }) {
  const [scope, setScope] = useLocalStorage<NoteScope, NoteScope>(
    "optimus:notes:tab",
    "general",
    NoteScopeSchema,
  );
  const id = scope === "session" ? sessionId : scope === "project" ? projectId : "";
  const ref = { scope, id };
  const key = noteKey(ref);
  const note = useNotes((notes) => notes[key]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the shown note from the server when it changes
  useEffect(() => {
    void loadNote({ scope, id });
  }, [scope, id]);
  const audience = {
    general: "Toutes les sessions",
    session: "Cette session seulement",
    project: projectName ? `Sessions du projet ${projectName}` : "Sessions de ce projet",
  }[scope];
  return (
    <section
      data-atlas="O4"
      aria-label="Bloc-notes"
      className="dropdown-glass flex min-h-32 flex-col gap-1 overflow-hidden rounded-2xl p-2"
    >
      <div className="flex shrink-0 items-center gap-1">
        <ToggleGroup
          aria-label="Note affichée"
          className="min-w-0 flex-1"
          value={[scope]}
          onValueChange={(next) => {
            const tab = TABS.find((one) => one.scope === next[0]);
            if (tab) setScope(tab.scope);
          }}
        >
          {TABS.map((tab) => (
            <Toggle key={tab.scope} value={tab.scope} className="flex-1">
              {tab.label}
            </Toggle>
          ))}
        </ToggleGroup>
        <Button size="icon-xs" variant="ghost" aria-label="Fermer le bloc-notes" onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      {note?.status === "unreadable" ? (
        <div className="flex flex-col items-start gap-2 p-2.5 text-xs text-muted-foreground">
          Impossible de lire cette note.
          <Button size="xs" variant="outline" onClick={() => void loadNote(ref)}>
            Réessayer
          </Button>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto text-sm">
          <Textarea
            key={key}
            unstyled
            rows={8}
            aria-label={`Note : ${audience}`}
            placeholder="Écris une note…"
            disabled={note === undefined || note.status === "loading"}
            value={note?.text ?? ""}
            onChange={(event) => editNote(ref, event.currentTarget.value)}
            onBlur={() => void saveNote(ref)}
          />
        </div>
      )}
      <div className="flex shrink-0 justify-between gap-3 px-2.5 pb-0.5 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{audience}</span>
        <span role="status" className="shrink-0">
          {STATUS[note?.status ?? "loading"]}
        </span>
      </div>
    </section>
  );
}
