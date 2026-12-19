import { lightTheme } from '@fuselab-creative/design-system';

import { seriesInk, sequentialColors } from '../../../utils/fuse-palette.js';
import { fdColors, hexWithAlpha } from '../../../utils/fusedash-visual.js';

type Mode = 'light' | 'dark';

/** SVG paints the host's surface directly; other ink comes from `fdColors`. */
const SURFACE = 'var(--ui9000-color-surface, #ffffff)';

/** Light theme's strong name ink (`networkLabelText`) as a hex, for the hovered node's links. */
const LIGHT_LINK_HOVER = '#21262E';

/** Colours of the network graph for one page theme and style. */
export interface GraphThemeColors {
  /** Deepest colour of the page style's ramp: selection and the focus view. */
  accent: string;
  /** Ring of a topic that no node gives a colour: the design system's weaker border grey. */
  topicUnmatched: string;
  link: string;
  /** Links of the selected node take the far node's colour, this strong at the selected end… */
  linkActiveStart: number;
  /** …fading to this at the far end. */
  linkActiveEnd: number;
  /** Chevron pattern on the links of the selected node. */
  linkChevron: string;
  linkChevronOpacity: number;
  /** Other links while a node is selected. */
  linkDimmed: string;
  /**
   * While a topic is selected (and no node): links between two of its nodes, and the others.
   * Light takes the darker label grey, since the link grey at full strength is too close to the rest.
   */
  linkTopic: string;
  linkTopicDimmed: string;
  /** Every link while the selected topic has no shown node. */
  linkTopicEmpty: string;
  /** Links of the hovered node: near white in dark, near black in light. */
  linkHover: string;
  /** Soft disc behind a node pointed at from the connections list. */
  pointedDisc: string;
  /** Ring drawn around every node: it separates overlapping nodes. */
  nodeHalo: string;
  /** Fill inside the small, ring-shaped nodes. */
  ringFill: string;
  label: string;
  labelMuted: string;
  /** Names of middle-sized nodes. */
  labelMid: string;
  labelStrong: string;
  /** Ring around the selected node. */
  selectedRing: string;
  /** Strength of the soft glow, in the node's colour, behind the selected node. */
  glowOpacity: number;
  /** Strength of the fainter glow behind every other node. */
  glowRestOpacity: number;
  /** Strength of the glow behind the nodes of the selected topic, between the two. */
  topicGlowOpacity: number;
  /** Dark tags: the name and value of the selected node, and the values on its links. */
  tagFill: string;
  tagText: string;
  /** The value under the name of the selected node, in its tag. */
  tagTextMuted: string;
  /** Opacity of nodes that are not related to the selected one. */
  dimmedOpacity: number;
  /** Opacity of nodes outside the selected topic, gentler than `dimmedOpacity`. */
  topicDimmedOpacity: number;
  /** Opacity of every node while the selected topic has no shown node: a gentle dim of the whole graph. */
  topicEmptyOpacity: number;
  /** Node colour strength at rest; hover, selection and neighbours are full. */
  nodeRestOpacity: number;
  /** Dashed circles, ticks and diagonals behind the graph. */
  decor: string;
  /** Colour strength of the smallest nodes at rest. */
  smallNodeRestOpacity: number;
  /** Node edges in the node colour made this much darker; 0 keeps the node colour. */
  nodeEdgeDarker: number;
  /** Edge width of the filled nodes; 0 draws none. */
  nodeEdgeWidth: number;
}

/**
 * Selection and focus colour: the deepest step of the page's sequential ramp
 * (one step lighter in dark), so every page style has a strong one.
 */
function accentColor(mode: Mode): string {
  const ramp = sequentialColors();
  return seriesInk(ramp[ramp.length - (mode === 'dark' ? 2 : 1)], mode);
}

