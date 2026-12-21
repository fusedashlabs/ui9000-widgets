/** One category's change in one period, as a chat payload names it. */
export interface DotStripDatum {
  /** A date (`2026-11-01`, epoch ms) or a plain label (`Q1`). */
  period: string | number;
  category: string;
  /** Change against the previous period, in percent points: 0.16 is +0.16%. 0 is unchanged. */
  change: number | null;
}

export interface DotStripLabels {
  period: string;
  category: string;
  change: string;
}

/** Chat payload that already names the changes. */
export interface DotStripGraphPayload {
  changes: DotStripDatum[];
  labels?: Partial<DotStripLabels>;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface DotStripFusePayload {
  data: Array<Record<string, unknown>>;
  /** [period, category]. */
  xAxe?: string[] | null;
  /** [change]. */
  yAxe?: string[] | null;
  /** The category field, when `xAxe` names only the period. */
  groupBy?: string | string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
}

export type DotStripInput = DotStripDatum[] | DotStripGraphPayload | DotStripFusePayload;

export interface DotStripCell {
  id: string;
  category: string;
  value: number;
}

export interface DotStripPeriod {
  key: string;
  label: string;
  /** Epoch ms when the period is a date, otherwise null. */
  date: number | null;
  /** Rose: smallest change first, so the biggest stand furthest from the zero line. */
  up: DotStripCell[];
  /** Fell: smallest drop first. */
  down: DotStripCell[];
  /** Exactly 0, by name. */
  flat: DotStripCell[];
}

export interface DotStripModel {
  periods: DotStripPeriod[];
  categories: string[];
  /** Change at which the shade saturates: a round number near the 95th percentile of |change|. */
  scale: number;
  labels: DotStripLabels;
}
