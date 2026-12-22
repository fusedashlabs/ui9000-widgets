import { drag, type D3DragEvent } from 'd3-drag';
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type ForceLink,
  type Simulation,
  type SimulationLinkDatum,
} from 'd3-force';
import { select, type Selection } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';

import { MOTION_ENTRANCE_EVENT } from '../../../motion/controller.js';
import { motion } from '../../../motion/tag.js';
import { motionSettings } from '../../../motion/tokens.js';
import { createTextMeasure, type MeasureText } from '../../matrix-chart/lib/heatmap-layout.js';
import { forceBoxCollide, forceDragPush, separateFootprints } from '../lib/box-collide.js';
import { forceCircleBounds } from '../lib/circle-bounds.js';
import { getCharge, getCircleFitTransform, getLayoutRadius, getLinkLength, getLinkPoint } from '../lib/fit.js';
import {
  CANVAS_HEIGHT,
  CAP_HEIGHT,
  CANVAS_WIDTH,
  CENTER_PULL,
  HUB_PULL,
  CIRCLE_BOUNDS_STRENGTH,
  COLLIDE_GAP,
  INITIAL_NODE_RADIUS_RATIO,
  ISOLATED_NODE_PULL,
  LAYOUT_EDGE_GAP,
  LAYOUT_MAX_FILL,
  LAYOUT_RADIUS_RATIO,
  LINK_TAG_FONT_SIZE,
  LINK_TAG_HEIGHT,
  LINK_TAG_PADDING_X,
  LINK_WIDTH,
  MAX_LINK_SHARE,
  MAX_ZOOM,
  MIN_LINK_SHARE,
  MIN_ZOOM,
  NODE_BORDER_WIDTH,
  NODE_DISPLAY_SCALE,
  NODE_GLOW_BLUR,
  NODE_GLOW_RATIO,
  NODE_HALO_WIDTH,
  NODE_LABEL_GAP,
  NODE_LABEL_SIZES,
  NODE_RING_SHARE,
  NODE_TAG_PADDING_X,
  NODE_TAG_LINE_GAP,
  NODE_TAG_PADDING_Y,
  NODE_TAG_RADIUS,
  NODE_VALUE_FONT_SHARE,
  LABEL_BADGE_RADIUS,
  PLUS_BADGE_RADIUS,
  POINTED_DISC_MAX,
  POINTED_DISC_MIN,
  POINTED_DISC_RATIO,
  RING_NODE_MAX_SIZE,
  SELECTED_RING_WIDTH,
  VIEWBOX_OFFSET_X,
  VIEWBOX_OFFSET_Y,
  WARM_UP_TICKS,
} from '../lib/graph-constants.js';
import { untangleBySwaps } from '../lib/untangle.js';
import { getNodeArea, getNodeFootprint, getNodeLabelLayout, type Footprint } from '../lib/label-layout.js';
import type { SimNode } from '../lib/layout-types.js';
import {
  DEFAULT_NODE_COLOR,
  formatLinkValue,
  formatNodeValue,
  graphThemeColors,
  NODE_SIZES,
  nodeRadius as bucketRadius,
  linkChevrons,
  scaleLinkWidthByMax,
  type GraphThemeColors,
  type NetworkGraphModel,
  type NetworkLink,
  type NetworkNode,
} from '../lib/index.js';
import { drawGraphDecor } from './decor.js';

type SimLink = SimulationLinkDatum<SimNode> & NetworkLink;
type NodeGroup = Selection<SVGGElement, SimNode, null, undefined>;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const DRAG_SLOP = 5;
/** After nodes trade places to untangle links: how hard and how long the forces relax them. */
const UNTANGLE_RELAX_ALPHA = 0.1;
const UNTANGLE_RELAX_TICKS = 60;

export interface RenderNetworkGraphOptions {
  model: NetworkGraphModel;
  /** Nodes shown by the legend window and the timeline; null shows them all. */
  visibleIds: Set<string> | null;
  /** Links shown by the timeline; null shows every link between shown nodes. */
  visibleLinkIds?: Set<string> | null;
  themeMode?: 'light' | 'dark';
  fontFamily?: string;
  activeNodeId?: string | null;
  /** Nodes of the selected topic, brought forward while no node is selected. */
  topicIds?: Set<string> | null;
  /** A plain wheel zooms; otherwise it needs Ctrl / Cmd and a plain wheel scrolls the page. */
  wheelZoom?: boolean;
  /** Nodes moved on screen (a layout step, a drag, a zoom or a pan). */
  onMove?: () => void;
  measure?: MeasureText;
  onSelect?: (id: string | null) => void;
  /** Click on the "+" of the selected node. */
  onOpenFocus?: (id: string) => void;
  /** The pointer came onto a node (its id) or left it (null). */
  onHover?: (id: string | null) => void;
  /** The selected node's name and value: in a tag beside it (default), or as its name, in bold. */
  selectedLabel?: SelectedLabel;
  /** The viewer collapsed or expanded the selected node's tag with its badge. */
  onSelectedLabelChange?: (mode: SelectedLabel) => void;
  /** The view went back to its opening zoom and place (a reset, of the view alone or with the layout). */
  onResetView?: () => void;
  /** The view or the layout left how the graph opened (true), or came back to it (false). */
  onChanged?: (changed: boolean) => void;
}

/** How the selected node shows its name and value: a tag beside it, or its name in bold. */
export type SelectedLabel = 'tag' | 'name';

interface GraphState {
  simulation: Simulation<SimNode, SimLink>;
  svg: SVGSVGElement;
  zoomBehavior: ZoomBehavior<SVGSVGElement, unknown>;
  nodeElements: Map<string, SVGGElement>;
  refresh: () => void;
  setActive: (id: string | null) => void;
  setTopic: (ids: Set<string> | null) => void;
  setPointed: (id: string | null) => void;
  setSelectedLabel: (mode: SelectedLabel) => void;
  /** Eases the view, and with `layout` the nodes too, back to how the graph opened. */
  reset: (layout: boolean) => void;
  /** The connections list closed: an unchanged view glides back from its slide to where it opened. */
  returnHome: () => void;
  /** A slide that will count as the opening view starts: no change is reported while it runs. */
  startHomeSlide: () => void;
  /** The view as it is now counts as the opening one: the slide clear of the connections list. */
  markHomeView: () => void;
  setColors: (colors: GraphThemeColors, nodes: NetworkNode[]) => void;
  setVisible: (ids: Set<string> | null, linkIds?: Set<string> | null) => void;
  setWheelZoom: (on: boolean) => void;
  dispose: () => void;
}

const GRAPHS = new WeakMap<HTMLElement, GraphState>();
let nextDecorId = 0;

/** A colour made `steps` darker, the way d3's `darker` does. */
function darken(color: string, steps: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!steps || !hex) return color;
  const factor = 0.7 ** steps;
  const channel = (index: number): string =>
    Math.round(parseInt(hex.slice(index, index + 2), 16) * factor)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}

const isRingNode = (radius: number): boolean => radius <= RING_NODE_MAX_SIZE;

function createNodeElements(group: NodeGroup, node: SimNode, radius: number): void {
  const visual = group.append('g').attr('class', 'node-visual').style('pointer-events', 'none');
  visual
    .append('circle')
    .attr('class', 'node-pointed-disc')
    .attr('r', radius + Math.min(Math.max(radius * POINTED_DISC_RATIO, POINTED_DISC_MIN), POINTED_DISC_MAX))
    .style('opacity', 0)
    .style('transition', 'opacity 0.2s ease');
  visual
    .append('circle')
    .attr('class', 'node-glow')
    .attr('r', Math.max(radius * NODE_GLOW_RATIO, 28))
    .style('opacity', 0);
  visual.append('circle').attr('class', 'node-halo').attr('r', radius + NODE_HALO_WIDTH);

  const ring = isRingNode(radius);
  visual
    .append('circle')
    .attr('class', 'node-background')
    .attr('data-ring', ring ? 'true' : 'false')
    .attr('r', ring ? radius * (1 - NODE_RING_SHARE / 2) : radius)
    .attr('stroke-width', ring ? radius * NODE_RING_SHARE : 0);

  if (node.img) {
    visual
      .append('image')
      .attr('class', 'node-image')
      .attr('href', node.img)
      .attr('preserveAspectRatio', 'xMidYMid slice')
      .attr('width', radius * 2)
      .attr('height', radius * 2)
      .attr('x', -radius)
      .attr('y', -radius)
      .attr('clip-path', `circle(${radius}px at ${radius}px ${radius}px)`);
  }

  visual
    .append('circle')
    .attr('class', 'node-selected-ring')
    .attr('r', radius + NODE_HALO_WIDTH)
    .attr('fill', 'none')
    .attr('stroke-width', SELECTED_RING_WIDTH)
    .style('opacity', 0);

  const offset = (radius + NODE_HALO_WIDTH) * Math.SQRT1_2;
  const plus = visual
    .append('g')
    .attr('class', 'node-plus')
    .attr('transform', `translate(${offset}, ${-offset})`)
    .style('opacity', 0);
  plus.append('circle').attr('class', 'node-plus-badge').attr('r', PLUS_BADGE_RADIUS);
  plus
    .append('path')
    .attr('d', 'M-5 0 H5 M0 -5 V5')
    .attr('stroke', '#FFFFFF')
    .attr('stroke-width', 1.5)
    .attr('stroke-linecap', 'round');
}

