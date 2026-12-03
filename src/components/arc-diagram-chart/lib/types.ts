/** One link between two nodes on the line. */
export interface ArcDiagramLinkDatum {
  source: string;
  target: string;
  /** Weight of the link (line width). Without it the link counts once. */
  value?: number;
  /** Group of the source: colours its bar and its arcs, and orders the line. */
  sourceGroup?: string;
  /** Group of the target, for a node that only ever appears as a target. Defaults to `sourceGroup`. */
  targetGroup?: string;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface ArcDiagramFusePayload {
  data: Array<Record<string, unknown>>;
  /** [source field, target field, optional source group field, optional target group field]. */
  xAxe?: string | string[] | null;
  /** [optional weight field]. */
  yAxe?: string | string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
  palette?: { customColors?: Array<{ hex: string }> | null } | null;
}

/** Chat payload that already describes the links. */
export interface ArcDiagramGraphPayload {
  links: ArcDiagramLinkDatum[];
  /** What the nodes are, e.g. "Modules". */
  nodeLabel?: string;
  /** What the weight counts, e.g. "Imports". */
  valueLabel?: string;
  /** What the groups are, e.g. "Layer". */
  groupLabel?: string;
}

export type ArcDiagramInput = ArcDiagramLinkDatum[] | ArcDiagramGraphPayload | ArcDiagramFusePayload;

export interface ArcNode {
  key: string;
  name: string;
  group: string;
  /** Position on the line. */
  index: number;
  /** Total weight of its links, in and out. */
  degree: number;
  out: number;
  in: number;
}

export interface ArcLink {
  /** Node indexes. */
  source: number;
  target: number;
  weight: number;
  /**
   * The target's group comes before the source's on the line: in a layered system (UI above data above infra)
   * the link points back up the stack.
   */
  upward: boolean;
  /** How many places apart its two nodes stand on the line. */
  span: number;
}

export interface ArcDiagramModel {
  /** In line order: groups in the order the data first names them, nodes in that order inside their group. */
  nodes: ArcNode[];
  /** One per source → target pair, repeated rows summed. */
  links: ArcLink[];
  /** Non-empty groups, in line order. */
  groups: string[];
  maxDegree: number;
  /** Sum of every link's weight. */
  total: number;
  /** The payload names a weight field (or the links carry values): the readouts say its label, not "links". */
  weighted: boolean;
  nodeLabel: string;
  valueLabel: string;
  groupLabel: string;
  /** Colours from the payload, one per group in order, when it brings its own. */
  colors: string[];
}
