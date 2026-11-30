import type { ChordFlowModel } from './types.js';

/** Name of the node that folds the smallest ones when there is no room for all. */
export const OTHER_LABEL = 'Other';

const TAU = Math.PI * 2;
/** Average glyph width as a share of the font size. */
const CHAR_WIDTH = 0.58;

export type ChordTier = 'full' | 'short' | 'numbers';

export interface ChordNode {
  key: string;
  name: string;
  side: 'source' | 'target';
  value: number;
  /** Arc span, radians clockwise from twelve o'clock. */
  start: number;
  end: number;
  /** True for the node that folded the smallest ones. */
  isOther: boolean;
  /** Where the label sits, once spread so labels do not overlap. */
  labelY: number;
}

export interface ChordRibbon {
  id: string;
  source: ChordNode;
  target: ChordNode;
  value: number;
  s0: number;
  s1: number;
  t0: number;
  t1: number;
}

export interface ChordLayout {
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  /** Thickness of the arc band round the disc. */
  band: number;
  tier: ChordTier;
  fontSize: number;
  lineHeight: number;
  headerHeight: number;
  leftTextX: number;
  rightTextX: number;
  rightEdge: number;
  showPercent: boolean;
  maxLeftChars: number;
  maxRightChars: number;
  total: number;
  sources: ChordNode[];
  targets: ChordNode[];
  ribbons: ChordRibbon[];
}

export function polar(cx: number, cy: number, radius: number, angle: number): { x: number; y: number } {
  return { x: cx + radius * Math.sin(angle), y: cy - radius * Math.cos(angle) };
}

/** Keeps the `max - 1` largest and folds the rest into one "Other". */
function fold(totals: Map<string, number>, order: string[], max: number) {
  if (order.length <= max) return { names: order, rename: (name: string) => name };
  const largest = new Set(
    [...order]
      .sort((a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0))
      .slice(0, Math.max(1, max - 1)),
  );
  return {
    names: [...order.filter((name) => largest.has(name)), OTHER_LABEL],
    rename: (name: string) => (largest.has(name) ? name : OTHER_LABEL),
  };
}

/**
 * Pushes labels apart so each keeps `gap` between it and the next, inside
 * [min, max], moving as little as it can.
 */
export function spreadLabels(ys: number[], gap: number, min: number, max: number): number[] {
  const out = ys.map((y) => Math.min(max, Math.max(min, y)));
  for (let i = 1; i < out.length; i += 1) out[i] = Math.max(out[i]!, out[i - 1]! + gap);
  if (out.length) out[out.length - 1] = Math.min(out[out.length - 1]!, max);
  for (let i = out.length - 2; i >= 0; i -= 1) out[i] = Math.min(out[i]!, out[i + 1]! - gap);
  if (out.length) out[0] = Math.max(out[0]!, min);
  for (let i = 1; i < out.length; i += 1) out[i] = Math.max(out[i]!, out[i - 1]! + gap);
  return out;
}

/**
 * Sources fill the left half of the disc, targets the right, each arc as long
 * as its share of the total. Labels stand outside, left and right, joined to
 * their arc by a leader. Short on room, the labels lose their words first
 * (`full` → `short` → `numbers`) so the disc keeps its size.
 */
