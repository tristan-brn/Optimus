// [Atlas] A26 : lettres des menus clic droit.
import { expect, it } from "vite-plus/test";
import { menuLetters } from "./menuLetters";

it("donne une lettre distincte par entrée, l'initiale d'un mot d'abord", () => {
  expect(
    menuLetters(["Pin thread", "Settle thread", "Snooze", "Rename thread", "Regenerate title"]),
  ).toEqual(["P", "S", "N", "R", "T"]);
  expect(menuLetters(["", "Copy"])).toEqual([null, "C"]);
});
