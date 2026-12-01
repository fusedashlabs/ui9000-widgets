import { select, type Selection } from 'd3-selection';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { fdColors } from '../../../utils/fusedash-visual.js';
import {
  arcPath,
  formatChordCount,
  formatChordShare,
  layoutChordFlow,
  leaderPath,
  ribbonPath,
  truncateChordLabel,
  type ChordFlowModel,
  type ChordLayout,
  type ChordNode,
  type ChordRibbon,
} from '../lib/index.js';

/** Smallest frame that still fits a disc and its labels. */
const MIN_WIDTH = 160;
const MIN_HEIGHT = 120;

type Focus = { kind: 'ribbon'; id: string } | { kind: 'node'; key: string } | null;
type State = 'idle' | 'on' | 'off';

const RIBBON_FILL: Record<State, number> = { idle: 0.3, on: 0.8, off: 0.06 };
const RIBBON_STROKE: Record<State, number> = { idle: 0.6, on: 0.9, off: 0.1 };
const NODE_OFF = 0.35;

export type ChordFlowHover =
  | {
      kind: 'ribbon';
      source: string;
      target: string;
      value: number;
      /** The flow's share of everything its source sends. */
      share: string;
      event: MouseEvent;
    }
  | {
      kind: 'node';
      name: string;
      side: 'source' | 'target';
      value: number;
      share: string;
      event: MouseEvent;
    };

export interface RenderChordFlowOptions {
  model: ChordFlowModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  themeMode?: 'light' | 'dark';
  /** Colour of a target — its arc and the ribbons that end there. */
  colorFor: (target: string) => string;
  sourceLabel?: string;
  targetLabel?: string;
  onHover?: (payload: ChordFlowHover) => void;
  onLeave?: () => void;
}

/**
 * Chord flow: the sources fill the left half of a disc, the targets the right,
 * and a ribbon joins each pair, as wide as the flow. Hover lights a ribbon or a
 * node and what it touches; click holds the highlight, click again releases it.
 */
