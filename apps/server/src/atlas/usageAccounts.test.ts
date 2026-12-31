import type { UsageRecord } from "@t3tools/provider-core/server/usage";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import * as Sqlite from "../persistence/Sqlite.ts";
import { UsageAggregator } from "../usage/usageAggregation.ts";
import { parseRateTable } from "../usage/usagePricing.ts";
import { AccountSessions, readAccountTurns, usageAccounts, withAccount } from "./usageAccounts.ts";

const at = (time: string) => `2026-01-02T${time}:00.000Z`;
const accounts = usageAccounts([
  { sessionId: "partagee", accountId: "pro", startedAt: at("11:00") },
  { sessionId: "partagee", accountId: "claudeAgent", startedAt: at("10:00") },
]);
const record = (time: string, outputTokens: number): UsageRecord => ({
  provider: "claude",
  timestampMs: Date.parse(at(time)),
  model: "modele",
  sessionId: "partagee",
  totals: {
    uncachedInputTokens: 0,
    cachedInputTokens: 0,
    cacheCreationTokens: 0,
    outputTokens,
    reasoningTokens: 0,
  },
  reportedCostUsd: null,
  speed: "standard",
  dedupeKey: null,
});

it("partage une session entre les comptes qui l'ont fait tourner", () => {
  const aggregator = new UsageAggregator({
    timeZone: "UTC",
    sinceDay: "2026-01-02",
    untilDay: "2026-01-02",
    rates: parseRateTable({}),
  });
  const sessions = new AccountSessions();
  for (const entry of [record("09:00", 1), record("10:30", 10), record("11:30", 100)]) {
    const accountId = accounts.at(entry.sessionId, entry.timestampMs);
    aggregator.add(entry, withAccount("/home/.claude/projects", accountId));
    sessions.add(accountId, entry.sessionId);
  }
  expect(
    aggregator
      .finish()
      .buckets.map(({ sourcePath, accountId, totals }) => [
        sourcePath,
        accountId,
        totals.outputTokens,
      ]),
  ).toEqual([
    ["/home/.claude/projects", undefined, 1],
    ["/home/.claude/projects", "claudeAgent", 10],
    ["/home/.claude/projects", "pro", 100],
  ]);
  expect(sessions.counts()).toEqual({ accountSessions: { "": 1, claudeAgent: 1, pro: 1 } });
});

it("ne dit rien d'une session que T3 n'a pas lancée", () => {
  expect(accounts.has("ailleurs")).toBe(false);
  expect(accounts.at("ailleurs", Date.parse(at("12:00")))).toBe("");
  expect(new AccountSessions().counts()).toEqual({});
});

it.effect("ne lit que les sessions où un compte ajouté a servi", () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const turns = [
      { session: "partagee", account: "claudeAgent" },
      { session: "partagee", account: "claudeAgent_pro" },
      { session: "perso", account: "claudeAgent" },
    ];
    for (const [index, { session, account }] of turns.entries()) {
      const id = String(index);
      yield* sql`
        INSERT INTO orchestration_v2_projection_provider_threads
          (provider_thread_id, provider, status, updated_at, payload_json, driver, provider_instance_id)
        VALUES (${id}, ${account}, 'idle', ${at("10:00")}, '{}', 'claudeAgent', ${account})`;
      yield* sql`
        INSERT INTO orchestration_v2_projection_run_attempts
          (attempt_id, thread_id, run_id, attempt_ordinal, root_node_id, provider,
           provider_thread_id, status, payload_json, provider_instance_id)
        VALUES (${id}, 'fil', ${id}, 1, 'noeud', ${account}, ${id}, 'completed',
          ${JSON.stringify({ nativeThreadId: session, startedAt: at("10:00") })}, ${account})`;
    }
    const read = yield* readAccountTurns(sql);
    expect(read.map(({ sessionId, accountId }) => [sessionId, accountId]).toSorted()).toEqual([
      ["partagee", "claudeAgent"],
      ["partagee", "claudeAgent_pro"],
    ]);
  }).pipe(Effect.provide(Sqlite.layerMemory)),
);
