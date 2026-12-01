/** One connection between a node on the left half and one on the right. */
export interface ChordNetworkLinkDatum {
  source: string;
  target: string;
  value: number;
  /** Groups the source: colours its bar and its lines. */
  category?: string;
  /** A second measure on the source's bar (without it the bar is the total). */
  sourceMeasure?: number;
  /** …and on the target's. */
  targetMeasure?: number;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface ChordNetworkFusePayload {
  data: Array<Record<string, unknown>>;
  /** [source field, optional category field]. */
  xAxe?: string | string[] | null;
  /** [value field, optional source-measure field, optional target-measure field]. */
  yAxe?: string | string[] | null;
  /** Target field. */
  groupBy?: string | string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
  palette?: { customColors?: Array<{ hex: string }> | null } | null;
}

/** Chat payload that already describes the connections. */
export interface ChordNetworkGraphPayload {
  links: ChordNetworkLinkDatum[];
  sourceLabel?: string;
  targetLabel?: string;
  valueLabel?: string;
  categoryLabel?: string;
  sourceMeasureLabel?: string;
  targetMeasureLabel?: string;
}

export type ChordNetworkInput =
  | ChordNetworkLinkDatum[]
  | ChordNetworkGraphPayload
  | ChordNetworkFusePayload;

export interface ChordNetworkNodeDatum {
  name: string;
  /** Category of the node's first row; empty on the right and without categories. */
  category: string;
  total: number;
  /** Largest measure the data names for it; only read when `hasMeasure`. */
  measure: number;
  hasMeasure: boolean;
}

export interface ChordNetworkModel {
  /** Left-half nodes, in the order the data first names them. */
  sources: ChordNetworkNodeDatum[];
  targets: ChordNetworkNodeDatum[];
  /** Positive links, one per source–target pair. */
  links: Array<{ source: string; target: string; value: number }>;
  /** Categories in the order the data first names them. */
  categories: string[];
  hasSourceMeasure: boolean;
  hasTargetMeasure: boolean;
  sourceLabel: string;
  targetLabel: string;
  valueLabel: string;
  categoryLabel: string;
  sourceMeasureLabel: string;
  targetMeasureLabel: string;
  /** Colours from the payload, when it brings its own. */
  colors: string[];
}