export function renderChordFlowChart(container: HTMLElement, options: RenderChordFlowOptions): void {
  const { model, width, height, theme, themeMode = 'light', colorFor, onHover, onLeave } = options;

  container.replaceChildren();
  if (!model.links.length || width < MIN_WIDTH || height < MIN_HEIGHT) return;

  const valueChars = String(formatChordCount(model.links.reduce((sum, l) => sum + l.value, 0))).length;
  const layout = layoutChordFlow(model, width, height, valueChars);
  if (!layout) return;

  const ink = fdColors(themeMode);
  const nodes = [...layout.sources, ...layout.targets];
  const nodeColor = (node: ChordNode, on: boolean): string => {
    if (node.side === 'target' && !node.isOther) return colorFor(node.name);
    return on ? ink.sankeyNodeRuleActive : ink.gridStroke;
  };
  const ribbonColor = (ribbon: ChordRibbon): string => colorFor(ribbon.target.name);

  let hover: Focus = null;
  let held: Focus = null;

  const svg = select(container)
    .append('svg')
    .attr('width', layout.width)
    .attr('height', layout.height)
    .attr('viewBox', `0 0 ${layout.width} ${layout.height}`)
    .attr('role', 'img')
    .attr('aria-label', 'Chord flow chart')
    .style('display', 'block')
    .style('font-family', theme.fontFamily)
    .on('click', () => {
      held = null;
      apply();
    });

  if (layout.headerHeight > 0) {
    const headers = svg.append('g').attr('class', 'headers').attr('font-size', 11).attr('fill', ink.axisLabelFill);
    const sourceRoom = Math.floor(layout.leftTextX / (11 * 0.58));
    const targetRoom = Math.floor((layout.width - layout.rightTextX) / (11 * 0.58));
    headers
      .append('text')
      .attr('x', layout.leftTextX)
      .attr('y', 11)
      .attr('text-anchor', 'end')
      .text(truncateChordLabel(options.sourceLabel ?? model.sourceLabel, sourceRoom));
    motion(headers, 'axis');
    headers
      .append('text')
      .attr('x', layout.rightTextX)
      .attr('y', 11)
      .text(truncateChordLabel(options.targetLabel ?? model.targetLabel, targetRoom));
  }

  const ribbonEls = svg
    .append('g')
    .attr('class', 'ribbons')
    .selectAll<SVGPathElement, ChordRibbon>('path')
    .data(layout.ribbons)
    .join('path')
    .attr('d', (d) => ribbonPath(layout.cx, layout.cy, layout.radius - 1, d))
    .attr('fill', ribbonColor)
    .attr('stroke', ribbonColor)
    .attr('stroke-width', 0.75)
    .style('cursor', 'pointer')
    // CSS transition only — no d3-transition on the hover hot path.
    .style('transition', 'fill-opacity 0.15s ease, stroke-opacity 0.15s ease');
  // Entrance: the arcs wave in around the ring from twelve o'clock, the ribbons then wipe across from their
  // source (left) to their target, top source first, and the names rise in once the flow is in.
  const ribbonOrder = new Map(
    [...layout.ribbons]
      .sort((a, b) => b.source.start - a.source.start || b.s0 - a.s0)
      .map((ribbon, rank) => [ribbon.id, rank]),
  );
  motion(ribbonEls, 'link', { o: 'left', i: (d) => ribbonOrder.get(d.id) ?? 0, d: 260, key: (d) => d.id });

  const nodeEls = svg
    .append('g')
    .attr('class', 'nodes')
    .selectAll<SVGGElement, ChordNode>('g')
    .data(nodes)
    .join('g')
    .attr('class', (d) => `node node--${d.side}`)
    .style('cursor', 'pointer')
    .style('transition', 'opacity 0.15s ease');

  const arcEls = nodeEls
    .append('path')
    .attr('class', 'arc')
    .attr('d', (d) => arcPath(layout.cx, layout.cy, layout.radius, layout.radius + layout.band, d.start, d.end));
  motion(arcEls, 'cell', { i: (d) => Math.round(d.start * 1000), key: (d) => d.key });
  // A wider, invisible band so a thin arc is still easy to hit.
  nodeEls
    .append('path')
    .attr('class', 'hit')
    .attr('d', (d) =>
      arcPath(layout.cx, layout.cy, layout.radius - 2, layout.radius + layout.band + 8, d.start, d.end),
    )
    .attr('fill', 'transparent');

  const labelEls = nodeEls.each(function (d) {
    drawLabel(select(this), d, layout, theme, ink);
  });
  // leaders and names: top to bottom on each side
  nodeEls.each(function (d) {
    motion(select(this).selectAll<SVGElement, unknown>('.leader, text'), 'label', { i: Math.round(d.labelY) });
  });


  const stateOfRibbon = (ribbon: ChordRibbon): State => {
    const focus = hover ?? held;
    if (!focus) return 'idle';
    if (focus.kind === 'ribbon') return focus.id === ribbon.id ? 'on' : 'off';
    return ribbon.source.key === focus.key || ribbon.target.key === focus.key ? 'on' : 'off';
  };
  const stateOfNode = (node: ChordNode): State => {
    if (!(hover ?? held)) return 'idle';
    return layout.ribbons.some(
      (ribbon) => stateOfRibbon(ribbon) === 'on' && (ribbon.source === node || ribbon.target === node),
    )
      ? 'on'
      : 'off';
  };

  function apply(): void {
    ribbonEls
      .attr('fill-opacity', (d) => RIBBON_FILL[stateOfRibbon(d)])
      .attr('stroke-opacity', (d) => RIBBON_STROKE[stateOfRibbon(d)]);
    labelEls.each(function (d) {
      const state = stateOfNode(d);
      const el = select(this);
      el.attr('opacity', state === 'off' ? NODE_OFF : 1);
      el.select('.arc').attr('fill', nodeColor(d, state === 'on'));
      el.select('.leader').attr('stroke', state === 'on' ? ink.axisLabelFill : ink.gridStroke);
      el.select('.name').attr('font-weight', state === 'on' ? 600 : 400);
    });
  }

  const same = (a: Focus, b: Focus): boolean =>
    !!a && !!b && a.kind === b.kind && (a.kind === 'ribbon' ? a.id === (b as typeof a).id : a.key === (b as typeof a).key);
  const toggle = (event: MouseEvent, focus: Focus): void => {
    event.stopPropagation();
    held = same(held, focus) ? null : focus;
    apply();
  };

  ribbonEls
    .on('mouseenter', (event: MouseEvent, d) => {
      hover = { kind: 'ribbon', id: d.id };
      apply();
      onHover?.({
        kind: 'ribbon',
        source: d.source.name,
        target: d.target.name,
        value: d.value,
        share: formatChordShare(d.value, d.source.value),
        event,
      });
    })
    .on('mousemove', (event: MouseEvent, d) => {
      onHover?.({
        kind: 'ribbon',
        source: d.source.name,
        target: d.target.name,
        value: d.value,
        share: formatChordShare(d.value, d.source.value),
        event,
      });
    })
    .on('mouseleave', () => {
      hover = null;
      apply();
      onLeave?.();
    })
    .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'ribbon', id: d.id }));

  // With full names on the labels the tooltip only repeats them.
  const nodeHover = (event: MouseEvent, d: ChordNode): void => {
    if (layout.tier === 'full') return;
    onHover?.({
      kind: 'node',
      name: d.name,
      side: d.side,
      value: d.value,
      share: formatChordShare(d.value, layout.total),
      event,
    });
  };
  nodeEls
    .on('mouseenter', (event: MouseEvent, d) => {
      hover = { kind: 'node', key: d.key };
      apply();
      nodeHover(event, d);
    })
    .on('mousemove', (event: MouseEvent, d) => nodeHover(event, d))
    .on('mouseleave', () => {
      hover = null;
      apply();
      onLeave?.();
    })
    .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'node', key: d.key }));

  apply();
}

