// [Optimus] O2 : la page Utilisation, pour tous les comptes ou pour un seul.
import { useAtomValue } from "@effect/atom-react";
import { withoutUsageProviders } from "@t3tools/client-runtime/state/usage";
import {
  mergeAnsweredUsage,
  type EnvironmentUsageStatus,
} from "@t3tools/client-runtime/state/usage-selection";
import type { UsageProviderKind } from "@t3tools/contracts/usage";
import { useState } from "react";

import { environmentPresentations } from "../../state/presentation";
import type { UsageView } from "../../state/usage";
import { accountChoices, onlyAccount, type Account } from "./usageAccounts";

const homePathOf = (config: unknown) =>
  typeof config === "object" &&
  config !== null &&
  "homePath" in config &&
  typeof config.homePath === "string"
    ? config.homePath
    : "";

export function useUsageAccount(view: UsageView, hiddenProviders: ReadonlySet<UsageProviderKind>) {
  const [chosen, onSelect] = useState<string | null>(null);
  const presentations = useAtomValue(environmentPresentations.presentationsAtom);
  const accounts: Account[] = [...presentations].flatMap(([environmentId, { serverConfig }]) =>
    Object.entries(serverConfig?.settings.providerInstances ?? {}).map(([id, instance]) => ({
      environmentId,
      id,
      driver: instance.driver,
      name: instance.displayName ?? id,
      homePath: homePathOf(instance.config),
    })),
  );
  const { shown, selectedEnvironments } = view;
  const choices = accountChoices(
    withoutUsageProviders(shown?.environments ?? selectedEnvironments, hiddenProviders),
    accounts,
  );
  const selected = chosen !== null && choices.includes(chosen) ? chosen : null;
  const picker = { choices, selected, onSelect };
  if (selected === null) return { ...view, picker };

  const only = (environments: readonly EnvironmentUsageStatus[]) =>
    onlyAccount(environments, accounts, selected);
  const merge = (environments: readonly EnvironmentUsageStatus[]) =>
    mergeAnsweredUsage(withoutUsageProviders(environments, hiddenProviders));
  const mine = only(selectedEnvironments);
  const mineShown = shown === null ? null : only(shown.environments);
  return {
    ...view,
    picker,
    selectedEnvironments: mine,
    merged: merge(mine),
    shown:
      shown === null || mineShown === null
        ? null
        : { ...shown, environments: mineShown, merged: merge(mineShown) },
  };
}
