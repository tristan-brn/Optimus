// [Optimus] O2 : à quel compte appartient chaque consommation, d'après le dossier de configuration où elle est écrite.
import type { EnvironmentUsageStatus } from "@t3tools/client-runtime/state/usage-selection";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { UsageProviderKind, UsageSummary } from "@t3tools/contracts/usage";

export interface Account {
  readonly environmentId: EnvironmentId;
  readonly driver: string;
  readonly name: string;
  /** Vide : le dossier par défaut du fournisseur. */
  readonly homePath: string;
}

const PROVIDERS: Partial<Record<UsageProviderKind, { driver: string; home: string }>> = {
  claude: { driver: "claudeAgent", home: "~/.claude" },
  codex: { driver: "codex", home: "~/.codex" },
};

const normal = (path: string) => `${path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase()}/`;

function accountName(
  accounts: readonly Account[],
  environmentId: EnvironmentId,
  provider: UsageProviderKind,
  sourcePath: string,
): string | null {
  const known = PROVIDERS[provider];
  if (known === undefined) return null;
  const path = normal(sourcePath);
  const names = accounts
    .filter((account) => {
      if (account.environmentId !== environmentId || account.driver !== known.driver) return false;
      const home = normal(account.homePath.trim() || known.home);
      // Le serveur rend des chemins complets ; « ~ » vaut n'importe quel dossier personnel.
      return home.startsWith("~/") ? path.includes(home.slice(1)) : path.startsWith(home);
    })
    .map(({ name }) => name);
  // Deux comptes sur le même dossier ne se distinguent pas : un seul choix, aux deux noms.
  if (names.length > 0) return [...new Set(names)].join(" · ");
  return sourcePath.split(/[\\/]/).slice(-2).join("/");
}

/** Les comptes entre lesquels choisir : ceux des fournisseurs qui en ont au moins deux. */
export function accountChoices(
  environments: readonly EnvironmentUsageStatus[],
  accounts: readonly Account[],
): readonly string[] {
  const byProvider = new Map<UsageProviderKind, Set<string>>();
  for (const { environmentId, summary } of environments) {
    for (const { fingerprint, status } of summary?.sources ?? []) {
      if (status === "missing") continue;
      const { provider, resolvedHomePath } = fingerprint;
      const name = accountName(accounts, environmentId, provider, resolvedHomePath);
      if (name === null) continue;
      byProvider.set(provider, (byProvider.get(provider) ?? new Set()).add(name));
    }
  }
  return [
    ...new Set(
      [...byProvider.values()].filter(({ size }) => size > 1).flatMap((names) => [...names]),
    ),
  ].toSorted((a, b) => a.localeCompare(b));
}

/** Les mêmes relevés, réduits à la consommation d'un compte. */
export function onlyAccount(
  environments: readonly EnvironmentUsageStatus[],
  accounts: readonly Account[],
  account: string,
): readonly EnvironmentUsageStatus[] {
  return environments.map((environment) => {
    const { environmentId, summary } = environment;
    if (summary === null) return environment;
    const isMine = (provider: UsageProviderKind, path: string) =>
      accountName(accounts, environmentId, provider, path) === account;
    // Un ancien serveur ne donne pas le dossier : la dépense n'est attribuable que s'il n'y en a qu'un.
    const pathOf = (bucket: UsageSummary["buckets"][number]) => {
      if (bucket.sourcePath !== undefined) return bucket.sourcePath;
      const sources = summary.sources.filter(
        ({ fingerprint }) => fingerprint.provider === bucket.provider,
      );
      return sources.length === 1 ? sources[0]!.fingerprint.resolvedHomePath : null;
    };
    return {
      ...environment,
      summary: {
        ...summary,
        sources: summary.sources.filter(({ fingerprint }) =>
          isMine(fingerprint.provider, fingerprint.resolvedHomePath),
        ),
        buckets: summary.buckets.filter((bucket) => {
          const path = pathOf(bucket);
          return path !== null && isMine(bucket.provider, path);
        }),
      },
    };
  });
}