function drawLabel(
  node: Selection<SVGGElement, ChordNode, null, undefined>,
  d: ChordNode,
  layout: ChordLayout,
  theme: WidgetTheme,
  ink: ReturnType<typeof fdColors>,
): void {
  const left = d.side === 'source';
  const room = left ? layout.maxLeftChars : layout.maxRightChars;
  const names = layout.tier !== 'numbers';
  const count = formatChordCount(d.value);

  node.append('title').text(d.name);
  node
    .append('path')
    .attr('class', 'leader')
    .attr('d', leaderPath(layout, d))
    .attr('fill', 'none')
    .attr('stroke', ink.gridStroke);

  const text = (x: number, anchor: 'start' | 'end', fill: string, size = layout.fontSize) =>
    node
      .append('text')
      .attr('x', x)
      .attr('y', d.labelY)
      .attr('dy', '0.35em')
      .attr('font-size', size)
      .attr('text-anchor', anchor)
      .attr('fill', fill);

  if (left) {
    const label = text(layout.leftTextX, 'end', theme.text);
    if (names) label.append('tspan').attr('class', 'name').text(truncateChordLabel(d.name, room));
    label
      .append('tspan')
      .attr('dx', names ? 8 : 0)
      .attr('font-weight', 600)
      .text(count);
    return;
  }

  if (names) {
    text(layout.rightTextX, 'start', theme.text)
      .append('tspan')
      .attr('class', 'name')
      .text(truncateChordLabel(d.name, room));
  }
  const valueX = !names
    ? layout.rightTextX
    : layout.rightEdge - (layout.showPercent ? 4 * layout.fontSize * 0.58 + 12 : 0);
  text(valueX, names ? 'end' : 'start', theme.text).attr('font-weight', 600).text(count);
  if (layout.showPercent) {
    text(layout.rightEdge, 'end', theme.textMuted, layout.fontSize - 1).text(
      formatChordShare(d.value, layout.total),
    );
  }
}