/** Node name under the circle, on up to two lines. */
function createNodeLabel(
  group: NodeGroup,
  node: SimNode,
  radius: number,
  measure: MeasureText,
): void {
  const label = String(node.label ?? node.id);
  const { fontSize, lineHeight, lines, value, valueFontSize } = getNodeLabelLayout(
    label,
    radius,
    measure,
    formatNodeValue(node.value),
  );
  const labelGroup = group
    .select<SVGGElement>('.node-visual')
    .append('g')
    .attr('class', 'node-label')
    .attr('transform', `translate(0, ${radius + NODE_LABEL_GAP})`);
  // A cut name shows whole on hover.
  if (lines.join(' ') !== label.replace(/\s+/g, ' ').trim()) {
    labelGroup.append('title').text(label);
  }
  const text = labelGroup
    .append('text')
    .attr('class', 'node-label-title')
    .attr('font-size', fontSize)
    .attr('text-anchor', 'middle');
  lines.forEach((line, index) => {
    text
      .append('tspan')
      .attr('x', 0)
      .attr('y', index * lineHeight)
      .attr('dominant-baseline', 'hanging')
      .text(line);
  });
  if (value) {
    text
      .append('tspan')
      .attr('class', 'node-label-value')
      .attr('x', 0)
      .attr('y', lines.length * lineHeight)
      .attr('dominant-baseline', 'hanging')
      .attr('font-size', valueFontSize)
      .text(value);
  }
}

/** How far below a hanging-baseline line the middle of its capitals sits, per unit of font size (Inter). */
const CAP_MIDDLE = 0.4;

/** The chevron on the badge that collapses or expands the selected node's tag: its height. */
const CHEVRON_HEIGHT = 10;

/** The badge beside a collapsed name is smaller, sized to the name rather than the tag: its radius, chevron height and line. */
const EXPAND_BADGE = { radius: 13, chevron: 10, stroke: 2.4 };

/** A label badge's size: the tag's matches the "+" badge, the name's is smaller. */
function labelBadgeSize(kind: 'collapse' | 'expand'): { radius: number; chevron: number; stroke: number } {
  return kind === 'expand' ? EXPAND_BADGE : { radius: LABEL_BADGE_RADIUS, chevron: CHEVRON_HEIGHT, stroke: 2.6 };
}

/** Every node's name: its shadow reaches this far past the letters, then fades over this. */
const LABEL_SHADOW_SPREAD = 3;
const LABEL_SHADOW_BLUR = 4;

/** Width a name takes in semibold type: the measure is for regular type. */
const SEMIBOLD_WIDTH = 1.06;
/** …and in bold, the selected node's name once its tag is collapsed. */
const BOLD_WIDTH = 1.09;

/**
 * Name and value of the selected node in a dark tag on its right. The tag tucks under the node
 * unless the "+" of the node would sit on it; then it starts past the "+".
 */
function createNodeTag(
  group: NodeGroup,
  node: SimNode,
  radius: number,
  measure: MeasureText,
  colors: GraphThemeColors,
): { tag: Selection<SVGGElement, unknown, null, undefined>; right: number } {
  const name = String(node.label ?? node.id);
  const value = formatNodeValue(node.value);
  const fontSize = NODE_LABEL_SIZES.large;
  const valueSize = Math.round(fontSize * NODE_VALUE_FONT_SHARE);
  // Laid out on the letters, not on line boxes, so the room above the name's capitals and
  // below the value's baseline (figures have no descenders) is the same.
  const nameBaseline = NODE_TAG_PADDING_Y + fontSize * CAP_HEIGHT;
  const valueBaseline = nameBaseline + NODE_TAG_LINE_GAP + valueSize * CAP_HEIGHT;
  const height = (value ? valueBaseline : nameBaseline) + NODE_TAG_PADDING_Y;
  const textWidth = Math.max(
    measure(name, fontSize) * SEMIBOLD_WIDTH,
    value ? measure(value, valueSize) : 0,
  );
  // The tag starts behind the node, so the two read as one piece; the "+" badge, drawn
  // above the tag, sits on the join. The text starts past the node's ring.
  const left = radius * 0.5;
  const textX = radius + NODE_HALO_WIDTH + NODE_TAG_PADDING_X;

  // Its own hover shows the badge that collapses it; a press on it drags the node, as on the node.
  const tag = group
    .select<SVGGElement>('.node-visual')
    .insert('g', '.node-halo')
    .attr('class', 'node-tag')
    .style('pointer-events', 'all') as unknown as Selection<SVGGElement, unknown, null, undefined>;
  const right = textX + textWidth + NODE_TAG_PADDING_X;
  tag
    .append('rect')
    .attr('x', left)
    .attr('y', -height / 2)
    .attr('width', right - left)
    .attr('height', height)
    .attr('rx', NODE_TAG_RADIUS)
    .attr('fill', colors.tagFill);
  const text = tag.append('text').attr('font-size', fontSize);
  text
    .append('tspan')
    .attr('x', textX)
    .attr('y', -height / 2 + nameBaseline)
    .attr('font-weight', 600)
    .attr('fill', colors.tagText)
    .text(name);
  if (value) {
    text
      .append('tspan')
      .attr('x', textX)
      .attr('y', -height / 2 + valueBaseline)
      .attr('font-size', valueSize)
      .attr('fill', colors.tagTextMuted)
      .text(value);
  }
  return { tag, right };
}

/**
 * Round badge that folds the selected node's tag into its name ("collapse", a chevron back toward
 * the node) or unfolds it again ("expand", a chevron out to where the tag goes). Hidden until its
 * tag or name is hovered or it has focus; a button for the keyboard too.
 */
function appendLabelBadge(
  parent: Selection<SVGGElement, unknown, null, undefined>,
  x: number,
  y: number,
  kind: 'collapse' | 'expand',
  colors: GraphThemeColors,
  onToggle: () => void,
): Selection<SVGGElement, unknown, null, undefined> {
  const label = kind === 'collapse' ? 'Collapse label' : 'Expand label';
  const badge = parent
    .append('g')
    .attr('class', `node-label-badge node-label-${kind}`)
    .attr('transform', `translate(${x}, ${y})`)
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', label)
    .style('cursor', 'pointer')
    .style('pointer-events', 'all')
    .style('outline', 'none')
    .style('opacity', 0)
    .style('transition', 'opacity 0.15s ease');
  badge.append('title').text(label);
  const size = labelBadgeSize(kind);
  badge
    .append('circle')
    .attr('r', size.radius)
    .attr('fill', colors.tagFill)
    .attr('stroke', colors.nodeHalo)
    .attr('stroke-width', NODE_HALO_WIDTH);
  // About as much of the badge as the "+" takes of its own, so the angle still reads when small.
  const arm = size.chevron / 2;
  const tip = (kind === 'collapse' ? -1 : 1) * arm * 0.58;
  badge
    .append('path')
    .attr('d', `M${-tip} ${-arm} L${tip} 0 L${-tip} ${arm}`)
    .attr('fill', 'none')
    .attr('stroke', colors.tagText)
    .attr('stroke-width', size.stroke)
    .attr('stroke-linecap', 'round')
    .attr('stroke-linejoin', 'round');
  // Its own press: no node drag, no pan, no click on what lies under it.
  badge
    .on('mousedown', (event: MouseEvent) => event.stopPropagation())
    .on('click', (event: MouseEvent) => {
      event.stopPropagation();
      onToggle();
    })
    .on('keydown', (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onToggle();
    });
  return badge;
}

interface NodeVisualState {
  isActive: boolean;
  /** The selected node shows its name, in bold, instead of its tag. */
  labelCollapsed: boolean;
  isHovered: boolean;
  /** Pointed at from outside the graph (a row of the connections list): hovered, with a soft disc. */
  isPointed: boolean;
  isNeighbor: boolean;
  hasActive: boolean;
  /** In the selected topic; `hasTopic` when that topic has a shown node, `emptyTopic` when not. */
  inTopic: boolean;
  hasTopic: boolean;
  emptyTopic: boolean;
}

