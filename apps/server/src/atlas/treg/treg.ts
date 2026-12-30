// oxlint-disable effecttsgo/global-date -- un simple calcul de jour, hors des services Effect.
// [Optimus] O1 : solde et dépenses treg, lus avec la connexion de la CLI (`~/.treg/config.json`).
import type { TregPeriod, TregSpend, TregUsage } from "@t3tools/contracts/atlas";

export interface TregConfig {
  readonly base_url: string;
  readonly token?: string;
  readonly active_org?: string;
}

/** Une lecture de l'API de treg, par son chemin. */
export type TregGet = (path: string) => Promise<unknown>;

interface Balance {
  readonly blocks?: ReadonlyArray<{
    readonly amount_micro: number;
    readonly remaining_micro: number;
  }>;
  readonly entries?: {
    readonly items?: ReadonlyArray<{
      readonly id: string;
      readonly kind: string;
      readonly amount_micro: number;
      readonly endpoint_id: string | null;
      readonly created_at: string;
    }>;
  };
}

interface DailyFree {
  readonly left: number;
  readonly limit: number;
}

interface SpendReport {
  readonly ready: boolean;
  readonly spent_micro?: number;
  readonly options?: {
    readonly providers: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly spent_micro: number;
    }>;
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { week: 7, month: 30, year: 365 } as const;
const RECENT_CALLS = 30;

/** Le premier jour (UTC, compris) d'une période glissante ; treg ramène « all » à son plus ancien jour. */
export const periodStart = (period: TregPeriod, now: number) =>
  period === "all"
    ? "2000-01-01"
    : new Date(now - (PERIOD_DAYS[period] - 1) * DAY_MS).toISOString().slice(0, 10);

async function orgPath(get: TregGet, slug: string | undefined) {
  const orgs = (await get("/orgs")) as ReadonlyArray<{
    readonly org_id: number;
    readonly slug: string;
    readonly active: boolean;
  }>;
  const org = orgs.find((one) => (slug ? one.slug === slug : one.active));
  if (!org) throw new Error("équipe treg introuvable");
  return `/orgs/${org.org_id}`;
}

export async function readTregUsage(
  get: TregGet,
  slug: string | undefined,
): Promise<TregUsage | null> {
  // Un appel écrit deux lignes au grand livre : la réservation, puis le débit réel (settle).
  const [balance, daily] = await Promise.all([
    orgPath(get, slug).then((org) => get(`${org}/balance?limit=100`) as Promise<Balance>),
    (get("/catalog/daily-free") as Promise<DailyFree>).catch(() => null),
  ]);
  // treg ne montre les crédits qu'aux admins de l'équipe.
  if (!balance.blocks?.length) return null;
  const blocks = balance.blocks;
  return {
    free: daily && { total: daily.limit, remaining: daily.left },
    money: {
      total: blocks.reduce((sum, block) => sum + block.amount_micro, 0),
      remaining: blocks.reduce((sum, block) => sum + block.remaining_micro, 0),
    },
    recent: (balance.entries?.items ?? [])
      .filter((entry) => entry.kind === "settle" && entry.amount_micro < 0)
      .slice(0, RECENT_CALLS)
      .map((entry) => ({
        id: entry.id,
        endpoint: entry.endpoint_id ?? "?",
        cost: -entry.amount_micro,
        // treg écrit l'heure UTC sans le dire.
        at: `${entry.created_at}Z`,
      })),
  };
}

export async function readTregSpend(
  get: TregGet,
  slug: string | undefined,
  period: TregPeriod,
  now: number,
): Promise<TregSpend> {
  const from = periodStart(period, now);
  const report = (await get(
    `${await orgPath(get, slug)}/usage/spend?group=month&from=${from}`,
  )) as SpendReport;
  if (!report.ready) throw new Error("treg prépare encore ses totaux");
  return {
    spent: report.spent_micro ?? 0,
    apis: (report.options?.providers ?? [])
      .filter((api) => api.spent_micro > 0)
      .toSorted((a, b) => b.spent_micro - a.spent_micro)
      .map((api) => ({ id: api.id, name: api.name, spent: api.spent_micro })),
  };
}
