/** How many of one category fall at one value, as a chat payload names it. */
export interface HeatStripDatum {
  category: string;
  /** A number: a latency, an age, a score. The cell width is the smallest gap between two values. */
  value: number;
  /** How many fall there. Left out, the record counts once (raw records work). */
  count?: number | null;
}

export interface HeatStripLabels {
  category: string;
  value: string;
  count: string;
}

/** Chat payload that already names the records. */
export interface HeatStripGraphPayload {
  records: HeatStripDatum[];
  labels?: Partial<HeatStripLabels>;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface HeatStripFusePayload {
  data: Array<Record<string, unknown>>;
  /** [category, value]. */
  xAxe?: string[] | null;
  /** [count], optional: without it every row counts once. */
  yAxe?: string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
}

export type HeatStripInput = HeatStripDatum[] | HeatStripGraphPayload | HeatStripFusePayload;

export interface HeatStripCell {
  value: number;
  count: number;
}

/** One category: its cells along the value axis and what the focus line reads. */
export interface HeatStripRow {
  key: string;
  name: string;
  /** By value, duplicates summed. */
  cells: HeatStripCell[];
  min: number;
  max: number;
  total: number;
  median: number;
  /** The value with the highest count (the first, on a tie). */
  peak: number;
}

export interface HeatStripModel {
  /** In data order. */
  rows: HeatStripRow[];
  min: number;
  max: number;
  /** Cell width in value units: the smallest gap between two values. */
  step: number;
  maxCount: number;
  labels: HeatStripLabels;
}
