// oxlint-disable effecttsgo/node-builtin-import -- lit les fichiers source de T3.
// [Atlas] A21 : épingler la fenêtre doit épingler Optimus, pas electron.exe.
import * as NodeFS from "node:fs";
import { expect, it } from "vite-plus/test";
import { atlasTaskbarDetails } from "./taskbar.ts";

it("la fenêtre se relance avec Optimus et son icône", () => {
  expect(atlasTaskbarDetails("C:\\a b\\apps\\desktop\\dist-electron\\main.cjs")).toEqual({
    appId: "com.t3tools.t3code",
    appIconPath: "C:\\a b\\assets\\prod\\optimus.ico",
    appIconIndex: 0,
    relaunchCommand:
      'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\\a b\\optimus\\lancer.ps1"',
    relaunchDisplayName: "Optimus",
  });
});

it("l'identifiant et l'icône sont ceux de l'app", () => {
  const read = (path: string) => NodeFS.readFileSync(new URL(path, import.meta.url), "utf8");
  expect(read("../app/DesktopEnvironment.ts")).toContain('"com.t3tools.t3code"');
  expect(read("../electron/ElectronWindow.ts")).toContain("applyAtlasTaskbar(window)");
  expect(NodeFS.existsSync(new URL("../../../../assets/prod/optimus.ico", import.meta.url))).toBe(
    true,
  );
  expect(NodeFS.existsSync(new URL("../../../../optimus/lancer.ps1", import.meta.url))).toBe(true);
});
