import { expect, it } from "vite-plus/test";

import panel from "../../components/chat/ThreadDetailsPanel.tsx?raw";
import { loadedSkills } from "./skills";

const read = (path: string, more = {}) => ({ path, at: 0, tokens: 1, full: 1, ...more });

it("donne les skills encore dans le contexte, une fois chacun", () => {
  const before = [read("C:/x/skills/master/SKILL.md", { isLoaded: true })];
  expect(loadedSkills(before)).toEqual(["master"]);
  expect(
    loadedSkills([
      ...before,
      { at: 1, before: 9, after: 1 },
      read("C:/x/skills/en-bref/SKILL.md", { isLoaded: true }),
      read("C:/x/skills/en-bref/SKILL.md"),
      read("C:/x/skills/treg/SKILL.md", { lines: [1, 5] }),
      read("C:/x/CLAUDE.md", { isLoaded: true }),
    ]),
  ).toEqual(["en-bref"]);
});

it("reste branché dans le panneau de détails", () => {
  expect(panel).toContain("<OptimusSkills");
});
