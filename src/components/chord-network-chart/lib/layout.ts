import { OTHER_LABEL, polar } from '../../chord-flow-chart/lib/index.js';
import type { ChordNetworkModel, ChordNetworkNodeDatum } from './types.js';

const TAU = Math.PI * 2;
/** Gap at the top where the two halves do not touch. */
const GAP = 0.1;
const SPAN = Math.PI - GAP;
/** Average glyph width as a share of the font size, for a label's length. */
const CHAR_WIDTH = 0.6;
/** Arc length a name needs, in lines of text. */
const NAME_SLOT = 1.6;

export interface NetworkNode {
  key: string;
  name: string;
  side: 'a' | 'b';
  category: string;
  total: number;
  /** What the bar is drawn from: the node's measure, or its total. */
  bar: number;
  connections: number;
  /** Clockwise from twelve o'clock. */
  angle: number;
  halfSlot: number;
  isOther: boolean;
}

export interface NetworkLink {
  id: string;
  a: NetworkNode;
  b: NetworkNode;
  value: number;
}

export interface NetworkLayout {
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  /** Longest a bar can grow. */
  barMax: number;
  labelRadius: number;
  /** False when the names do not fit: they show only on the node in focus. */
  showLabels: boolean;
  fontSize: number;
  maxLabelChars: number;
  nodesA: NetworkNode[];
  nodesB: NetworkNode[];
  links: NetworkLink[];
  /** The keys each node is joined to. */
  neighbours: Map<string, Set<string>>;
  barMaxA: number;
  barMaxB: number;
}

interface Folded {
  name: string;
  category: string;
  total: number;
  measure: number;
  hasMeasure: boolean;
}

/** Keeps the `max - 1` largest nodes and folds the rest into one "Other". */
function fold(nodes: ChordNetworkNodeDatum[], max: number) {
  if (nodes.length <= max) return { kept: nodes as Folded[], rename: (name: string) => name };
  const largest = [...nodes].sort((a, b) => b.total - a.total).slice(0, Math.max(1, max - 1));
  const names = new Set(largest.map((n) => n.name));
  const rest = nodes.filter((n) => !names.has(n.name));
  const measured = rest.filter((n) => n.hasMeasure);
  const other: Folded = {
    name: OTHER_LABEL,
    category: '',
    total: rest.reduce((sum, n) => sum + n.total, 0),
    measure: measured.length ? measured.reduce((sum, n) => sum + n.measure, 0) / measured.length : 0,
    hasMeasure: measured.length > 0,
  };
  return {
    kept: [...nodes.filter((n) => names.has(n.name)), other],
    rename: (name: string) => (names.has(name) ? name : OTHER_LABEL),
  };
}

/**
 * Sources fill the left half of the circle, targets the right, every node in a
 * slot of the same size. Names stand at the rim when they fit; otherwise only
 * the node in focus is named. Past the slots the circle holds, the smallest
 * nodes fold into one "Other".
 */
