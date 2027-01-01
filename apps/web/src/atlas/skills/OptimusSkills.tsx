// [Optimus] O6 : dans le panneau de détails, les skills chargés dans la session.
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import * as Schema from "effect/Schema";
import { BoxIcon, ChevronDownIcon } from "lucide-react";

import { ThreadDetailsControl } from "../../components/chat/ThreadDetailsControl";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
} from "../../components/chat/threadDetailsPanelStyles";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { cn } from "../../lib/utils";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { useThreadEntries } from "../graph/graphStore";
import { loadedSkills } from "./skills";

export function OptimusSkills({ thread }: { readonly thread: ScopedThreadRef }) {
  // Seules les sessions de cet ordinateur se lisent.
  const isHere = usePrimaryEnvironmentId() === thread.environmentId;
  const entries = useThreadEntries(isHere ? thread : null);
  return entries === null ? null : <SkillsList names={loadedSkills(entries)} />;
}

export function SkillsList({ names }: { readonly names: ReadonlyArray<string> }) {
  const [open, setOpen] = useLocalStorage("optimus:skills:open", true, Schema.Boolean);
  const isEmpty = names.length === 0;
  return (
    <div data-atlas="O6" className="border-t border-border/65 p-2">
      <ThreadDetailsControl
        aria-expanded={open && !isEmpty}
        disabled={isEmpty}
        onClick={() => setOpen(!open)}
      >
        <BoxIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        Skills chargés
        <span className="ms-auto text-xs text-muted-foreground tabular-nums">
          {isEmpty ? "Aucun" : names.length}
        </span>
        {isEmpty ? null : (
          <ChevronDownIcon
            aria-hidden
            className={cn(THREAD_DETAILS_PANEL_CHEVRON_CLASS, open && "rotate-180")}
          />
        )}
      </ThreadDetailsControl>
      {open && !isEmpty ? (
        <ul className="px-2.5 pb-1 text-xs text-muted-foreground">
          {names.map((name) => (
            <li key={name} className="truncate py-0.5 ps-6">
              {name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
