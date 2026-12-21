import type { ArcDiagramModel, ArcLink } from './types.js';

export type ArcDiagramView = 'horizontal' | 'vertical';

/** Height of the group names under the bars (horizontal). */
const GROUP_LABEL_HEIGHT = 18;

export interface ArcLayout {
  view: ArcDiagramView;
  width: number;
  height: number;
  /** Where each node sits along the line: x when horizontal, y when vertical. */
  positions: number[];
  /** The line itself: its y when horizontal, its x when vertical. */
  axis: number;
  /** Room per node along the line. */
  step: number;
  /** Longest bar. */
  barMax: number;
  /** Width of the names column left of the bars (vertical). */
  labelWidth: number;
  /** Vertical: rows are tall enough to name every node. */
  showNames: boolean;
}

export interface GroupSpan {
  group: string;
  /** First and last node index of the group on the line. */
  from: number;
  to: number;
}

/**
 * Horizontal: the line near the bottom with the arcs above it, the bars and the group names below. Vertical: the
 * line near the left with the arcs to its right, the bars and the names to its left. Both keep the biggest arc
 * (first node to last) inside the frame and centre the whole picture in a wide card.
 */
export function layoutArcDiagram(
  model: ArcDiagramModel,
  width: number,
  height: number,
  view: ArcDiagramView,
): ArcLayout | null {
  const n = model.nodes.length;
  if (!n || width <= 0 || height <= 0) return null;

  if (view === 'horizontal') {
    const barMax = Math.max(14, Math.min(40, height * 0.1));
    const strip = barMax + GROUP_LABEL_HEIGHT + 6;
    const length = Math.max(40, Math.min(width - 16, 2 * (height - strip - 8)));
    const x0 = (width - length) / 2;
    const step = length / n;
    return {
      view,
      width,
      height,
      positions: model.nodes.map((_, i) => x0 + (i + 0.5) * step),
      axis: height - strip,
      step,
      barMax,
      labelWidth: 0,
      showNames: false,
    };
  }

  const labelWidth = width >= 520 ? 110 : 70;
  const barMax = Math.max(12, Math.min(36, width * 0.06));
  const inner = labelWidth + barMax + 6;
  const length = Math.max(40, Math.min(height - 12, 2 * (width - inner - 8)));
  const axis = inner + Math.max(0, (width - (inner + length / 2)) / 2 - 20);
  const y0 = (height - length) / 2;
  const step = length / n;
  return {
    view,
    width,
    height,
    positions: model.nodes.map((_, i) => y0 + (i + 0.5) * step),
    axis,
    step,
    barMax,
    labelWidth,
    showNames: step >= 11,
  };
}

/** Each group's run of nodes on the line. */
export function groupSpans(model: ArcDiagramModel): GroupSpan[] {
  const spans = new Map<string, GroupSpan>();
  for (const node of model.nodes) {
    if (!node.group) continue;
    const span = spans.get(node.group);
    if (span) span.to = node.index;
    else spans.set(node.group, { group: node.group, from: node.index, to: node.index });
  }
  return model.groups.map((g) => spans.get(g)!).filter(Boolean);
}

/** SVG path of a link: a half circle above the line (horizontal) or to its right (vertical). */
export function arcPath(layout: ArcLayout, link: ArcLink): string {
  const a = layout.positions[link.source]!;
  const b = layout.positions[link.target]!;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const r = (hi - lo) / 2;
  return layout.view === 'horizontal'
    ? `M${lo},${layout.axis}A${r},${r} 0 0 1 ${hi},${layout.axis}`
    : `M${layout.axis},${lo}A${r},${r} 0 0 1 ${layout.axis},${hi}`;
}

/**
 * The link whose half circle passes closest to the point, within `tolerance` px, or -1. Only the drawn half
 * counts (above the line, or right of it), and links that skip fewer than `minSpan` nodes are not drawn.
 */
export function linkAt(
  layout: ArcLayout,
  links: ArcLink[],
  x: number,
  y: number,
  minSpan = 0,
  tolerance = 5,
): number {
  const horizontal = layout.view === 'horizontal';
  const along = horizontal ? x : y;
  const across = horizontal ? layout.axis - y : x - layout.axis;
  if (across < 0) return -1;
  let best = -1;
  let bestDistance = tolerance;
  for (let i = 0; i < links.length; i += 1) {
    const l = links[i]!;
    if (l.span < minSpan) continue;
    const a = layout.positions[l.source]!;
    const b = layout.positions[l.target]!;
    const d = Math.abs(Math.hypot(along - (a + b) / 2, across) - Math.abs(b - a) / 2);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
}
