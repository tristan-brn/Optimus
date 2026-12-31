// [Optimus] O2 : deux comptes peuvent partager un dossier (l'un connecté par jeton). Les fichiers de
// session ne disent pas lequel a payé ; les tours enregistrés par T3, si.
import * as Effect from "effect/Effect";
import type * as SqlClient from "effect/sql/SqlClient";

export interface AccountTurn {
  readonly sessionId: string;
  readonly accountId: string;
  readonly startedAt: string;
}

const SEPARATOR = "\u0001";

/** Les tours des seules sessions où un compte ajouté a servi ; le reste revient au compte par défaut. */
export const readAccountTurns = (sql: SqlClient.SqlClient) =>
  sql<AccountTurn>`
    WITH turns AS (
      SELECT
        json_extract(attempt.payload_json, '$.nativeThreadId') AS "sessionId",
        attempt.provider_instance_id AS "accountId",
        json_extract(attempt.payload_json, '$.startedAt') AS "startedAt",
        provider_thread.driver AS driver
      FROM orchestration_v2_projection_run_attempts AS attempt
      JOIN orchestration_v2_projection_provider_threads AS provider_thread
        ON provider_thread.provider_thread_id = attempt.provider_thread_id
      WHERE json_extract(attempt.payload_json, '$.nativeThreadId') IS NOT NULL
        AND json_extract(attempt.payload_json, '$.startedAt') IS NOT NULL
    )
    SELECT "sessionId", "accountId", "startedAt" FROM turns
    WHERE "sessionId" IN (SELECT "sessionId" FROM turns WHERE "accountId" <> driver)
  `.pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning("Could not read which account ran each session", cause).pipe(
        Effect.as<readonly AccountTurn[]>([]),
      ),
    ),
  );

export function usageAccounts(turns: readonly AccountTurn[]) {
  const bySession = new Map<string, { readonly at: number; readonly accountId: string }[]>();
  for (const { sessionId, accountId, startedAt } of turns) {
    const at = Date.parse(startedAt);
    if (Number.isNaN(at)) continue;
    const list = bySession.get(sessionId) ?? [];
    list.push({ at, accountId });
    bySession.set(sessionId, list);
  }
  for (const list of bySession.values()) list.sort((a, b) => a.at - b.at);
  return {
    has: (sessionId: string) => bySession.has(sessionId),
    /** Le compte du dernier tour commencé avant ce moment ; vide si T3 n'en sait rien. */
    at: (sessionId: string, timestampMs: number): string =>
      bySession.get(sessionId)?.findLast(({ at }) => at <= timestampMs)?.accountId ?? "",
  };
}

export const withAccount = (sourcePath: string, accountId: string) =>
  accountId === "" ? sourcePath : `${sourcePath}${SEPARATOR}${accountId}`;

export function splitAccount(source: string) {
  const [sourcePath = "", accountId] = source.split(SEPARATOR);
  return {
    ...(sourcePath === "" ? {} : { sourcePath }),
    ...(accountId === undefined ? {} : { accountId }),
  };
}

/** Sessions distinctes par compte ; absent quand aucun compte ajouté n'a servi. */
export class AccountSessions {
  readonly #byAccount = new Map<string, Set<string>>();

  add(accountId: string, sessionId: string): void {
    const sessions = this.#byAccount.get(accountId) ?? new Set();
    this.#byAccount.set(accountId, sessions.add(sessionId));
  }

  counts() {
    if ([...this.#byAccount.keys()].every((accountId) => accountId === "")) return {};
    return {
      accountSessions: Object.fromEntries(
        [...this.#byAccount].map(([accountId, sessions]) => [accountId, sessions.size]),
      ),
    };
  }
}
