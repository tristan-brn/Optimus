// oxlint-disable effecttsgo/node-builtin-import -- une empreinte pour nommer le fichier.
// [Optimus] O4 : le fichier de chaque note du bloc-notes.
import * as NodeCrypto from "node:crypto";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";

/** Null : ce n'est pas une note. L'identifiant ne sert jamais de chemin, seule son empreinte. */
export function noteFileName(scope: string | null, id: string | null) {
  if (scope === "general") return "general.txt";
  if ((scope !== "project" && scope !== "session") || !id) return null;
  return `${scope}-${NodeCrypto.hash("sha256", id).slice(0, 32)}.txt`;
}

export const readNote = Effect.fn("OptimusNotes.read")(function* (filePath: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readFileString(filePath).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "NotFound",
      () => Effect.succeed(""),
    ),
  );
});
