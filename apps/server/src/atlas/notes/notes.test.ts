// [Optimus] O4 : le fichier de chaque note, et le branchement de la route.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { noteFileName, readNote } from "./notes.ts";

it("donne un fichier par note, sans jamais utiliser l'identifiant comme chemin", () => {
  expect(noteFileName("general", "ignoré")).toBe("general.txt");
  expect(noteFileName("project", "a")).not.toBe(noteFileName("session", "a"));
  expect(noteFileName("project", "a")).not.toBe(noteFileName("project", "b"));
  expect(noteFileName("session", "../../settings")).toMatch(/^session-[0-9a-f]{32}\.txt$/);
  expect(noteFileName("session", "")).toBeNull();
  expect(noteFileName("autre", "a")).toBeNull();
});

it.effect("rend une note vide tant qu'elle n'existe pas, puis ce qui a été écrit", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const filePath = path.join(yield* fs.makeTempDirectoryScoped(), "notes", "general.txt");
    expect(yield* readNote(filePath)).toBe("");
    yield* writeFileStringAtomically({ filePath, contents: "à faire\nété" });
    expect(yield* readNote(filePath)).toBe("à faire\nété");
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.effect("reste branché au serveur", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const server = yield* fs.readFileString(path.join(import.meta.dirname, "../../server.ts"));
    expect(server).toContain("OptimusNotesRoute.layer");
  }).pipe(Effect.provide(NodeServices.layer)),
);