export function layoutChordFlow(
  model: ChordFlowModel,
  width: number,
  height: number,
  valueChars: number,
): ChordLayout | null {
  if (!model.links.length || width <= 0 || height <= 0) return null;

  const compact = Math.min(width, height) < 300;
  const fontSize = compact ? 11 : 12;
  const lineHeight = fontSize + (compact ? 4 : 6);
  const charW = fontSize * CHAR_WIDTH;
  const valueW = valueChars * charW + 8;
  const percentW = 4 * charW + 12;
  const band = compact ? 6 : 10;
  const leader = compact ? 14 : 26;

  const sourceTotals = new Map<string, number>();
  const targetTotals = new Map<string, number>();
  for (const link of model.links) {
    sourceTotals.set(link.source, (sourceTotals.get(link.source) ?? 0) + link.value);
    targetTotals.set(link.target, (targetTotals.get(link.target) ?? 0) + link.value);
  }

  const header = height >= 200 ? lineHeight + 4 : 0;
  const rows = Math.max(2, Math.floor((height - header) / lineHeight));
  const sourceFold = fold(sourceTotals, model.sources, rows);
  const targetFold = fold(targetTotals, model.targets, rows);

  const merged = new Map<string, { source: string; target: string; value: number }>();
  for (const link of model.links) {
    const source = sourceFold.rename(link.source);
    const target = targetFold.rename(link.target);
    const key = `${source}\0${target}`;
    const pair = merged.get(key) ?? { source, target, value: 0 };
    pair.value += link.value;
    merged.set(key, pair);
  }
  const links = [...merged.values()];
  const total = links.reduce((sum, link) => sum + link.value, 0);

  const longest = (names: string[]) => Math.max(4, ...names.map((name) => name.length));
  const minRadius = Math.max(52, Math.min(width, height) * 0.28);

  let fit: { tier: ChordTier; leftW: number; rightW: number; radius: number; header: number } | null = null;
  for (const tier of ['full', 'short', 'numbers'] as const) {
    const head = tier === 'numbers' ? 0 : header;
    const cap = tier === 'full' ? 40 : tier === 'short' ? (compact ? 9 : 12) : 0;
    const full = tier === 'full';
    const room = width * 0.3;
    const leftW = Math.min(room, Math.min(longest(sourceFold.names), cap) * charW + valueW);
    const rightW = Math.min(
      room,
      Math.min(longest(targetFold.names), cap) * charW + valueW + (full ? percentW : 0),
    );
    const radius = Math.min(
      (height - head) / 2 - band - 4,
      (width - leftW - rightW) / 2 - leader - band,
    );
    fit = { tier, leftW, rightW, radius, header: head };
    if (radius >= minRadius) break;
  }
  if (!fit) return null;

  const radius = Math.max(16, fit.radius);
  const { tier, leftW, rightW } = fit;
  const showPercent = tier === 'full';
  const span = leftW + rightW + 2 * (leader + band + radius);
  const left = Math.max(0, (width - span) / 2);
  const cx = left + leftW + leader + band + radius;
  const cy = fit.header + (height - fit.header) / 2;
  const leftTextX = left + leftW;
  const rightTextX = cx + radius + band + leader;
  const rightEdge = Math.min(width, rightTextX + rightW);

  // The disc is open at the top: a gap in which the two halves do not touch.
  const gap = compact ? 0.12 : 0.09;
  const half = Math.PI - gap;

  const place = (names: string[], side: 'source' | 'target', totals: Map<string, number>): ChordNode[] => {
    const sums = names.map((name) =>
      links
        .filter((link) => (side === 'source' ? link.source : link.target) === name)
        .reduce((sum, link) => sum + link.value, 0),
    );
    const pad = names.length > 1 ? Math.min(0.025, (half * 0.25) / (names.length - 1)) : 0;
    const perUnit = (half - pad * (names.length - 1)) / total;
    // Targets run clockwise down the right, sources counter-clockwise down the left.
    let cursor = side === 'target' ? gap / 2 : TAU - gap / 2;
    return names.map((name, i) => {
      const arc = sums[i]! * perUnit;
      const start = side === 'target' ? cursor : cursor - arc;
      const end = side === 'target' ? cursor + arc : cursor;
      cursor = side === 'target' ? end + pad : start - pad;
      return {
        key: `${side}:${name}`,
        name,
        side,
        value: sums[i] || (totals.get(name) ?? 0),
        start,
        end,
        isOther: name === OTHER_LABEL && !totals.has(OTHER_LABEL),
        labelY: 0,
      };
    });
  };

  const sources = place(sourceFold.names, 'source', sourceTotals);
  const targets = place(targetFold.names, 'target', targetTotals);
  const sourceAt = new Map(sources.map((node, i) => [node.name, i]));
  const targetAt = new Map(targets.map((node, i) => [node.name, i]));

  const ribbons: ChordRibbon[] = links.map((link) => ({
    id: `${link.source}\0${link.target}`,
    source: sources[sourceAt.get(link.source) ?? 0]!,
    target: targets[targetAt.get(link.target) ?? 0]!,
    value: link.value,
    s0: 0,
    s1: 0,
    t0: 0,
    t1: 0,
  }));

  // Each ribbon takes its slice of the arc, in the order of the other end.
  for (const node of sources) {
    const perUnit = (node.end - node.start) / node.value;
    let cursor = node.end;
    ribbons
      .filter((ribbon) => ribbon.source === node)
      .sort((a, b) => (targetAt.get(a.target.name) ?? 0) - (targetAt.get(b.target.name) ?? 0))
      .forEach((ribbon) => {
        ribbon.s1 = cursor;
        ribbon.s0 = cursor - ribbon.value * perUnit;
        cursor = ribbon.s0;
      });
  }
  for (const node of targets) {
    const perUnit = (node.end - node.start) / node.value;
    let cursor = node.start;
    ribbons
      .filter((ribbon) => ribbon.target === node)
      .sort((a, b) => (sourceAt.get(a.source.name) ?? 0) - (sourceAt.get(b.source.name) ?? 0))
      .forEach((ribbon) => {
        ribbon.t0 = cursor;
        ribbon.t1 = cursor + ribbon.value * perUnit;
        cursor = ribbon.t1;
      });
  }

  const minY = fit.header + lineHeight / 2;
  const maxY = height - lineHeight / 2;
  const spread = (nodes: ChordNode[]): void => {
    const wanted = nodes.map((node) => polar(cx, cy, radius + band, (node.start + node.end) / 2).y);
    spreadLabels(wanted, lineHeight, minY, maxY).forEach((y, i) => {
      nodes[i]!.labelY = y;
    });
  };
  spread(sources);
  spread(targets);

  const chars = (room: number, reserved: number) => Math.max(3, Math.floor((room - reserved) / charW));

  return {
    width,
    height,
    cx,
    cy,
    radius,
    band,
    tier,
    fontSize,
    lineHeight,
    headerHeight: fit.header,
    leftTextX,
    rightTextX,
    rightEdge,
    showPercent,
    maxLeftChars: chars(leftW, valueW),
    maxRightChars: chars(rightW, valueW + (showPercent ? percentW : 0)),
    total,
    sources,
    targets,
    ribbons,
  };
}

