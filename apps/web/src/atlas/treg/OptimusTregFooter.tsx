// [Optimus] O1 : appels gratuits du jour et dollars treg sous les quotas des comptes. Au clic, une fenêtre : les API les plus
// chères par période et les derniers débits.
import {
  TREG_PERIODS,
  type TregBudget,
  type TregPeriod,
  type TregSpend,
  type TregUsage,
} from "@t3tools/contracts/atlas";
import { CoinsIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog";
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";
import { cn } from "../../lib/utils";
import { atlasRequest } from "../request";

const REFRESH_MS = 60_000;
/** Sous ce solde, les prochains appels risquent d'être refusés : la barre des dollars passe au rouge. */
const LOW_BALANCE = 1_000_000;
const PERIOD_LABELS: Record<TregPeriod, string> = {
  week: "Semaine",
  month: "Mois",
  year: "Année",
  all: "Tout",
};

const money = (digits: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  });
const rounded = money(2);
const precise = money(6);
/** Un appel coûte souvent moins d'un centime : tous les chiffres sous 1 $. */
const dollars = (micro: number) => (micro >= 1_000_000 ? rounded : precise).format(micro / 1e6);
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

const usedPercent = ({ total, remaining }: TregBudget) =>
  total === 0 ? 0 : ((total - remaining) / total) * 100;

async function ask<T>(params: Readonly<Record<string, string>> = {}): Promise<T> {
  const response = await atlasRequest("/api/atlas/treg", params);
  if (!response.ok) throw new Error(`treg ${response.status}`);
  return (await response.json()) as T;
}

/** Une lecture ratée garde les derniers montants affichés. */
const loadUsage = (show: (usage: TregUsage | null) => void) =>
  void ask<TregUsage | null>().then(show, () => {});

