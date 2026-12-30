// oxlint-disable effecttsgo/node-builtin-import -- appelé hors d'Effect, à la création de la fenêtre.
// [Atlas] A21 : sans ces détails, épingler la fenêtre épingle electron.exe nu (icône Electron, lance Electron seul).
import * as NodePath from "node:path";
import type * as Electron from "electron";

export function atlasTaskbarDetails(mainScript: string): Electron.AppDetailsOptions {
  const root = NodePath.win32.resolve(mainScript, "../../../..");
  return {
    appId: "com.t3tools.t3code", // celui de DesktopEnvironment, sinon la fenêtre quitte son groupe
    appIconPath: `${root}\\assets\\prod\\optimus.ico`,
    appIconIndex: 0,
    // Le lanceur, pour recompiler si le code a changé, comme le raccourci du Bureau.
    relaunchCommand: `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${root}\\optimus\\lancer.ps1"`,
    relaunchDisplayName: "Optimus",
  };
}

/** Seulement pour l'app Windows lancée depuis le code source (`electron main.cjs`), hors développement. */
export function applyAtlasTaskbar(window: Electron.BrowserWindow): void {
  const mainScript = process.argv.slice(1).find((arg) => !arg.startsWith("-"));
  if (!process.defaultApp || process.env.VITE_DEV_SERVER_URL || !mainScript) return;
  window.setAppDetails(atlasTaskbarDetails(mainScript));
}