/** Call inside `withSeriesMode`, so the accent follows the page style. */
export function graphThemeColors(mode: Mode): GraphThemeColors {
  const fd = fdColors(mode);
  const dark = mode === 'dark';
  const accent = accentColor(mode);
  return {
    accent,
    topicUnmatched: lightTheme.colors.ui.gray[dark ? '11' : '03'],
    link: hexWithAlpha(fd.axisLabelFill, dark ? 48 : 70),
    linkActiveStart: dark ? 0.95 : 0.9,
    linkActiveEnd: dark ? 0.35 : 0.3,
    linkChevron: SURFACE,
    linkChevronOpacity: dark ? 0.3 : 0.45,
    linkDimmed: hexWithAlpha(fd.axisLabelFill, dark ? 30 : 40),
    linkTopic: dark ? hexWithAlpha(fd.axisLabelFill, 88) : fd.polarCategoryLabelFill,
    linkTopicDimmed: hexWithAlpha(fd.axisLabelFill, dark ? 32 : 44),
    linkTopicEmpty: hexWithAlpha(fd.axisLabelFill, dark ? 38 : 56),
    linkHover: hexWithAlpha(dark ? fd.networkLabelText : LIGHT_LINK_HOVER, dark ? 85 : 80),
    pointedDisc: hexWithAlpha(dark ? fd.networkLabelText : LIGHT_LINK_HOVER, dark ? 12 : 8),
    nodeHalo: SURFACE,
    ringFill: SURFACE,
    label: fd.networkLabelText,
    labelMuted: fd.axisLabelFill,
    labelMid: fd.axisLabelFill,
    labelStrong: fd.networkLabelText,
    selectedRing: fd.networkLabelText,
    glowOpacity: dark ? 0.45 : 0.4,
    glowRestOpacity: dark ? 0.3 : 0.22,
    topicGlowOpacity: dark ? 0.55 : 0.5,
    tagFill: fd.networkLabelText,
    tagText: fd.networkLabelHover,
    tagTextMuted: hexWithAlpha(fd.networkLabelHover, 72),
    dimmedOpacity: dark ? 0.4 : 0.45,
    topicDimmedOpacity: dark ? 0.3 : 0.35,
    topicEmptyOpacity: dark ? 0.8 : 0.85,
    nodeRestOpacity: dark ? 0.85 : 0.9,
    decor: hexWithAlpha(fd.gridStroke, dark ? 60 : 40),
    smallNodeRestOpacity: dark ? 0.75 : 0.9,
    nodeEdgeDarker: dark ? 0 : 1,
    nodeEdgeWidth: dark ? 0 : 1.5,
  };
}

/** Colours of the metric charts. */
export function graphChartColors(mode: Mode): {
  line: string;
  point: string;
  grid: string;
  text: string;
} {
  const fd = fdColors(mode);
  return {
    line: accentColor(mode),
    point: SURFACE,
    grid: hexWithAlpha(fd.gridStroke, 40),
    text: fd.axisLabelFill,
  };
}

/** Colours of the focus view. */
export function graphFocusColors(mode: Mode): {
  accent: string;
  canvas: string;
  curve: string;
  dotted: string;
  halo: string;
  haloStroke: string;
  ring: string;
  anchor: string;
  title: string;
  label: string;
  labelStrong: string;
} {
  const fd = fdColors(mode);
  return {
    accent: accentColor(mode),
    canvas: SURFACE,
    curve: hexWithAlpha(fd.axisLabelFill, 40),
    dotted: hexWithAlpha(fd.axisLabelFill, 32),
    halo: hexWithAlpha(fd.axisLabelFill, 8),
    haloStroke: hexWithAlpha(fd.gridStroke, 30),
    ring: hexWithAlpha(fd.gridStroke, 50),
    anchor: fd.axisLabelFill,
    title: fd.axisLabelFill,
    label: fd.axisLabelFill,
    labelStrong: fd.networkLabelText,
  };
}

/** The design system ships these colours but leaves them out of its types. */
type SystemColors = Record<
  'success' | 'error',
  { text: { default: string; inverted: string } }
>;

/** Rise and fall of a trend, from the design system's status colours. */
export function trendColors(mode: Mode): { up: string; down: string } {
  const { success, error } = (lightTheme.colors as unknown as { system: SystemColors }).system;
  const shade = mode === 'dark' ? 'inverted' : 'default';
  return { up: success.text[shade], down: error.text[shade] };
}