export function OptimusTregFooter() {
  const [usage, setUsage] = useState<TregUsage | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- relit le solde chez treg, que les agents dépensent hors de l'app
  useEffect(() => {
    loadUsage(setUsage);
    const timer = setInterval(() => loadUsage(setUsage), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  if (usage === null) return null;
  const low = usage.money.remaining < LOW_BALANCE;
  return (
    <div data-atlas="O1" className="px-1 pb-1">
      <Dialog onOpenChange={(open) => open && loadUsage(setUsage)}>
        <DialogTrigger
          render={
            <button
              type="button"
              aria-label={`treg : ${usage.free ? `${usage.free.remaining} appels gratuits aujourd'hui et ` : ""}${dollars(usage.money.remaining)} restants. Voir le détail`}
              className="flex h-7 w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-2xs text-sidebar-muted-foreground tabular-nums hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
            />
          }
        >
          <CoinsIcon className="size-4 shrink-0" />
          <span className="shrink-0 text-xs">treg</span>
          {/* Appels gratuits du jour, puis dollars. Chiffres : ce qui reste. */}
          {usage.free ? (
            <>
              <Bar percent={usedPercent(usage.free)} className="h-1.5 min-w-6 flex-1" />
              <span className="shrink-0">{usage.free.remaining}</span>
            </>
          ) : null}
          <Bar
            percent={usedPercent(usage.money)}
            low={low}
            className={usage.free ? "h-1 w-6 shrink-0" : "h-1.5 min-w-6 flex-1"}
          />
          <span className="shrink-0 opacity-70">{rounded.format(usage.money.remaining / 1e6)}</span>
        </DialogTrigger>
        <DialogPopup className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>treg</DialogTitle>
            <DialogDescription>
              {rounded.format(usage.money.remaining / 1e6)} restants
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <TregDetails usage={usage} low={low} />
          </DialogPanel>
        </DialogPopup>
      </Dialog>
    </div>
  );
}

function Bar({
  percent,
  low = false,
  className,
}: {
  readonly percent: number;
  readonly low?: boolean;
  readonly className: string;
}) {
  return (
    <span className={cn("relative block overflow-hidden rounded-full bg-muted", className)}>
      <span
        className={cn(
          "absolute inset-y-0 left-0 rounded-full",
          low ? "bg-error" : "bg-foreground/60",
        )}
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

/** Les deux listes défilent chacune chez elle : la fenêtre tient sur un petit écran et ne saute pas. */
const LIST_CLASS = "h-[min(18rem,38vh)] overflow-y-auto pe-2";

function TregDetails({ usage, low }: { readonly usage: TregUsage; readonly low: boolean }) {
  return (
    <div className="flex flex-col gap-6 text-sm tabular-nums">
      <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
        {usage.free ? (
          <Budget label="Appels gratuits du jour" budget={usage.free} format={String} />
        ) : null}
        <Budget label="Dollars restants" budget={usage.money} format={dollars} low={low} />
      </div>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <SpendByApi />
        <section className="flex min-w-0 flex-col gap-3">
          <h3 className="flex h-7 items-center font-medium">Derniers débits</h3>
          <div className={LIST_CLASS}>
            {usage.recent.length === 0 ? (
              <Note>Aucun appel payant pour l'instant.</Note>
            ) : (
              <ul className="flex flex-col gap-3">
                {usage.recent.map((call) => (
                  <li key={call.id} className="flex flex-col gap-0.5">
                    <span className="flex items-baseline justify-between gap-4">
                      <span dir="ltr" className="min-w-0 wrap-anywhere">
                        {call.endpoint}
                      </span>
                      <span className="shrink-0">{dollars(call.cost)}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {dateTime.format(Date.parse(call.at))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Budget({
  label,
  budget,
  format,
  low = false,
}: {
  readonly label: string;
  readonly budget: TregBudget;
  readonly format: (amount: number) => string;
  readonly low?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold">{format(budget.remaining)}</span>
        <span className="text-xs text-muted-foreground">
          {format(budget.total - budget.remaining)} utilisés sur {format(budget.total)}
        </span>
      </span>
      <Bar percent={usedPercent(budget)} low={low} className="h-2" />
    </div>
  );
}

function SpendByApi() {
  const [period, setPeriod] = useState<TregPeriod>("week");
  const [answer, setAnswer] = useState<{ period: TregPeriod; spend: TregSpend | null } | null>(
    null,
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- demande à treg les dépenses de la période choisie
  useEffect(() => {
    let current = true;
    const show = (spend: TregSpend | null) => current && setAnswer({ period, spend });
    void ask<TregSpend | null>({ period }).then(show, () => show(null));
    return () => {
      current = false;
    };
  }, [period]);
  const spend = answer?.period === period ? answer.spend : undefined;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">
          Par API
          {spend ? (
            <span className="ms-2 font-normal text-muted-foreground">{dollars(spend.spent)}</span>
          ) : null}
        </h3>
        <ToggleGroup
          aria-label="Période"
          value={[period]}
          onValueChange={(next) => {
            const chosen = TREG_PERIODS.find((one) => one === next[0]);
            if (chosen) setPeriod(chosen);
          }}
        >
          {TREG_PERIODS.map((one) => (
            <Toggle key={one} value={one}>
              {PERIOD_LABELS[one]}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      <div className={LIST_CLASS}>
        {spend === undefined ? (
          <Note>Chargement…</Note>
        ) : spend === null ? (
          <Note>treg ne répond pas. Réessaie dans un instant.</Note>
        ) : spend.apis.length === 0 ? (
          <Note>Aucune dépense sur cette période.</Note>
        ) : (
          <ol className="flex flex-col gap-3">
            {spend.apis.map((api) => (
              <li key={api.id} className="flex flex-col gap-1.5">
                <span className="flex justify-between gap-4">
                  <span className="min-w-0 truncate">{api.name}</span>
                  <span className="shrink-0">{dollars(api.spent)}</span>
                </span>
                <Bar percent={(api.spent / spend.spent) * 100} className="h-1.5" />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Note({ children }: { readonly children: ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}
