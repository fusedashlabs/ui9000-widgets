/** Internal canvas: node positions and the drag area live in these units. */
export const CANVAS_WIDTH = 2000;
export const CANVAS_HEIGHT = 1375;
export const VIEWBOX_OFFSET_X = CANVAS_WIDTH * -0.4;
export const VIEWBOX_OFFSET_Y = CANVAS_HEIGHT * -0.35;

/** Controls how compact nodes are at the start. */
export const INITIAL_NODE_RADIUS_RATIO = 0.2;
export const NODE_BORDER_WIDTH = 1;

/** Nodes are drawn larger than the legend sizes so the graph fills the circle. */
export const NODE_DISPLAY_SCALE = 1.5;
/** Nodes up to the `sm` legend size are coloured rings, larger ones are filled. */
export const RING_NODE_MAX_SIZE = 6 * NODE_DISPLAY_SCALE;
export const NODE_HALO_WIDTH = 3;
/** Ring nodes: stroke as a share of the radius. */
export const NODE_RING_SHARE = 0.42;
export const SELECTED_RING_WIDTH = 2;
export const PLUS_BADGE_RADIUS = 15;
/** The badge that collapses the selected node's tag into its name, and expands it again: as large as the "+". */
export const LABEL_BADGE_RADIUS = PLUS_BADGE_RADIUS;
/**
 * The soft disc behind a node pointed at from the connections list reaches past the node by its
 * radius times this, within these bounds: small nodes still get a disc the eye finds.
 */
export const POINTED_DISC_RATIO = 1.2;
export const POINTED_DISC_MIN = 26;
export const POINTED_DISC_MAX = 56;
export const NODE_LABEL_FONT_SIZE = 19;
export const NODE_LABEL_LINE_HEIGHT = 23;
export const NODE_LABEL_GAP = 8;
export const NODE_LABEL_MAX_WIDTH = 300;
export const NODE_LABEL_SIZES = { large: 24, mid: 23, small: 22 } as const;
/** The value under a node's name, as a share of the name's size. */
export const NODE_VALUE_FONT_SHARE = 0.9;
export const LINK_WIDTH = 1;
/**
 * Chevrons along the links of the selected node, pointing from source to target: bands
 * `band` thick and `gap` apart along the link, bent in the middle, their arms at `slope`
 * (1 is 45°). They span the line's width exactly, so they read as a pattern on it.
 */
export const ACTIVE_LINK_CHEVRON = { band: 3, gap: 8, slope: 1 } as const;
/** Value tag on the links of the selected node. */
export const LINK_TAG_FONT_SIZE = 20;
export const LINK_TAG_PADDING_X = 12;
export const LINK_TAG_HEIGHT = 32;
/** Name and value of the selected node, in a dark tag beside it. */
export const NODE_TAG_PADDING_X = 22;
/** From the tag's top to the capitals of the name, and from the value's baseline to its bottom. */
export const NODE_TAG_PADDING_Y = 19;
/** From the name's baseline to the top of the value: clears the name's descenders. */
export const NODE_TAG_LINE_GAP = 12;
/** Capital height as a share of the font size (Inter 0.73; most sans fonts are near). */
export const CAP_HEIGHT = 0.72;
export const NODE_TAG_RADIUS = 11;
/** Glow behind the selected node, as a share of its radius, and its blur. */
export const NODE_GLOW_RATIO = 1.9;
export const NODE_GLOW_BLUR = 22;
export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 8;
/** Simulation steps run before the first paint. */
export const WARM_UP_TICKS = 150;
export const CENTER_PULL = 0.012;
/** Extra centre pull per link beyond the first, as a share of `CENTER_PULL`. */
export const HUB_PULL = 3;
export const ISOLATED_NODE_PULL = 0.3;
/** Connections panel: ring radius around each dot grows with the link value. */
export const CONNECTION_RING_MIN = 7;
export const CONNECTION_RING_MAX = 34;
/** Radius of the dashed circle the graph fills, share of the canvas height. */
export const LAYOUT_RADIUS_RATIO = 0.37;
/** Free space between the outermost nodes and the circle. */
export const LAYOUT_EDGE_GAP = 24;
/** Largest share of the circle the nodes may take before the circle grows. */
export const LAYOUT_MAX_FILL = 0.75;
/** Link length as a share of the circle radius. */
export const MIN_LINK_SHARE = 0.22;
export const MAX_LINK_SHARE = 0.48;
/** Room between nodes (names sit under them). */
export const COLLIDE_GAP = 46;
/** Air around the box of a node and its name. */
export const FOOTPRINT_PADDING = 6;
/** Repulsion that spreads the nodes over the circle: stronger for few nodes. */
export const MIN_CHARGE = 400;
export const MAX_CHARGE = 6000;
/** Share of the way back into the circle a released node covers per tick. */
export const CIRCLE_BOUNDS_STRENGTH = 0.12;
/** Background of the graph, as shares of the layout circle radius. */
export const DECOR_INNER_SHARE = 0.48;
export const DECOR_TICK_SHARE = 0.026;
export const DECOR_DIAGONAL_FROM = 0.36;
export const DECOR_DIAGONAL_TO = 1.3;
