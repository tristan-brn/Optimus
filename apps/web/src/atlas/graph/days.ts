// [Atlas] A35 : les jours locaux, avec la fraction de la journée : 20812,5 est midi.
const DAY_MS = 86_400_000;
export const localDay = (ms: number) => (ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY_MS;
export const formatDay = (day: number, options: Intl.DateTimeFormatOptions) =>
  new Date(Math.floor(day) * DAY_MS).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
export const dayDate = (day: number) => new Date(day * DAY_MS);

/** Une valeur par jour, à partir de `from`. */
export interface Series {
  readonly from: number;
  readonly values: ReadonlyArray<number>;
  readonly high: number;
  readonly low: number;
}
