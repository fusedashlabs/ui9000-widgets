/** One selectable dimension a column can be bound to. */
export interface AdvancedSankeyDimension {
  value: string;
  label: string;
}

/** A column of nodes, headed by its dimension picker and "All" filter. */
export interface AdvancedSankeyColumn {
  index: number;
  /** Key of the dimension this column shows; `''` when the payload names none. */
  dimension: string;
  /** Header text (the pill). */
  label: string;
  /** Node labels the column can be narrowed to; the header offers `All` first. */
  filterOptions: string[];
}

export interface AdvancedSankeyNodeDatum {
  id: string;
  label: string;
  /** 0-based column. */
  column: number;
  value: number;
  /** Share of its own column total, 0–1. Derived, never read from the payload. */
  share: number;
  /** Drawn grey, with the flows into it (the "other" / lost bucket). */
  muted: boolean;
}

export interface AdvancedSankeyLinkDatum {
  source: string;
  target: string;
  value: number;
  muted: boolean;
}

export interface AdvancedSankeyModel {
  columns: AdvancedSankeyColumn[];
  nodes: AdvancedSankeyNodeDatum[];
  links: AdvancedSankeyLinkDatum[];
  /** Tooltip row label for the measure. */
  valueLabel: string;
  /** Dimensions the header pills can switch between. */
  dimensions: AdvancedSankeyDimension[];
  /** Set when the payload described a cycle — columns cannot draw one. */
  circular: boolean;
  /** Smallest links left out to stay under `MAX_ADVANCED_SANKEY_LINKS`; 0 when none were. */
  droppedLinks: number;
}

/** Chat payload that already describes the graph. */
export interface AdvancedSankeyGraphPayload {
  columns?: Array<{ dimension?: string; label?: string }>;
  dimensions?: Array<{ value: string; label?: string }>;
  nodes?: Array<{
    id: string;
    label?: string;
    column?: number;
    value?: number;
    muted?: boolean;
  }>;
  links: Array<{
    source: string;
    target: string;
    value: number;
    muted?: boolean;
  }>;
  valueLabel?: string;
}

/**
 * FuseDash widget payload. `arrangeBy` holds the ordered column dimensions
 * (two or more), `display` the measure — the contract the other Sankeys use.
 */
export interface AdvancedSankeyFusePayload {
  data: Array<Record<string, unknown>>;
  arrangeBy?: string[] | null;
  display?: string[] | null;
  /** Values drawn grey in every column (e.g. `Other`, `Lost`). */
  mutedValues?: string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
}

export type AdvancedSankeyInput =
  | AdvancedSankeyGraphPayload
  | AdvancedSankeyFusePayload
  | AdvancedSankeyLinkDatum[]
  | Array<{ source: string; target: string; value: number; muted?: boolean }>;

/** Active "All ▾" filter per column index; absent or `''` means All. */
export type AdvancedSankeyFilters = Record<number, string>;
