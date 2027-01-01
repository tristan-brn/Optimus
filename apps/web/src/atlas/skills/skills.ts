// [Optimus] O6 : les skills que la session a dans son contexte.
import { type GraphThreadEntry } from "@t3tools/contracts/atlas";

/** Chargé par l'agent, ou lu en entier. Un compactage vide le contexte : seul ce qui revient après compte. */
export function loadedSkills(entries: ReadonlyArray<GraphThreadEntry>): ReadonlyArray<string> {
  const names = new Set<string>();
  for (const entry of entries) {
    if (!("path" in entry)) names.clear();
    else if (!entry.lines) {
      const name = /([^/]+)\/SKILL\.md$/i.exec(entry.path)?.[1];
      if (name) names.add(name);
    }
  }
  return [...names];
}
