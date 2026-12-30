// oxlint-disable effecttsgo/node-builtin-import -- lit les fichiers source de T3.
// [Optimus] O1 : solde et dépenses treg, et leur branchement.
import * as NodeFS from "node:fs";
import { expect, it } from "vite-plus/test";
import { periodStart, readTregSpend, readTregUsage, type TregGet } from "./treg.ts";

const now = Date.parse("2026-12-30T12:00:00Z");
const orgs = [
  { org_id: 1, slug: "autre", active: true },
  { org_id: 2, slug: "equipe", active: false },
];
const answers =
  (replies: Record<string, unknown>): TregGet =>
  async (path) => {
    if (!(path in replies)) throw new Error(`lecture imprévue : ${path}`);
    return replies[path];
  };

it("donne les appels gratuits du jour et tous les dollars ensemble, et ne garde que les vrais débits", async () => {
  const entry = { endpoint_id: "tikhub.search", created_at: "2026-12-30T10:00:00.5" };
  const replies = {
    "/orgs": orgs,
    "/catalog/daily-free": { left: 323, limit: 350 },
    "/orgs/2/balance?limit=100": {
      blocks: [
        { kind: "referral", amount_micro: 5_000_000, remaining_micro: 5_000_000 },
        { kind: "purchased", amount_micro: 10_000_000, remaining_micro: 9_000_000 },
        { kind: "promotional", amount_micro: 1_000_000, remaining_micro: 0 },
      ],
      entries: {
        items: [
          { ...entry, id: "a", kind: "settle", amount_micro: -900 },
          { ...entry, id: "b", kind: "reserve", amount_micro: -1000 },
          { ...entry, id: "c", kind: "settle", amount_micro: 0 },
          { ...entry, id: "d", kind: "topup", amount_micro: 10_000_000 },
        ],
      },
    },
  };
  const usage = await readTregUsage(answers(replies), "equipe");
  expect(usage).toEqual({
    free: { total: 350, remaining: 323 },
    money: { total: 16_000_000, remaining: 14_000_000 },
    recent: [{ id: "a", endpoint: "tikhub.search", cost: 900, at: "2026-12-30T10:00:00.5Z" }],
  });
  // Sans le compteur gratuit, le solde reste affiché.
  const { "/catalog/daily-free": _, ...rest } = replies;
  expect(await readTregUsage(answers(rest), "equipe")).toEqual({ ...usage, free: null });
});

it("classe les API de la plus chère à la moins chère sur la période", async () => {
  expect(periodStart("month", now)).toBe("2026-12-01");
  const get = answers({
    "/orgs": orgs,
    "/orgs/2/usage/spend?group=month&from=2026-12-24": {
      ready: true,
      spent_micro: 1200,
      options: {
        providers: [
          { id: "exa", name: "Exa", spent_micro: 200 },
          { id: "serper", name: "serper", spent_micro: 0 },
          { id: "tikhub", name: "TikHub", spent_micro: 1000 },
        ],
      },
    },
  });
  const spend = await readTregSpend(get, "equipe", "week", now);
  expect(spend.spent).toBe(1200);
  expect(spend.apis.map((api) => api.id)).toEqual(["tikhub", "exa"]);
});

it("la route et la ligne de la barre sont branchées", () => {
  const read = (p: string) => NodeFS.readFileSync(new URL(p, import.meta.url), "utf8");
  expect(read("../../server.ts")).toContain("OptimusTregRoute.layer");
  expect(read("../../../../web/src/components/sidebar/SidebarChrome.tsx")).toContain(
    "<OptimusTregFooter />",
  );
});