export function layoutChordNetwork(
  model: ChordNetworkModel,
  width: number,
  height: number,
): NetworkLayout | null {
  if (!model.links.length || width <= 0 || height <= 0) return null;

  const outer = Math.max(40, Math.min(width, height) / 2 - 4);
  const fontSize = 11;
  const slotAt = (count: number): number => (SPAN * outer * 0.62) / Math.max(1, count);
  const showLabels =
    outer >= 120 &&
    slotAt(model.sources.length) >= fontSize + 2 &&
    slotAt(model.targets.length) >= fontSize + 2;
  const labelRoom = showLabels ? Math.min(140, outer * 0.36) : 0;
  const barMax = showLabels ? outer * 0.16 : outer * 0.26;
  const radius = Math.max(20, outer - labelRoom - barMax - 6);
  const labelRadius = radius + 2 + barMax + 6;
  const maxSlots = Math.max(4, Math.floor((SPAN * radius) / NAME_SLOT));

  const a = fold(model.sources, maxSlots);
  const b = fold(model.targets, maxSlots);

  // Sources group by category, in the order the data names them; the rest by size.
  const categoryOrder = new Map<string, number>();
  a.kept.forEach((node) => {
    if (!categoryOrder.has(node.category)) categoryOrder.set(node.category, categoryOrder.size);
  });
  const orderedA = [...a.kept].sort(
    (x, y) =>
      +(x.name === OTHER_LABEL) - +(y.name === OTHER_LABEL) ||
      (categoryOrder.get(x.category) ?? 0) - (categoryOrder.get(y.category) ?? 0) ||
      y.total - x.total,
  );
  const orderedB = [...b.kept].sort((x, y) => +(x.name === OTHER_LABEL) - +(y.name === OTHER_LABEL) || y.total - x.total);

  const originalA = new Set(model.sources.map((n) => n.name));
  const originalB = new Set(model.targets.map((n) => n.name));

  const place = (nodes: Folded[], side: 'a' | 'b', hasMeasure: boolean, original: Set<string>): NetworkNode[] => {
    const slot = SPAN / nodes.length;
    return nodes.map((node, i) => ({
      key: `${side}:${node.name}`,
      name: node.name,
      side,
      category: node.category,
      total: node.total,
      bar: hasMeasure ? node.measure : node.total,
      connections: 0,
      angle: side === 'b' ? GAP / 2 + slot * (i + 0.5) : TAU - GAP / 2 - slot * (i + 0.5),
      halfSlot: slot / 2,
      isOther: node.name === OTHER_LABEL && !original.has(OTHER_LABEL),
    }));
  };
  const nodesA = place(orderedA, 'a', model.hasSourceMeasure, originalA);
  const nodesB = place(orderedB, 'b', model.hasTargetMeasure, originalB);
  const byNameA = new Map(nodesA.map((n) => [n.name, n]));
  const byNameB = new Map(nodesB.map((n) => [n.name, n]));

  const merged = new Map<string, NetworkLink>();
  for (const link of model.links) {
    const from = byNameA.get(a.rename(link.source));
    const to = byNameB.get(b.rename(link.target));
    if (!from || !to) continue;
    const id = `${from.key}|${to.key}`;
    const entry = merged.get(id) ?? { id, a: from, b: to, value: 0 };
    entry.value += link.value;
    merged.set(id, entry);
  }
  const links = [...merged.values()];

  const neighbours = new Map<string, Set<string>>();
  const join = (from: string, to: string): void => {
    const set = neighbours.get(from) ?? new Set<string>();
    set.add(to);
    neighbours.set(from, set);
  };
  for (const link of links) {
    join(link.a.key, link.b.key);
    join(link.b.key, link.a.key);
  }
  for (const node of [...nodesA, ...nodesB]) node.connections = neighbours.get(node.key)?.size ?? 0;

  return {
    width,
    height,
    cx: width / 2,
    cy: height / 2,
    radius,
    barMax,
    labelRadius,
    showLabels,
    fontSize,
    maxLabelChars: Math.max(4, Math.floor(labelRoom / (fontSize * CHAR_WIDTH)) - 1),
    nodesA,
    nodesB,
    links,
    neighbours,
    barMaxA: Math.max(0, ...nodesA.map((n) => n.bar)),
    barMaxB: Math.max(0, ...nodesB.map((n) => n.bar)),
  };
}

/** A line between two nodes, bowed towards the centre. */
export function linkPath(layout: NetworkLayout, link: NetworkLink): string {
  const { cx, cy, radius } = layout;
  const from = polar(cx, cy, radius, link.a.angle);
  const c1 = polar(cx, cy, radius * 0.45, link.a.angle);
  const c2 = polar(cx, cy, radius * 0.45, link.b.angle);
  const to = polar(cx, cy, radius, link.b.angle);
  return `M${from.x} ${from.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${to.x} ${to.y}`;
}

/** The wedge of a node's slot, for hit-testing. */
export function wedgePath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  angle: number,
  half: number,
): string {
  const points = [
    polar(cx, cy, inner, angle - half),
    polar(cx, cy, outer, angle - half),
    polar(cx, cy, outer, angle + half),
    polar(cx, cy, inner, angle + half),
  ];
  return `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;
}