/** The selected node's blur filter, and a radial gradient per node colour for the others. */
interface NodeGlow {
  filter: string;
  /** Shadow in the page colour under every node's name, over the links and tags it crosses. */
  labelShadow: string;
  gradient: (color: string) => string;
}

/** Stops of the resting glow: strong at the centre, which the node covers, and soft at the edge. */
const GLOW_STOPS: readonly [offset: number, opacity: number][] = [
  [0, 1],
  [0.45, 0.6],
  [0.75, 0.2],
  [1, 0],
];

/** Colours and visibility of every layer of a node for its current state. */
function applyNodeState(
  group: NodeGroup,
  node: SimNode,
  radius: number,
  state: NodeVisualState,
  colors: GraphThemeColors,
  glow: NodeGlow,
): void {
  const { isActive, isPointed, isNeighbor, hasActive, inTopic, hasTopic, emptyTopic, labelCollapsed } = state;
  const isHovered = state.isHovered || isPointed;
  const ring = isRingNode(radius);
  const color = node.color ?? DEFAULT_NODE_COLOR;
  const related = isActive || isNeighbor;
  // A selected node dims what is not linked to it, but for the selected topic's nodes, which
  // look as with the topic alone; else a selected topic dims, more gently, what is not in it.
  // A topic with nothing shown dims the whole graph, gentler still: nothing here is in it.
  let visualOpacity = 1;
  if (hasActive && !related && !inTopic && !isHovered) visualOpacity = colors.dimmedOpacity;
  else if (!hasActive && hasTopic && !inTopic && !isHovered) visualOpacity = colors.topicDimmedOpacity;
  else if (!hasActive && emptyTopic && !isHovered) visualOpacity = colors.topicEmptyOpacity;

  group.select('.node-visual').style('opacity', visualOpacity);
  group.select('.node-halo').attr('fill', colors.nodeHalo);
  group
    .select('.node-pointed-disc')
    .attr('fill', colors.pointedDisc)
    .style('opacity', isPointed ? 1 : 0);

  let strength = ring ? colors.smallNodeRestOpacity : colors.nodeRestOpacity;
  if (related || isHovered || inTopic) strength = 1;
  const background = group
    .select('.node-background')
    .attr('fill', ring ? colors.ringFill : color)
    .attr('fill-opacity', ring ? 1 : strength)
    .attr('stroke', darken(color, colors.nodeEdgeDarker))
    .attr('stroke-opacity', strength)
    .style('opacity', node.img ? 0 : 1);
  // A ring's width comes with its size.
  if (!ring) background.attr('stroke-width', colors.nodeEdgeWidth);

  // Every node has a faint glow, a radial gradient; the selected node's is stronger and blurred.
  // The blur is set on the selected node only: it is the costly part. The selected topic's
  // nodes glow between the two, also while a node is selected.
  let glowOpacity = colors.glowRestOpacity;
  if (isActive) glowOpacity = colors.glowOpacity;
  else if (inTopic) glowOpacity = colors.topicGlowOpacity;
  group
    .select('.node-glow')
    .attr('fill', isActive ? color : `url(#${glow.gradient(color)})`)
    .attr('filter', isActive ? `url(#${glow.filter})` : null)
    .style('opacity', glowOpacity);
  group
    .select('.node-selected-ring')
    .attr('stroke', colors.selectedRing)
    .attr('stroke-opacity', isActive ? 1 : 0.6)
    .style('opacity', isActive || isHovered ? 1 : 0);
  group.select('.node-plus-badge').attr('fill', colors.accent);
  group
    .select('.node-plus')
    .style('opacity', isActive ? 1 : 0)
    .style('pointer-events', isActive ? 'all' : 'none');

  let labelColor = colors.labelMuted;
  if (radius >= NODE_SIZES.lg * 1.5) labelColor = colors.label;
  else if (radius > RING_NODE_MAX_SIZE) labelColor = colors.labelMid;
  if (isNeighbor || isHovered || inTopic || isActive) labelColor = colors.labelStrong;
  // Only the selected node's name is bold, once its tag is collapsed; its neighbours' stand out by colour.
  group
    .select('.node-label-title')
    .attr('fill', labelColor)
    .attr('font-weight', isActive ? 700 : 400)
    .attr('filter', `url(#${glow.labelShadow})`);
  group
    .select('.node-label-value')
    .attr('fill-opacity', isNeighbor || isActive ? 0.8 : 0.7)
    .attr('font-weight', 400);
  // The selected node's name and value are in its tag, unless the viewer collapsed it.
  group
    .select('.node-label')
    .style('opacity', isActive && !labelCollapsed ? 0 : 1)
    .style('pointer-events', isActive && labelCollapsed ? 'all' : 'none');
}

const endpoint = (end: string | SimNode): string => (typeof end === 'object' ? end.id : end);

/**
 * Entrance order, from the settled layout (the graph is laid out before the first paint, so these
 * positions are final): nodes pop from the centre of the graph outwards with their names, and each
 * edge draws once both its ends are in. Hidden nodes and edges end at their own opacity, 0.
 */
function tagEntrance(
  nodes: SimNode[],
  links: SimLink[],
  nodeElements: Map<string, SVGGElement>,
  lineElements: Map<string, SVGLineElement>,
): void {
  if (!nodes.length) return;
  const xs = nodes.map((node) => node.x ?? 0);
  const ys = nodes.map((node) => node.y ?? 0);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const rank = new Map(
    [...nodes]
      .sort((a, b) => Math.hypot((a.x ?? 0) - cx, (a.y ?? 0) - cy) - Math.hypot((b.x ?? 0) - cx, (b.y ?? 0) - cy))
      .map((node, index) => [node.id, index]),
  );
  for (const node of nodes) {
    const visual = nodeElements.get(node.id)?.querySelector<SVGGElement>('.node-visual');
    if (visual) motion(select(visual), 'pop', { i: rank.get(node.id) ?? 0, key: node.id });
  }
  for (const link of links) {
    const line = lineElements.get(link.id);
    if (!line) continue;
    const a = rank.get(endpoint(link.source as string | SimNode)) ?? 0;
    const b = rank.get(endpoint(link.target as string | SimNode)) ?? 0;
    motion(select(line), 'link', { i: Math.max(a, b) * 4096 + Math.min(a, b), d: 240 });
  }
}



/** How long a selected link's value tag and chevrons take to fade in once the link has drawn. */
const LINK_DECOR_FADE_MS = 280;

/** The latest wait per line: an older one (a replay started over it) shows nothing. */
const LINE_WAITS = new WeakMap<SVGLineElement, number>();

/**
 * A selected link's value tag and chevrons wait for the link itself: while the entrance draws the
 * line, they stay hidden, then fade in as it lands. With no entrance playing they show at once.
 * The entrance is built right after the draw, so the line's animations are read a microtask later.
 */
function revealAfterLine(line: SVGLineElement, parts: SVGElement[]): void {
  if (typeof line.getAnimations !== 'function') return;
  const wait = (LINE_WAITS.get(line) ?? 0) + 1;
  LINE_WAITS.set(line, wait);
  for (const part of parts) part.style.opacity = '0';
  const show = (fade: boolean): void => {
    if (LINE_WAITS.get(line) !== wait) return;
    for (const part of parts) {
      part.style.removeProperty('opacity');
      const { enabled, speed } = motionSettings();
      if (fade && enabled && typeof part.animate === 'function') {
        part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LINK_DECOR_FADE_MS * speed, easing: 'ease-out' });
      }
    }
  };
  queueMicrotask(() => {
    const drawing = line.getAnimations().filter((animation) => animation.playState !== 'finished');
    if (!drawing.length) {
      show(false);
      return;
    }
    // A cancelled entrance (a redraw, a replay) shows them straight away.
    void Promise.all(drawing.map((animation) => animation.finished)).then(
      () => show(true),
      () => show(false),
    );
  });
}

export function stopNetworkGraph(container: HTMLElement): void {
  GRAPHS.get(container)?.dispose();
  GRAPHS.delete(container);
}

/** Applies the legend window and the timeline in place: no node moves unless the laid-out graph changes. */
export function updateNetworkGraphVisibility(
  container: HTMLElement,
  visibleIds: Set<string> | null,
  visibleLinkIds?: Set<string> | null,
): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setVisible(visibleIds, visibleLinkIds);
  return true;
}

/** The SVG scales with its view box, so a resize never touches the layout. */
export function resizeNetworkGraph(container: HTMLElement, width: number, height: number): boolean {
  return GRAPHS.has(container) && width > 0 && height > 0;
}