/** Outline of an arc band between two radii. */
export function arcPath(cx: number, cy: number, inner: number, outer: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  const a = polar(cx, cy, outer, start);
  const b = polar(cx, cy, outer, end);
  const c = polar(cx, cy, inner, end);
  const d = polar(cx, cy, inner, start);
  return `M${a.x} ${a.y}A${outer} ${outer} 0 ${large} 1 ${b.x} ${b.y}L${c.x} ${c.y}A${inner} ${inner} 0 ${large} 0 ${d.x} ${d.y}Z`;
}

/** A ribbon: along the disc, through the centre to the other end, and back. */
export function ribbonPath(cx: number, cy: number, radius: number, ribbon: ChordRibbon): string {
  const s0 = polar(cx, cy, radius, ribbon.s0);
  const s1 = polar(cx, cy, radius, ribbon.s1);
  const t0 = polar(cx, cy, radius, ribbon.t0);
  const t1 = polar(cx, cy, radius, ribbon.t1);
  return [
    `M${s0.x} ${s0.y}`,
    `A${radius} ${radius} 0 0 1 ${s1.x} ${s1.y}`,
    `Q${cx} ${cy} ${t0.x} ${t0.y}`,
    `A${radius} ${radius} 0 0 1 ${t1.x} ${t1.y}`,
    `Q${cx} ${cy} ${s0.x} ${s0.y}`,
    'Z',
  ].join('');
}

/** Leader from an arc's middle out to its label. */
export function leaderPath(layout: ChordLayout, node: ChordNode): string {
  const { cx, cy, radius, band } = layout;
  const mid = (node.start + node.end) / 2;
  const from = polar(cx, cy, radius + band + 3, mid);
  const left = node.side === 'source';
  const reach = Math.min(24, 6 + Math.abs(node.labelY - from.y) * 0.5);
  const elbow = left
    ? Math.max(from.x - reach, layout.leftTextX + 8)
    : Math.min(from.x + reach, layout.rightTextX - 8);
  const end = left ? layout.leftTextX + 4 : layout.rightTextX - 4;
  return `M${from.x} ${from.y}L${elbow} ${node.labelY}L${end} ${node.labelY}`;
}
