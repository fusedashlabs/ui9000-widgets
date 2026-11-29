/** One flow between a source and a target. */
export interface ChordFlowLinkDatum {
  source: string;
  target: string;
  value: number;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface ChordFlowFusePayload {
  data: Array<Record<string, unknown>>;
  /** Source field. */
  xAxe?: string | string[] | null;
  /** Measure field. */
  yAxe?: string | string[] | null;
  /** Target field. */
  groupBy?: string | string[] | null;
  /** Editor-built flows keep [sourceField, targetField] here… */
  arrangeBy?: string[] | null;
  /** …and [measureField] here. */
  display?: string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
  palette?: { customColors?: Array<{ hex: string }> | null } | null;
}

/** Chat payload that already describes the flows. */
export interface ChordFlowGraphPayload {
  links: ChordFlowLinkDatum[];
  sourceLabel?: string;
  targetLabel?: string;
  valueLabel?: string;
}

export type ChordFlowInput =
  | ChordFlowLinkDatum[]
  | ChordFlowGraphPayload
  | ChordFlowFusePayload;

export interface ChordFlowModel {
  /** Positive, merged links: one per source–target pair. */
  links: ChordFlowLinkDatum[];
  /** Sources and targets, in the order the data first names them. */
  sources: string[];
  targets: string[];
  /** Header above the left half (source dimension). */
  sourceLabel: string;
  /** Header above the right half (target dimension). */
  targetLabel: string;
  /** Tooltip row label for the measure. */
  valueLabel: string;
  /** Colours from the payload, when it brings its own. */
  colors: string[];
}