/** Selection made outside the graph (heatmap row, connections panel). */
export function setNetworkGraphActive(container: HTMLElement, id: string | null): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setActive(id);
  return true;
}

/** A node pointed at from outside the graph (a row of the connections list), or none. */
export function setNetworkGraphPointed(container: HTMLElement, id: string | null): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setPointed(id);
  return true;
}

/** The host set how the selected node shows its name: redraws its tag or its name in place. */
export function setNetworkGraphSelectedLabel(container: HTMLElement, mode: SelectedLabel): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setSelectedLabel(mode);
  return true;
}

/** The selected topic's nodes changed: repaints in place. */
export function setNetworkGraphTopic(container: HTMLElement, ids: Set<string> | null): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setTopic(ids);
  return true;
}

/** Theme or page style changed: repaints in place. `nodes` carry the new node colours. */
export function setNetworkGraphColors(
  container: HTMLElement,
  mode: 'light' | 'dark',
  nodes: NetworkNode[],
): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setColors(graphThemeColors(mode), nodes);
  return true;
}

/** Turns plain-wheel zoom on or off without drawing the graph again. */
export function setNetworkGraphWheelZoom(container: HTMLElement, on: boolean): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.setWheelZoom(on);
  return true;
}

/**
 * Which pointer and wheel events pan or zoom the canvas. A plain wheel
 * scrolls the page unless `wheelZoom`; only the main button pans (ctrl+click
 * is a right click on macOS); a press on a node drags the node instead.
 */
export function allowZoomEvent(
  event: {
    type: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    button?: number;
    target?: EventTarget | null;
  },
  wheelZoom: boolean,
): boolean {
  if (event.type === 'wheel') return wheelZoom || !!event.ctrlKey || !!event.metaKey;
  // That double click resets the view instead of zooming in.
  if (event.type === 'dblclick' && isResetViewEvent(event)) return false;
  if ((event.button ?? 0) !== 0 || event.ctrlKey) return false;
  return !(event.target as Element | null)?.closest?.('g.node');
}

/**
 * The connections list closed: the graph glides back from the slide that made room for it, to
 * where it opened. Only while the viewer has not moved the view or the layout (no reset button).
 */
export function returnNetworkGraphHome(container: HTMLElement): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.returnHome();
  return true;
}

/** Puts the view and the nodes back as the graph opened: the reset button. */
export function resetNetworkGraph(container: HTMLElement): boolean {
  const state = GRAPHS.get(container);
  if (!state) return false;
  state.reset(true);
  return true;
}

/**
 * Cmd (macOS) or alt (elsewhere; either works on both) with a click: its double click resets the
 * view. Ctrl is left out, as ctrl and a click opens the context menu on macOS.
 */
export function isResetViewEvent(event: { metaKey?: boolean; altKey?: boolean }): boolean {
  return !!event.metaKey || !!event.altKey;
}

const PAN_MS = 320;
const ZOOM_MS = 320;
const RESET_VIEW_MS = 450;
const PAN_FRAMES = new WeakMap<HTMLElement, number>();
/** A zoom under way: its frame, and the share of its factor still to come. */
const ZOOMS = new WeakMap<HTMLElement, { frame: number; left: number }>();

/**
 * Zooms around the centre of the canvas, eased as a reset is; `factor` > 1 zooms in. At once when
 * motion is off. A zoom under way hands on what it had left, so quick clicks add up; a pan or reset
 * that starts meanwhile drops it.
 */
