// [Optimus] O1 : ce que le serveur envoie à la ligne treg de la barre. Montants en millionièmes de dollar.

export interface TregBudget {
  readonly total: number;
  readonly remaining: number;
}

export interface TregUsage {
  /** Appels gratuits du jour, en nombre d'appels ; `null` si treg ne les donne pas. */
  readonly free: TregBudget | null;
  /** Tous les dollars, versés et offerts : treg les dépense ensemble. */
  readonly money: TregBudget;
  /** Les derniers appels débités, du plus récent au plus ancien. */
  readonly recent: ReadonlyArray<{
    readonly id: string;
    readonly endpoint: string;
    readonly cost: number;
    readonly at: string;
  }>;
}

export const TREG_PERIODS = ["week", "month", "year", "all"] as const;
export type TregPeriod = (typeof TREG_PERIODS)[number];

export interface TregSpend {
  readonly spent: number;
  /** De l'API la plus chère à la moins chère. */
  readonly apis: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly spent: number;
  }>;
}
