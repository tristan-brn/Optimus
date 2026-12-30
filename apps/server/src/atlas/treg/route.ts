// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-fetch -- lit la connexion de la CLI treg, puis son API.
// [Optimus] O1 : GET /api/atlas/treg : solde et derniers débits ; avec ?period= : dépenses par API.
// La clé treg reste sur le serveur : seuls des montants et des noms d'API en sortent.
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { TREG_PERIODS } from "@t3tools/contracts/atlas";
import { AuthOrchestrationReadScope } from "@t3tools/contracts/auth";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";

import { authenticateRawRouteWithScope } from "../../http.ts";
import { requestUrl } from "../../requestUrl.ts";
import { readTregSpend, readTregUsage, type TregConfig, type TregGet } from "./treg.ts";

const configFile = NodePath.join(NodeOS.homedir(), ".treg", "config.json");

/** `null` : treg n'est pas connecté sur ce PC. */
async function answer(periodName: string | null, now: number) {
  const config = await NodeFSP.readFile(configFile, "utf8").then(
    (text) => JSON.parse(text) as TregConfig,
    () => null,
  );
  if (!config?.token) return null;
  const { token, active_org: slug } = config;
  const get: TregGet = async (path) => {
    const response = await fetch(new URL(path, config.base_url), {
      headers: { "x-treg-token": token, ...(slug ? { "x-treg-org": slug } : {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`treg ${response.status}`);
    return response.json();
  };
  const period = TREG_PERIODS.find((one) => one === periodName);
  return period ? readTregSpend(get, slug, period, now) : readTregUsage(get, slug);
}

export const layer = HttpRouter.add(
  "GET",
  "/api/atlas/treg",
  Effect.gen(function* () {
    yield* authenticateRawRouteWithScope(AuthOrchestrationReadScope);
    const request = yield* HttpServerRequest.HttpServerRequest;
    const period = Option.getOrUndefined(requestUrl(request))?.searchParams.get("period") ?? null;
    const now = yield* Clock.currentTimeMillis;
    const reply = yield* Effect.promise(() =>
      answer(period, now).then(
        (body) => ({ body: JSON.stringify(body), status: 200 }),
        () => ({ body: "null", status: 502 }),
      ),
    );
    return HttpServerResponse.text(reply.body, {
      status: reply.status,
      contentType: "application/json",
    });
  }),
);
