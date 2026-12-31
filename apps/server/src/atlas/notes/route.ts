// [Optimus] O4 : GET et POST /api/atlas/notes?scope=&id= : une note du bloc-notes, un fichier texte par note
// dans le dossier de données d'Optimus.
import { AuthOrchestrationOperateScope, AuthOrchestrationReadScope } from "@t3tools/contracts/auth";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";

import * as ServerConfig from "../../config.ts";
import { authenticateRawRouteWithScope } from "../../http.ts";
import { requestUrl } from "../../requestUrl.ts";
import { noteFileName, readNote } from "./notes.ts";

const MAX_NOTE_BYTES = 1_000_000;

const noteFile = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const params = Option.getOrUndefined(requestUrl(request))?.searchParams;
  const name = noteFileName(params?.get("scope") ?? null, params?.get("id") ?? null);
  const { stateDir } = yield* ServerConfig.ServerConfig;
  const path = yield* Path.Path;
  return name === null ? null : path.join(stateDir, "optimus-notes", name);
});

const failed = (message: string) =>
  Effect.catchCause((cause) =>
    Effect.logWarning(message, cause).pipe(Effect.as(HttpServerResponse.empty({ status: 500 }))),
  );

const readRoute = HttpRouter.add(
  "GET",
  "/api/atlas/notes",
  Effect.gen(function* () {
    yield* authenticateRawRouteWithScope(AuthOrchestrationReadScope);
    const filePath = yield* noteFile;
    if (filePath === null) return HttpServerResponse.empty({ status: 400 });
    return yield* readNote(filePath).pipe(
      Effect.map((text) =>
        HttpServerResponse.text(text, { headers: { "cache-control": "no-store" } }),
      ),
      failed("Could not read a note"),
    );
  }),
);

const writeRoute = HttpRouter.add(
  "POST",
  "/api/atlas/notes",
  Effect.gen(function* () {
    yield* authenticateRawRouteWithScope(AuthOrchestrationOperateScope);
    const request = yield* HttpServerRequest.HttpServerRequest;
    // Un autre site ne peut pas envoyer ce type sans l'accord du serveur.
    if (!request.headers["content-type"]?.startsWith("application/json"))
      return HttpServerResponse.empty({ status: 415 });
    const filePath = yield* noteFile;
    if (filePath === null) return HttpServerResponse.empty({ status: 400 });
    return yield* request.json.pipe(
      Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.bytes(MAX_NOTE_BYTES)),
      Effect.flatMap((text) =>
        typeof text === "string"
          ? writeFileStringAtomically({ filePath, contents: text }).pipe(
              Effect.as(HttpServerResponse.empty({ status: 204 })),
            )
          : Effect.succeed(HttpServerResponse.empty({ status: 400 })),
      ),
      failed("Could not save a note"),
    );
  }),
);

export const layer = Layer.mergeAll(readRoute, writeRoute);
