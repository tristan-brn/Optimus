import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { USAGE_CONTRACT_VERSION, UsageDay, type UsageSummary } from "@t3tools/contracts/usage";
import { expect, it } from "vite-plus/test";

import usagePage from "../../components/usage/UsagePage.tsx?raw";
import { mergeAnsweredUsage } from "@t3tools/client-runtime/state/usage-selection";
import { accountChoices, onlyAccount, type Account } from "./usageAccounts";

const environmentId = EnvironmentId.make("pc");
const PERSO = "C:\\Users\\test\\.claude\\projects";
const PRO = "C:\\Users\\test\\.claude-pro\\projects";

const source = (resolvedHomePath: string): UsageSummary["sources"][number] => ({
  fingerprint: { hostId: "pc", provider: "claude", resolvedHomePath, volumeId: resolvedHomePath },
  status: "ok",
  scannedFiles: 1,
  skippedFiles: 0,
  malformedRecords: 0,
  distinctSessions: 1,
  message: null,
});
const bucket = (
  sourcePath: string,
  costUsd: number,
  outputTokens: number,
): UsageSummary["buckets"][number] => ({
  day: UsageDay.make("2026-01-02"),
  provider: "claude",
  model: "modele",
  sourcePath,
  totals: {
    uncachedInputTokens: 0,
    cachedInputTokens: 0,
    cacheCreationTokens: 0,
    outputTokens,
    reasoningTokens: 0,
  },
  costUsd,
  cacheSavingsUsd: 0,
  costSource: "modelPriced",
  records: 1,
  unpricedRecords: 0,
  sessions: 1,
});
const usage = (paths: readonly string[]) => [
  {
    environmentId,
    label: "PC",
    pinned: false,
    isPending: false,
    canReadDiagnostics: true,
    accessRequests: [],
    isConnected: true,
    error: null,
    summary: {
      contractVersion: USAGE_CONTRACT_VERSION,
      readAt: "2026-01-02T00:00:00.000Z",
      timeZone: "Europe/Paris",
      sinceDay: UsageDay.make("2026-01-01"),
      untilDay: UsageDay.make("2026-01-02"),
      buckets: [bucket(PERSO, 30, 100), bucket(PRO, 10, 300)].filter(({ sourcePath }) =>
        paths.includes(sourcePath!),
      ),
      sources: paths.map(source),
      pricing: { status: "fresh" as const, source: "test", fetchedAt: null, knownModels: 1 },
      scanDurationMs: 0,
    },
  },
];
const account = (name: string, homePath: string, id = name): Account => ({
  environmentId,
  id,
  driver: "claudeAgent",
  name,
  homePath,
});
const accounts = [account("Perso", ""), account("Pro", "~/.claude-pro")];

it("réduit la page à la consommation du compte choisi", () => {
  const both = usage([PERSO, PRO]);
  expect(accountChoices(both, accounts)).toEqual(["Perso", "Pro"]);
  const totals = (name: string) => {
    const { costUsd, totalTokens, sessions } = mergeAnsweredUsage(
      onlyAccount(both, accounts, name),
    );
    return { costUsd, totalTokens, sessions };
  };
  expect(totals("Perso")).toEqual({ costUsd: 30, totalTokens: 100, sessions: 1 });
  expect(totals("Pro")).toEqual({ costUsd: 10, totalTokens: 300, sessions: 1 });
});

it("ne propose aucun choix pour un seul compte, et nomme un dossier inconnu", () => {
  expect(accountChoices(usage([PERSO]), accounts)).toEqual([]);
  expect(accountChoices(usage([PERSO, PRO]), [accounts[0]!])).toEqual([
    ".claude-pro/projects",
    "Perso",
  ]);
});

it("sépare deux comptes qui partagent le même dossier", () => {
  const [environment] = usage([PERSO]);
  const shared = [
    {
      ...environment!,
      summary: {
        ...environment!.summary,
        sources: [{ ...source(PERSO), distinctSessions: 3, accountSessions: { "": 2, pro: 1 } }],
        buckets: [bucket(PERSO, 30, 100), { ...bucket(PERSO, 10, 300), accountId: "pro" }],
      },
    },
  ];
  // Le compte par défaut récupère ce que T3 n'a pas lancé, même s'il n'est pas le premier.
  const both = [account("Pro", "", "pro"), account("Perso", "", "claudeAgent")];
  expect(accountChoices(shared, both)).toEqual(["Perso", "Pro"]);
  const totals = (name: string) => {
    const { costUsd, sessions } = mergeAnsweredUsage(onlyAccount(shared, both, name));
    return { costUsd, sessions };
  };
  expect(totals("Perso")).toEqual({ costUsd: 30, sessions: 2 });
  expect(totals("Pro")).toEqual({ costUsd: 10, sessions: 1 });
});

it("reste branché dans la page Utilisation", () => {
  expect(usagePage).toContain("useUsageAccount(useUsage(");
  expect(usagePage).toContain("<OptimusUsageAccountPicker");
});