export function zoomNetworkGraph(container: HTMLElement, factor: number): void {
  const state = GRAPHS.get(container);
  if (!state) return;
  const by = (share: number): void => {
    select(state.svg).call(state.zoomBehavior.scaleBy, share);
  };
  const running = ZOOMS.get(container);
  const total = running && running.frame === PAN_FRAMES.get(container) ? factor * running.left : factor;
  cancelAnimationFrame(PAN_FRAMES.get(container) ?? 0);
  ZOOMS.delete(container);
  const { enabled, speed } = motionSettings();
  if (!enabled) {
    by(total);
    return;
  }
  const duration = ZOOM_MS / speed;
  const start = performance.now();
  let done = 0;
  const step = (now: number): void => {
    const t = Math.min(1, Math.max(0, now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    by(total ** (eased - done));
    done = eased;
    if (t < 1) {
      const frame = requestAnimationFrame(step);
      PAN_FRAMES.set(container, frame);
      ZOOMS.set(container, { frame, left: total ** (1 - done) });
    } else ZOOMS.delete(container);
  };
  const frame = requestAnimationFrame(step);
  PAN_FRAMES.set(container, frame);
  ZOOMS.set(container, { frame, left: total });
}

/**
 * Slides the graph by `dx`, `dy` screen pixels, eased, as a pan would (overlays follow
 * through `onMove`); at once when motion is off. A new slide replaces one under way.
 * `asHome`: where it lands counts as the opening view, so a reset button does not show for it.
 */
export function panNetworkGraph(container: HTMLElement, dx: number, dy: number, asHome = false): void {
  const state = GRAPHS.get(container);
  if (!state || (!dx && !dy)) return;
  cancelAnimationFrame(PAN_FRAMES.get(container) ?? 0);
  if (asHome) state.startHomeSlide();
  const svg = state.svg;
  // Screen pixels to view-box units: the view box scales the fixed canvas to the widget.
  const scale = svg.getScreenCTM?.()?.a || 1;
  const by = (share: number): void => {
    const { k } = zoomTransform(svg);
    select(svg).call(state.zoomBehavior.translateBy, (dx * share) / scale / k, (dy * share) / scale / k);
  };
  const { enabled, speed } = motionSettings();
  if (!enabled) {
    by(1);
    if (asHome) state.markHomeView();
    return;
  }
  const duration = PAN_MS / speed;
  const start = performance.now();
  let done = 0;
  const step = (now: number): void => {
    const t = Math.min(1, Math.max(0, now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    by(eased - done);
    done = eased;
    if (t < 1) PAN_FRAMES.set(container, requestAnimationFrame(step));
    else if (asHome) state.markHomeView();
  };
  PAN_FRAMES.set(container, requestAnimationFrame(step));
}

/** Circle of a node, used to anchor overlays to it. */
export function networkNodeElement(container: HTMLElement, id: string): SVGCircleElement | null {
  return GRAPHS.get(container)?.nodeElements.get(id)?.querySelector('.node-background') ?? null;
}

/**
 * Screen boxes of the shown nodes and of their names, as drawn: the selected node's tag, which
 * stands in for its name, is measured on its own.
 */
export function networkNodeBoxes(container: HTMLElement): DOMRect[] {
  const state = GRAPHS.get(container);
  if (!state) return [];
  const boxes: DOMRect[] = [];
  for (const group of state.nodeElements.values()) {
    if (group.style.opacity === '0') continue;
    const parts = [group.querySelector('.node-background'), group.querySelector<SVGGElement>('.node-label')];
    for (const part of parts) {
      if (!part || (part as SVGElement).style.opacity === '0') continue;
      const box = part.getBoundingClientRect();
      if (box.width && box.height) boxes.push(box);
    }
  }
  return boxes;
}

/** Background of the selected node's name tag, beside the node; null on any other node. */
export function networkNodeTagElement(container: HTMLElement, id: string): SVGRectElement | null {
  return GRAPHS.get(container)?.nodeElements.get(id)?.querySelector('.node-tag rect') ?? null;
}

/**
 * Network design: the graph fills a dashed circle on a fixed canvas that the
 * SVG view box scales to the widget. Laid out before the first paint, so it
 * opens settled; dragging, the legend window and the theme keep the layout.
 */
export function renderNetworkGraph(
  container: HTMLElement,
  options: RenderNetworkGraphOptions,
): void {
  const {
    model,
    visibleIds,
    themeMode = 'light',
    fontFamily,
    onSelect,
    onOpenFocus,
    onHover,
    onResetView,
    onChanged,
    onSelectedLabelChange,
  } = options;
  let labelMode: SelectedLabel = options.selectedLabel ?? 'tag';
  const { visibleLinkIds = null, onMove } = options;
  let wheelZoom = options.wheelZoom ?? false;

  stopNetworkGraph(container);
  container.replaceChildren();
  if (!model.nodes.length) return;

  const width = CANVAS_WIDTH;
  const height = CANVAS_HEIGHT;
  const centerX = width / 2;
  const centerY = height / 2;
  let colors = graphThemeColors(themeMode);
  let activeId = options.activeNodeId ?? null;
  let topicIds = options.topicIds ?? null;
  let hoveredId: string | null = null;
  /** Node pointed at from outside the graph: a row of the connections list. */
  let pointedId: string | null = null;
  let dragging = false;
  let moved = false;
  // How the graph opened: the nodes' places until a drag moves one, and the view, with any slide
  // clear of the connections list. Leaving either shows the reset button.
  const home = new Map<string, { x: number; y: number }>();
  let layoutMoved = false;
  let homeView: ZoomTransform | null = null;
  let changed = false;
  let homeSliding = false;
  /** The slide under way started from the opening view: only then does it count as part of it. */
  let slideFromHome = false;
  const reportChanged = (): void => {
    if (!homeView || homeSliding) return;
    const view = zoomTransform(svgNode);
    const off =
      layoutMoved ||
      Math.abs(view.k / homeView.k - 1) > 1e-3 ||
      Math.abs(view.x - homeView.x) > 0.5 ||
      Math.abs(view.y - homeView.y) > 0.5;
    if (off === changed) return;
    changed = off;
    onChanged?.(off);
  };
  let dragStart: { x: number; y: number } | null = null;

  const svgSelection = select(container)
    .append('svg')
    .attr('width', '100%')
    .attr('height', '100%')
    .attr('role', 'img')
    .attr('aria-label', 'Network graph')
    .attr('viewBox', `${VIEWBOX_OFFSET_X} ${VIEWBOX_OFFSET_Y} ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('display', 'block');
  const svgNode = svgSelection.node() as SVGSVGElement;
  if (fontFamily) svgSelection.style('font-family', fontFamily);

  const measure = options.measure ?? createTextMeasure(fontFamily || 'sans-serif');
  nextDecorId += 1;
  const uid = nextDecorId;
  const defs = svgSelection.append('defs');
  const glowFilter = `graph-glow-${uid}`;
  defs
    .append('filter')
    .attr('id', glowFilter)
    .attr('x', '-100%')
    .attr('y', '-100%')
    .attr('width', '300%')
    .attr('height', '300%')
    .append('feGaussianBlur')
    .attr('stdDeviation', NODE_GLOW_BLUR);
  // A strong shadow in the page colour round every name: the letters thickened, blurred and filled
  // with the surface, under the name itself.
  const addLabelShadow = (id: string, spread: number, blur: number, layers: number): void => {
    const shadow = defs
      .append('filter')
      .attr('id', id)
      // In sRGB, as the page is: in the default linear light, the letters' soft edges come out pale.
      .attr('color-interpolation-filters', 'sRGB')
      .attr('x', '-20%')
      .attr('y', '-40%')
      .attr('width', '140%')
      .attr('height', '180%');
    shadow
      .append('feMorphology')
      .attr('in', 'SourceAlpha')
      .attr('operator', 'dilate')
      .attr('radius', spread)
      .attr('result', 'thick');
    shadow.append('feGaussianBlur').attr('in', 'thick').attr('stdDeviation', blur).attr('result', 'soft');
    shadow.append('feFlood').style('flood-color', 'var(--ui9000-color-surface, #ffffff)').attr('result', 'page');
    shadow.append('feComposite').attr('in', 'page').attr('in2', 'soft').attr('operator', 'in').attr('result', 'halo');
    const merge = shadow.append('feMerge');
    // Laid more than once for a solid core under the letters that still fades at its edge.
    for (let layer = 0; layer < layers; layer += 1) merge.append('feMergeNode').attr('in', 'halo');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');
  };
  const labelShadow = `graph-label-shadow-${uid}`;
  addLabelShadow(labelShadow, LABEL_SHADOW_SPREAD, LABEL_SHADOW_BLUR, 2);
  const glowGradients = new Map<string, string>();
  const glow: NodeGlow = {
    filter: glowFilter,
    labelShadow,
    gradient: (color) => {
      let id = glowGradients.get(color);
      if (id) return id;
      id = `graph-glow-${uid}-${glowGradients.size}`;
      glowGradients.set(color, id);
      const gradient = defs.append('radialGradient').attr('id', id);
      for (const [offset, opacity] of GLOW_STOPS) {
        gradient.append('stop').attr('offset', offset).attr('stop-color', color).attr('stop-opacity', opacity);
      }
      return id;
    },
  };
  const root = svgSelection.append('g').attr('class', 'graph-root');
  const decor = root.append('g').attr('class', 'graph-decor').style('pointer-events', 'none');
  const linkLayer = root.append('g').attr('class', 'link-layer');
  // Chevrons along the selected node's links, and their values; under the nodes, so the tag of
  // the selected node, which is raised above every node, is never covered.
  const chevronLayer = root.append('g').attr('class', 'link-chevron-layer').style('pointer-events', 'none');
  const linkTagLayer = root.append('g').attr('class', 'link-tag-layer').style('pointer-events', 'none');
  const nodeLayer = root.append('g').attr('class', 'node-layer');

  const radiusOf = (node: SimNode): number =>
    bucketRadius(node, model.breakpoints) * NODE_DISPLAY_SCALE;

  const maxStart = Math.min(width, height) * INITIAL_NODE_RADIUS_RATIO;
  const nodes: SimNode[] = model.nodes.map((node, index) => {
    const angle = index * GOLDEN_ANGLE;
    const distance = maxStart * Math.sqrt((index + 0.5) / model.nodes.length);
    return {
      ...node,
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
    };
  });
  const links: SimLink[] = model.links.map((link) => ({ ...link }));
  const byId = new Map(nodes.map((node) => [node.id, node]));

  const neighborsOf = (id: string | null): Set<string> => {
    const neighbors = new Set<string>();
    if (!id) return neighbors;
    for (const link of links) {
      const source = endpoint(link.source as string | SimNode);
      const target = endpoint(link.target as string | SimNode);
      if (source === id) neighbors.add(target);
      if (target === id) neighbors.add(source);
    }
    return neighbors;
  };

  const lineElements = new Map<string, SVGLineElement>();
  for (const link of links) {
    const line = linkLayer
      .append('line')
      .attr('class', 'link-line')
      .attr('stroke-linecap', 'round')
      .node() as SVGLineElement;
    lineElements.set(link.id, line);
  }

  const nodeElements = new Map<string, SVGGElement>();
  const shownLinkIds = new Set(links.map((link) => link.id));
  let shownNodeIds: Set<string> = new Set(byId.keys());

  /** A link from edge to edge of its nodes; null until the simulation has bound its ends. */
  const linkEnds = (link: SimLink): { x1: number; y1: number; x2: number; y2: number } | null => {
    const source = link.source as SimNode;
    const target = link.target as SimNode;
    if (typeof source !== 'object' || typeof target !== 'object') return null;
    const sx = source.x ?? centerX;
    const sy = source.y ?? centerY;
    const tx = target.x ?? centerX;
    const ty = target.y ?? centerY;
    const from = getLinkPoint(sx, sy, tx, ty, radiusOf(source));
    const to = getLinkPoint(tx, ty, sx, sy, radiusOf(target));
    return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
  };

  /**
   * The selected node's links: as wide as their value, in the far node's colour fading away
   * from the selected node, with chevrons from source to target and the value in a tag at the middle.
   */
  interface ActiveLink {
    link: SimLink;
    line: SVGLineElement;
    /** The selected node is the link's target: the gradient runs the other way. */
    reversed: boolean;
    gradient: SVGLinearGradientElement;
    width: number;
    chevrons: SVGPathElement;
    tag: SVGGElement;
    tagWidth: number;
  }
  let activeLinks: ActiveLink[] = [];
  let decoratedFor: string | null = null;
  let decorStale = true;

  const placeActive = (): void => {
    for (const { link, reversed, gradient, width, chevrons, tag, tagWidth } of activeLinks) {
      const ends = linkEnds(link);
      if (!ends) continue;
      const { x1, y1, x2, y2 } = ends;
      gradient.setAttribute('x1', String(reversed ? x2 : x1));
      gradient.setAttribute('y1', String(reversed ? y2 : y1));
      gradient.setAttribute('x2', String(reversed ? x1 : x2));
      gradient.setAttribute('y2', String(reversed ? y1 : y2));
      // Pinned to the selected node's end, so the pattern holds still while a neighbour is dragged.
      chevrons.setAttribute('d', linkChevrons(x1, y1, x2, y2, width, reversed ? 'end' : 'start'));
      // Upright text: the tag turns with the link, never upside down.
      let angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle < -90) angle += 180;
      tag.setAttribute('transform', `translate(${(x1 + x2) / 2}, ${(y1 + y2) / 2}) rotate(${angle})`);
      // A link too short to hold its tag goes without.
      tag.style.opacity = Math.hypot(x2 - x1, y2 - y1) > tagWidth + 8 ? '1' : '0';
    }
  };

  const activeParts = ({ chevrons, tag }: ActiveLink): SVGElement[] => {
    const body = tag.querySelector<SVGGElement>('.link-tag-body');
    return body ? [chevrons, body] : [chevrons];
  };
  // A replayed entrance draws the selected links again: their tags and chevrons wait for them again.
  const onEntrance = (): void => {
    for (const active of activeLinks) revealAfterLine(active.line, activeParts(active));
  };
  container.addEventListener(MOTION_ENTRANCE_EVENT, onEntrance);

  // What shows the selected node's badge: the pointer on its tag or on its name and value, or keyboard
  // focus. Not the node: it is hovered and dragged for other things.
  const badgeHolds = new Set<string>();
  let badge: Selection<SVGGElement, unknown, null, undefined> | null = null;
  const holdBadge = (source: string, on: boolean): void => {
    if (on) badgeHolds.add(source);
    else badgeHolds.delete(source);
    badge?.style('opacity', badgeHolds.size ? 1 : 0);
  };
  const setLabelMode = (mode: SelectedLabel, byViewer: boolean): void => {
    if (mode === labelMode) return;
    labelMode = mode;
    // The badge that took the key goes with its tag: its twin takes the keyboard focus. Not after
    // a click: the pointer has moved on, and the new badge waits for its own hover.
    const focused = !!badge?.node()?.matches(':focus-visible');
    decorateLabel();
    refresh();
    onMove?.();
    if (focused) (badge?.node() as SVGGElement | null)?.focus();
    if (byViewer) onSelectedLabelChange?.(mode);
  };

  /** The selected node's tag with its collapse badge, or its bold name with the expand badge. */
  const decorateLabel = (): void => {
    nodeLayer.selectAll('.node-tag, .node-label-badge, .node-label-hit').remove();
    for (const group of nodeElements.values()) {
      select(group).select('.node-label').on('mouseenter.badge', null).on('mouseleave.badge', null);
    }
    badgeHolds.clear();
    badge = null;
    const node = activeId ? byId.get(activeId) : undefined;
    const element = activeId ? nodeElements.get(activeId) : undefined;
    if (!node || !element) return;
    const group = select(element) as NodeGroup;
    const radius = radiusOf(node);
    if (labelMode === 'tag') {
      const { tag, right } = createNodeTag(group, node, radius, measure, colors);
      // On the middle of the tag's right edge, where the tag ends: the chevron folds it back toward the node.
      badge = appendLabelBadge(tag, right, 0, 'collapse', colors, () => setLabelMode('name', true));
      tag.on('mouseenter', () => holdBadge('label', true)).on('mouseleave', () => holdBadge('label', false));
    } else {
      // Right of the name's first line, which is centred under the node, level with its capitals.
      const { fontSize, lineHeight, lines, value, valueFontSize } = getNodeLabelLayout(
        String(node.label ?? node.id),
        radius,
        measure,
        formatNodeValue(node.value),
      );
      const widest = Math.max(...lines.map((line) => measure(line, fontSize))) * BOLD_WIDTH;
      const label = group.select<SVGGElement>('.node-label') as unknown as Selection<
        SVGGElement,
        unknown,
        null,
        undefined
      >;
      const badgeX = widest / 2 + EXPAND_BADGE.radius + 6;
      const badgeY = fontSize * CAP_MIDDLE;
      // One box under the name, its value, the gap to the badge and the whole badge, so the pointer
      // can cross the gaps between them without the badge fading.
      const halfWidth = Math.max(widest, value ? measure(value, valueFontSize) : 0) / 2;
      const top = Math.min(0, badgeY - EXPAND_BADGE.radius);
      const bottom = Math.max(lines.length * lineHeight + (value ? valueFontSize : 0), badgeY + EXPAND_BADGE.radius);
      label
        .insert('rect', ':first-child')
        .attr('class', 'node-label-hit')
        .attr('x', -halfWidth)
        .attr('y', top)
        .attr('width', halfWidth + badgeX + EXPAND_BADGE.radius)
        .attr('height', bottom - top)
        .attr('fill', 'transparent')
        .style('pointer-events', 'all');
      badge = appendLabelBadge(label, badgeX, badgeY, 'expand', colors, () => setLabelMode('tag', true));
      label.on('mouseenter.badge', () => holdBadge('label', true)).on('mouseleave.badge', () => holdBadge('label', false));
    }
    // Keyboard focus shows it; the focus a click leaves does not.
    badge
      .on('focus', (event: FocusEvent) => holdBadge('focus', (event.target as Element).matches(':focus-visible')))
      .on('blur', () => holdBadge('focus', false));
  };

  const decorateActive = (): void => {
    for (const { gradient, chevrons, tag } of activeLinks) {
      gradient.remove();
      chevrons.remove();
      tag.remove();
    }
    activeLinks = [];
    decoratedFor = activeId;
    decorStale = false;
    decorateLabel();
    if (!activeId) return;

    // On top of the other nodes, so nothing covers its tag.
    const activeElement = nodeElements.get(activeId);
    activeElement?.parentNode?.appendChild(activeElement);
    links.forEach((link, index) => {
      const source = endpoint(link.source as string | SimNode);
      const target = endpoint(link.target as string | SimNode);
      const line = lineElements.get(link.id);
      if ((source !== activeId && target !== activeId) || !line || !shownLinkIds.has(link.id)) return;
      const color = byId.get(source === activeId ? target : source)?.color ?? DEFAULT_NODE_COLOR;
      const id = `graph-link-${uid}-${index}`;
      const gradient = defs
        .append('linearGradient')
        .attr('id', id)
        .attr('gradientUnits', 'userSpaceOnUse');
      gradient
        .append('stop')
        .attr('offset', 0)
        .attr('stop-color', color)
        .attr('stop-opacity', colors.linkActiveStart);
      gradient
        .append('stop')
        .attr('offset', 1)
        .attr('stop-color', color)
        .attr('stop-opacity', colors.linkActiveEnd);
      const width = scaleLinkWidthByMax(link.value, model.maxLinkValue);
      line.setAttribute('stroke', `url(#${id})`);
      line.setAttribute('stroke-width', String(width));
      // Bands in the page colour, edge to edge of the line.
      const chevrons = chevronLayer
        .append('path')
        .attr('class', 'link-chevrons')
        .attr('fill', colors.linkChevron)
        .attr('fill-opacity', colors.linkChevronOpacity);
      const text = formatLinkValue(link.value);
      const tagWidth = measure(text, LINK_TAG_FONT_SIZE) * SEMIBOLD_WIDTH + LINK_TAG_PADDING_X * 2;
      const tag = linkTagLayer.append('g').attr('class', 'link-tag');
      // Its own group, so the entrance fade and the too-short check (on `tag`) never overwrite each other.
      const body = tag.append('g').attr('class', 'link-tag-body');
      body
        .append('rect')
        .attr('x', -tagWidth / 2)
        .attr('y', -LINK_TAG_HEIGHT / 2)
        .attr('width', tagWidth)
        .attr('height', LINK_TAG_HEIGHT)
        .attr('rx', LINK_TAG_HEIGHT / 2)
        .attr('fill', colors.tagFill);
      body
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('font-size', LINK_TAG_FONT_SIZE)
        .attr('font-weight', 600)
        .attr('fill', colors.tagText)
        .text(text);
      activeLinks.push({
        link,
        line,
        reversed: target === activeId,
        gradient: gradient.node() as SVGLinearGradientElement,
        width,
        chevrons: chevrons.node() as SVGPathElement,
        tag: tag.node() as SVGGElement,
        tagWidth,
      });
      revealAfterLine(line, activeParts(activeLinks[activeLinks.length - 1]));
    });
    placeActive();
  };

  const refresh = (): void => {
    decor.style('color', colors.decor);
    if (decorStale || decoratedFor !== activeId) decorateActive();
    const neighbors = neighborsOf(activeId);
    const topic = topicIds && [...topicIds].some((id) => shownNodeIds.has(id)) ? topicIds : null;
    const emptyTopic = !!topicIds && !topic;
    for (const node of nodes) {
      const element = nodeElements.get(node.id);
      if (!element) continue;
      applyNodeState(
        select(element) as NodeGroup,
        node,
        radiusOf(node),
        {
          isActive: activeId === node.id,
          labelCollapsed: labelMode === 'name',
          isHovered: hoveredId === node.id,
          isPointed: pointedId === node.id,
          isNeighbor: neighbors.has(node.id),
          hasActive: !!activeId,
          inTopic: !!topic?.has(node.id),
          hasTopic: !!topic,
          emptyTopic,
        },
        colors,
        glow,
      );
    }
    const painted = new Set(activeLinks.map(({ link }) => link.id));
    for (const link of links) {
      const line = lineElements.get(link.id);
      if (!line || painted.has(link.id)) continue;
      let stroke = colors.link;
      // The hovered node's links stand out in a brighter ink, also while a node or topic is selected.
      const ends = [endpoint(link.source as string | SimNode), endpoint(link.target as string | SimNode)];
      const hovered = ends.some((id) => id === hoveredId || id === pointedId);
      if (hovered) stroke = colors.linkHover;
      else if (activeId) stroke = colors.linkDimmed;
      else if (topic) {
        const inside =
          topic.has(endpoint(link.source as string | SimNode)) && topic.has(endpoint(link.target as string | SimNode));
        stroke = inside ? colors.linkTopic : colors.linkTopicDimmed;
      } else if (emptyTopic) stroke = colors.linkTopicEmpty;
      line.setAttribute('stroke', stroke);
      line.setAttribute('stroke-width', String(LINK_WIDTH));
    }
  };

  const setActive = (id: string | null): void => {
    activeId = id;
    refresh();
  };
  const pick = (id: string | null): void => {
    setActive(id);
    onSelect?.(id);
  };

  const zoomBehavior = zoom<SVGSVGElement, unknown>()
    .scaleExtent([MIN_ZOOM, MAX_ZOOM])
    .filter((event) => allowZoomEvent(event, wheelZoom))
    .on('zoom', (event) => {
      root.attr('transform', event.transform);
      onMove?.();
      reportChanged();
    });
  svgSelection.call(zoomBehavior);
  // A click on the empty canvas clears the selection; not one that is part of resetting the view.
  svgSelection.on('click', (event: MouseEvent) => {
    if (isResetViewEvent(event)) return;
    if (!(event.target as SVGElement).closest?.('g.node') && activeId) pick(null);
  });

  let simulation: Simulation<SimNode, SimLink>;
  const dragBehavior = drag<SVGGElement, SimNode>()
    .filter((event: MouseEvent) => event.button === 0)
    .on('start', (event: D3DragEvent<SVGGElement, SimNode, unknown>, node) => {
      event.sourceEvent.stopPropagation();
      dragStart = { x: event.sourceEvent.clientX, y: event.sourceEvent.clientY };
      moved = false;
      if (!event.active) simulation.alphaTarget(0.3).restart();
      node.fx = node.x ?? centerX;
      node.fy = node.y ?? centerY;
      const element = nodeElements.get(node.id);
      if (element) element.style.cursor = 'grabbing';
    })
    .on('drag', (event: D3DragEvent<SVGGElement, SimNode, unknown>, node) => {
      if (dragStart) {
        const distance = Math.hypot(
          event.sourceEvent.clientX - dragStart.x,
          event.sourceEvent.clientY - dragStart.y,
        );
        if (distance > DRAG_SLOP) {
          moved = true;
          dragging = true;
          if (!layoutMoved) {
            layoutMoved = true;
            reportChanged();
          }
        }
      }
      const size = radiusOf(node);
      const nextX = (node.fx ?? node.x ?? centerX) + event.dx;
      const nextY = (node.fy ?? node.y ?? centerY) + event.dy;
      node.fx = Math.max(size, Math.min(width - size, nextX));
      node.fy = Math.max(size, Math.min(height - size, nextY));
    })
    .on('end', (event: D3DragEvent<SVGGElement, SimNode, unknown>, node) => {
      if (!event.active) simulation.alphaTarget(0);
      node.fx = null;
      node.fy = null;
      dragging = false;
      dragStart = null;
      const element = nodeElements.get(node.id);
      if (element) element.style.cursor = 'grab';
    });

  for (const node of nodes) {
    const radius = radiusOf(node);
    const group = nodeLayer
      .append('g')
      .datum(node)
      .attr('class', 'node')
      .style('cursor', 'grab')
      .style('pointer-events', 'all') as unknown as NodeGroup;
    group.call(dragBehavior);
    nodeElements.set(node.id, group.node() as SVGGElement);

    group
      .append('circle')
      .attr('class', 'node-drag-area')
      .attr('r', radius + NODE_BORDER_WIDTH + 10)
      .attr('fill', 'transparent')
      .attr('opacity', 0)
      .style('cursor', 'grab')
      .style('pointer-events', 'all')
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        if (!dragging && !moved && !isResetViewEvent(event)) pick(activeId === node.id ? null : node.id);
        moved = false;
        dragStart = null;
      })
      .on('mouseenter', () => {
        hoveredId = node.id;
        refresh();
        onHover?.(node.id);
      })
      .on('mouseleave', () => {
        hoveredId = null;
        refresh();
        onHover?.(null);
      });

    createNodeElements(group, node, radius);
    createNodeLabel(group, node, radius, measure);
    group
      .select('.node-plus')
      .style('cursor', 'pointer')
      // Keep the press from starting a node drag.
      .on('mousedown', (event: MouseEvent) => event.stopPropagation())
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        onOpenFocus?.(node.id);
      });
  }
  refresh();

  // Box of each node and its name, measured once per node.
  const footprints = new Map<string, Footprint>();
  const footprintOf = (node: SimNode): Footprint => {
    let footprint = footprints.get(node.id);
    if (!footprint) {
      footprint = getNodeFootprint(String(node.label ?? node.id), radiusOf(node), measure, formatNodeValue(node.value));
      footprints.set(node.id, footprint);
    }
    return footprint;
  };
  const layoutRadius = getLayoutRadius(
    Math.min(width, height) * LAYOUT_RADIUS_RATIO,
    nodes.map((node) => getNodeArea(radiusOf(node) + COLLIDE_GAP, footprintOf(node))),
    LAYOUT_EDGE_GAP,
    LAYOUT_MAX_FILL,
  );
  const limitOf = (node: SimNode): number => layoutRadius - radiusOf(node) - LAYOUT_EDGE_GAP;
  const keepInside = (node: SimNode): void => {
    if (node.x == null || node.y == null || node.fx != null || node.fy != null) return;
    const limit = limitOf(node);
    const dx = node.x - centerX;
    const dy = node.y - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > limit) {
      node.x = centerX + (dx / distance) * limit;
      node.y = centerY + (dy / distance) * limit;
    }
  };

  const renderPositions = (): void => {
    for (const link of links) {
      const line = lineElements.get(link.id);
      const ends = linkEnds(link);
      if (!line || !ends) continue;
      line.setAttribute('x1', String(ends.x1));
      line.setAttribute('y1', String(ends.y1));
      line.setAttribute('x2', String(ends.x2));
      line.setAttribute('y2', String(ends.y2));
    }
    placeActive();
    for (const node of nodes) {
      nodeElements
        .get(node.id)
        ?.setAttribute('transform', `translate(${node.x ?? centerX}, ${node.y ?? centerY})`);
    }
    onMove?.();
  };

  // Nodes the dragged one pushed in the last tick glide back instead of jumping.
  const pushedByDrag = new Set<string>();
  const pullFor = (shown: SimLink[]) => {
    const degree = new Map<string, number>();
    for (const link of shown) {
      for (const end of [link.source, link.target]) {
        const id = endpoint(end as string | SimNode);
        degree.set(id, (degree.get(id) ?? 0) + 1);
      }
    }
    // Hubs are pulled harder, so the best linked nodes sit in the middle and their links fan out.
    return (node: SimNode): number => {
      const links = degree.get(node.id) ?? 0;
      return links ? CENTER_PULL * (1 + HUB_PULL * (links - 1)) : ISOLATED_NODE_PULL;
    };
  };
  const applyPull = (shown: SimLink[]): void => {
    const pull = pullFor(shown);
    simulation.force('x', forceX<SimNode>(centerX).strength(pull));
    simulation.force('y', forceY<SimNode>(centerY).strength(pull));
  };

  simulation = forceSimulation<SimNode, SimLink>(nodes)
    .force(
      'link',
      forceLink<SimNode, SimLink>(links)
        .id((node) => node.id)
        .distance((link) => getLinkLength(link, layoutRadius, MIN_LINK_SHARE, MAX_LINK_SHARE))
        .strength(0.3),
    )
    .force('charge', forceManyBody<SimNode>().strength(getCharge(layoutRadius, nodes.length)))
    .force('center', forceCenter<SimNode>(centerX, centerY).strength(0.05))
    .force(
      'collision',
      // Two passes per tick: stiffer, so nodes overlap less on the way.
      forceCollide<SimNode>()
        .radius((node) => radiusOf(node) + COLLIDE_GAP)
        .iterations(2),
    );
  applyPull(links);
  simulation
    // Names neither overlap each other nor lie on other nodes.
    .force('labels', forceBoxCollide(footprintOf))
    .force(
      'bounds',
      forceCircleBounds(centerX, centerY, limitOf, CIRCLE_BOUNDS_STRENGTH, (node) =>
        pushedByDrag.has(node.id),
      ),
    )
    // Last: a dragged node pushes what it meets out of its way.
    .force('drag', forceDragPush(footprintOf, pushedByDrag))
    .stop();

  // Lay the graph out before the first paint, so it opens settled and fitted.
  for (let i = 0; i < WARM_UP_TICKS; i += 1) {
    simulation.tick();
    nodes.forEach(keepInside);
  }
  // Fewer crossing links: nodes of about the same size trade places, then the forces relax the
  // links that changed length.
  const untangled = untangleBySwaps(
    nodes,
    links.map((link) => ({
      source: endpoint(link.source as string | SimNode),
      target: endpoint(link.target as string | SimNode),
    })),
    radiusOf,
  );
  if (untangled) {
    for (const node of nodes) {
      node.vx = 0;
      node.vy = 0;
    }
    simulation.alpha(UNTANGLE_RELAX_ALPHA);
    for (let i = 0; i < UNTANGLE_RELAX_TICKS; i += 1) {
      simulation.tick();
      nodes.forEach(keepInside);
    }
  }
  // What the forces leave overlapping at the rim is moved apart at rest.
  const settle = (): void => separateFootprints(nodes, footprintOf, keepInside);
  settle();
  renderPositions();
  const fit = getCircleFitTransform(centerX, centerY, layoutRadius, {
    x: VIEWBOX_OFFSET_X,
    y: VIEWBOX_OFFSET_Y,
    width,
    height,
  });
  const opening = zoomIdentity.translate(fit.x, fit.y).scale(fit.k);
  svgSelection.call(zoomBehavior.transform, opening);

  homeView = opening;

  /** Where each node opened, until a drag moves one; a font reheat settles it anew. */
  const snapshotHome = (): void => {
    if (layoutMoved) return;
    for (const node of nodes) home.set(node.id, { x: node.x ?? centerX, y: node.y ?? centerY });
  };
  snapshotHome();

  // Back to the opening zoom and place, eased; with `layout`, the nodes glide back to where they opened.
  // `homing`: the list closed, so the glide undoes its slide: no change shows, and nothing re-slides.
  const reset = (layout: boolean, homing = false): void => {
    cancelAnimationFrame(PAN_FRAMES.get(container) ?? 0);
    homeSliding = homing;
    homeView = opening;
    const from = zoomTransform(svgNode);
    const moving = layout && layoutMoved;
    if (moving) simulation.stop();
    const starts = nodes.map((node) => ({ node, x: node.x ?? centerX, y: node.y ?? centerY }));
    const apply = (eased: number): void => {
      const at = (a: number, b: number): number => a + (b - a) * eased;
      svgSelection.call(
        zoomBehavior.transform,
        zoomIdentity.translate(at(from.x, opening.x), at(from.y, opening.y)).scale(at(from.k, opening.k)),
      );
      if (!moving) return;
      for (const { node, x, y } of starts) {
        const to = home.get(node.id);
        if (!to) continue;
        node.x = at(x, to.x);
        node.y = at(y, to.y);
      }
      renderPositions();
    };
    const finish = (): void => {
      if (moving) {
        for (const node of nodes) {
          node.vx = 0;
          node.vy = 0;
        }
        layoutMoved = false;
      }
      homeSliding = false;
      reportChanged();
      if (!homing) onResetView?.();
    };
    const { enabled, speed } = motionSettings();
    if (!enabled) {
      apply(1);
      finish();
      return;
    }
    const duration = RESET_VIEW_MS / speed;
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, Math.max(0, now - start) / duration);
      apply(1 - (1 - t) ** 3);
      if (t < 1) PAN_FRAMES.set(container, requestAnimationFrame(step));
      else finish();
    };
    PAN_FRAMES.set(container, requestAnimationFrame(step));
  };

  // Cmd or alt and a double click, anywhere on the graph: the view alone goes back; dragged nodes stay.
  svgSelection.on('dblclick.reset', (event: MouseEvent) => {
    if (!isResetViewEvent(event)) return;
    event.preventDefault();
    reset(false);
  });

  drawGraphDecor(decor, centerX, centerY, layoutRadius, `graph-decor-fade-${uid}`);
  tagEntrance(nodes, links, nodeElements, lineElements);

  const setVisible = (ids: Set<string> | null, linkIds: Set<string> | null = null): void => {
    const shownNodes = ids ?? new Set(byId.keys());
    shownNodeIds = shownNodes;
    for (const [id, element] of nodeElements) {
      const visible = shownNodes.has(id);
      element.style.opacity = visible ? '1' : '0';
      element.style.pointerEvents = visible ? 'all' : 'none';
      const area = element.querySelector<SVGCircleElement>('.node-drag-area');
      if (area) area.style.pointerEvents = visible ? 'all' : 'none';
    }
    const shownLinks: SimLink[] = [];
    for (const link of links) {
      const show =
        shownNodes.has(endpoint(link.source as string | SimNode)) &&
        shownNodes.has(endpoint(link.target as string | SimNode)) &&
        (!linkIds || linkIds.has(link.id));
      const line = lineElements.get(link.id);
      if (line) line.style.opacity = show ? '1' : '0';
      if (show) shownLinks.push(link);
      if (show) shownLinkIds.add(link.id);
      else shownLinkIds.delete(link.id);
    }
    // The selected node's links follow what is shown.
    decorStale = true;
    // A paint change only: the layout holds. The next drag pulls on the shown links.
    (simulation.force('link') as ForceLink<SimNode, SimLink>).links(shownLinks);
    applyPull(shownLinks);
    // A hidden node does not stay selected or hovered.
    if (hoveredId && !shownNodes.has(hoveredId)) hoveredId = null;
    if (pointedId && !shownNodes.has(pointedId)) pointedId = null;
    if (activeId && !shownNodes.has(activeId)) pick(null);
    else refresh();
  };
  setVisible(visibleIds, visibleLinkIds);

  simulation
    .on('tick', renderPositions)
    .on('end', () => {
      settle();
      renderPositions();
      snapshotHome();
    })
    .restart();

  // The names' web font can arrive after this first layout: measure again and,
  // if the names changed size, draw them again and let the layout make room.
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  const onFontsLoaded = (): void => {
    const resized = nodes.some((node) => {
      const before = footprints.get(node.id);
      if (!before) return false;
      const after = getNodeFootprint(String(node.label ?? node.id), radiusOf(node), measure, formatNodeValue(node.value));
      return (
        Math.abs(after.halfWidth - before.halfWidth) > 0.5 ||
        Math.abs(after.bottom - before.bottom) > 0.5
      );
    });
    if (!resized) return;
    for (const node of nodes) {
      const element = nodeElements.get(node.id);
      if (!element) continue;
      const group = select(element) as NodeGroup;
      group.select('.node-label').remove();
      createNodeLabel(group, node, radiusOf(node), measure);
    }
    refresh();
    footprints.clear();
    simulation.force('labels', forceBoxCollide(footprintOf));
    simulation.force('drag', forceDragPush(footprintOf, pushedByDrag));
    simulation.alpha(Math.max(simulation.alpha(), 0.3)).restart();
  };
  fonts?.addEventListener?.('loadingdone', onFontsLoaded);

  GRAPHS.set(container, {
    simulation,
    svg: svgNode,
    zoomBehavior,
    nodeElements,
    refresh,
    setActive,
    setTopic: (ids) => {
      topicIds = ids;
      refresh();
    },
    reset,
    returnHome: () => {
      if (!changed) reset(false, true);
    },
    // A slide counts as part of the opening view only from it: after the viewer's own zoom, pan or
    // drag it is one more change, and the reset button stays.
    startHomeSlide: () => {
      slideFromHome = !changed;
      homeSliding = slideFromHome;
    },
    markHomeView: () => {
      homeSliding = false;
      if (slideFromHome) homeView = zoomTransform(svgNode);
      slideFromHome = false;
      reportChanged();
    },
    setSelectedLabel: (mode) => setLabelMode(mode, false),
    setPointed: (id) => {
      if (id === pointedId) return;
      pointedId = id;
      refresh();
    },
    setColors: (next, painted) => {
      colors = next;
      decorStale = true;
      for (const { id, color } of painted) {
        const node = byId.get(id);
        if (node) node.color = color;
      }
      refresh();
    },
    setVisible,
    setWheelZoom: (on) => {
      wheelZoom = on;
    },
    dispose: () => {
      fonts?.removeEventListener?.('loadingdone', onFontsLoaded);
      container.removeEventListener(MOTION_ENTRANCE_EVENT, onEntrance);
      simulation.stop();
      svgSelection.on('click', null).on('dblclick.reset', null);
    },
  });
}
