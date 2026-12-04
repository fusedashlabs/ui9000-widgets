import { select, type Selection } from 'd3-selection';
import { curveMonotoneX, line } from 'd3-shape';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { truncateString } from '../../../utils/truncate.js';
import {
  TOP,
  balanceTrend,
  binOf,
  countTicks,
  declineRuns,
  formatNet,
  layoutDotStrip,
  netOf,
  topAxisMarks,
  type DotStripCell,
  type DotStripInk,
  type DotStripModel,
  type DotStripPeriod,
} from '../lib/index.js';

/** Smallest frame that still fits a column of squares. */
const MIN_WIDTH = 120;
const MIN_HEIGHT = 80;
/** The colour key shows from this width. */
const KEY_MIN_WIDTH = 420;

export interface DotStripHover {
  cell: DotStripCell;
  period: DotStripPeriod;
  event: MouseEvent;
}

export interface RenderDotStripOptions {
  model: DotStripModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  /** Eight shades by `binOf` step (`dotStripShades`). */
  shades: string[];
  ink: DotStripInk;
  /** The colour key at the top right. */
  showKey?: boolean;
  /**
   * Where to write the summary line (the period, rising, falling, net). The element passes a place in its header,
   * under the title; without one it opens the row above the plot, where the pinned chip otherwise goes.
   */
  summaryHost?: HTMLElement;
  /** The category pinned when drawing starts, kept by the element across redraws. */
  pinned?: string | null;
  /**
   * After a click pins or releases a category. `relayout` is true when the chip wrapping onto a line of its own (or
   * leaving it) changed the height above the plot: draw again, passing the pin back, so the plot fits.
   */
  onPin?: (category: string | null, relayout: boolean) => void;
  onHover?: (payload: DotStripHover) => void;
  onLeave?: () => void;
}

type Div = Selection<HTMLDivElement, unknown, null, undefined>;

/**
 * Dot strip ("winners and losers"): one column per period, one rounded square per category. Categories that rose
 * stack up from the zero line, the ones that fell stack down, unchanged ones sit in a row at the bottom. The shade
 * is the size of the change; stretches where more fell than rose are shaded and labelled; a line follows rising
 * minus falling.
 *
 * Hover a square: the same category is marked in every column. Hover a column: the summary above reads that
 * period. Click a square to pin its category; click it again, the chip's ×, or empty space to release.
 */
export function renderDotStripChart(container: HTMLElement, options: RenderDotStripOptions): void {
  const { model, width, height, theme, shades, ink, onHover, onLeave } = options;
  container.replaceChildren();
  if (!model.periods.length || width < MIN_WIDTH || height < MIN_HEIGHT) return;

  const muted = theme.textMuted;
  const rule = theme.grid;
  const halo = theme.surface ?? '#ffffff';

  const root = select(container)
    .append('div')
    .attr('class', 'dot-strip')
    .style('color', theme.text)
    .style('font-family', theme.fontFamily);

  let hoveredCat: string | null = null;
  let pinnedCat: string | null = options.pinned && model.categories.includes(options.pinned) ? options.pinned : null;
  let chipFor: string | null = null;
  /** Set once the plot has its height, after which a pin that moves the chip asks for a relayout. */
  let sized = false;
  let hoveredCol: number | null = null;
  let paintedMark: string | null = null;

  // Which periods fit depends on the width alone, so the summary can be written before the plot is sized.
  const shown = layoutDotStrip(model, width, 0);
  const top = root.append('div').attr('class', 'ds-top');
  const lead = top.append('div').attr('class', 'ds-lead');
  const summary: Div = options.summaryHost
    ? (select(options.summaryHost) as unknown as Div)
    : lead.append('div').attr('class', 'ds-summary');
  summary.selectAll('*').remove();
  summary.style('color', theme.text).style('font-family', theme.fontFamily);
  const showSummary = drawSummary(summary, shown.periods, shades, ink);
  if (shown.dropped > 0) {
    summary.append('span').attr('class', 'ds-stat').style('color', muted).text(`last ${shown.periods.length} periods`);
  }
  showSummary(shown.periods.length - 1);

  // The chip keeps its line while nothing is pinned (hidden, holding its height), so pinning moves nothing.
  const chip = lead.append('span').attr('class', 'ds-chip').style('background', ink.band);
  paintChip(true);
  if (options.showKey !== false && width >= KEY_MIN_WIDTH) drawKey(top, model.scale, shades, muted);

  const body = root.append('div').attr('class', 'ds-body');
  const topHeight = (top.node() as HTMLDivElement).getBoundingClientRect().height;
  const plotHeight = Math.max(0, Math.floor(height - topHeight - 14));
  sized = true;

  const layout = layoutDotStrip(model, width, plotHeight);
  const { periods, left, plotW, colW, cell, gap, dot, maxUp, maxDown, maxFlat, y0, flatBase, bottom } = layout;
  const colX = (i: number): number => left + i * colW;
  const dotX = (i: number): number => colX(i) + (colW - dot) / 2;

  const svg = body
    .append('svg')
    .attr('width', width)
    .attr('height', plotHeight)
    .attr('role', 'img')
    .attr('aria-label', `${model.labels.category} rising and falling per period, ${periods.length} periods`)
    .on('click', () => {
      pinnedCat = null;
      apply();
    })
    .on('mouseleave', () => {
      hoveredCol = null;
      apply();
    });

  // Stretches where more fell than rose.
  const bands = svg.append('g').attr('class', 'ds-runs').attr('pointer-events', 'none');
  for (const run of declineRuns(periods)) {
    const x = colX(run.from);
    const w = colX(run.to + 1) - x;
    bands.append('rect').attr('x', x).attr('y', TOP).attr('width', w).attr('height', Math.max(0, bottom - TOP)).attr('fill', ink.band);
    if (w >= 80) {
      bands
        .append('text')
        .attr('x', x + w / 2)
        .attr('y', TOP + 16)
        .attr('text-anchor', 'middle')
        .attr('font-size', 10)
        .attr('letter-spacing', 1)
        .attr('fill', muted)
        .text('NET DECLINE');
    }
  }
  motion(bands, 'fade');

  // The column under the pointer, and a target per column to find it.
  const hoverBand = svg
    .append('rect')
    .attr('class', 'ds-hover')
    .attr('y', TOP)
    .attr('width', colW)
    .attr('height', Math.max(0, bottom - TOP))
    .attr('fill', ink.hover)
    .attr('pointer-events', 'none')
    .attr('display', 'none');
  const targets = svg.append('g').attr('class', 'ds-columns');
  periods.forEach((_, i) => {
    targets
      .append('rect')
      .attr('x', colX(i))
      .attr('y', TOP)
      .attr('width', colW)
      .attr('height', Math.max(0, bottom - TOP))
      .attr('fill', 'transparent')
      .on('mouseenter', () => {
        hoveredCol = i;
        apply();
      });
  });

  const zero = svg.append('line').attr('x1', left).attr('x2', left + plotW).attr('y1', y0).attr('y2', y0).attr('stroke', rule);
  motion(zero, 'baseline');

  // Period labels along the top.
  const topAxis = svg.append('g').attr('class', 'ds-top-axis');
  for (const { i, text } of topAxisMarks(periods, colX, width)) {
    topAxis.append('line').attr('x1', colX(i)).attr('x2', colX(i)).attr('y1', TOP - 6).attr('y2', TOP).attr('stroke', rule);
    topAxis.append('text').attr('x', colX(i) + 3).attr('y', TOP - 9).attr('font-size', 11).attr('fill', muted).text(text);
  }
  motion(topAxis.selectAll<SVGTextElement, unknown>('text'), 'axis');

  // Counts on the left.
  const leftAxis = svg.append('g').attr('class', 'ds-left-axis');
  const tx = left - 6;
  for (const k of countTicks(cell, maxUp, maxDown)) {
    const y = y0 - k * cell;
    leftAxis.append('line').attr('x1', tx).attr('x2', tx + 3).attr('y1', y).attr('y2', y).attr('stroke', rule);
    leftAxis
      .append('text')
      .attr('x', tx - 2)
      .attr('y', y)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('font-size', 10)
      .attr('fill', muted)
      .text(k < 0 ? `−${-k}` : String(k));
  }
  if (left >= 40) {
    const side = (y: number, text: string) =>
      leftAxis
        .append('text')
        .attr('transform', `translate(9 ${y}) rotate(-90)`)
        .attr('text-anchor', 'middle')
        .attr('font-size', 9)
        .attr('letter-spacing', 0.8)
        .attr('fill', muted)
        .text(text);
    side((TOP + y0) / 2, maxUp * cell > 60 ? 'RISING ›' : '↑');
    if (maxDown > 0) side(y0 + (maxDown * cell) / 2, maxDown * cell > 60 ? '‹ FALLING' : '↓');
  }
  if (maxFlat > 0) {
    leftAxis
      .append('text')
      .attr('x', tx - 2)
      .attr('y', flatBase - cell / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('font-size', 10)
      .attr('fill', muted)
      .text('Unch.');
  }
  motion(leftAxis.selectAll<SVGTextElement, unknown>('text'), 'axis');

  // The squares. A column comes in together, the columns wave in left to right.
  const cells = svg.append('g').attr('class', 'ds-cells');
  const byCategory = new Map<string, Array<{ el: SVGRectElement; fill: string; opacity: number }>>();
  const paintCell = (c: DotStripCell, period: DotStripPeriod, i: number, y: number): void => {
    const fill = c.value === 0 ? ink.flat : shades[binOf(c.value, model.scale)]!;
    const opacity = c.value === 0 ? 0.8 : 1;
    const rect = cells
      .append('rect')
      .attr('x', dotX(i))
      .attr('y', y)
      .attr('width', dot)
      .attr('height', dot)
      .attr('rx', dot * 0.3)
      .attr('fill', fill)
      .attr('fill-opacity', opacity)
      .style('cursor', 'pointer')
      .on('mouseenter', (event: MouseEvent) => {
        hoveredCat = c.category;
        hoveredCol = i;
        apply();
        onHover?.({ cell: c, period, event });
      })
      .on('mousemove', (event: MouseEvent) => onHover?.({ cell: c, period, event }))
      .on('mouseleave', () => {
        hoveredCat = null;
        apply();
        onLeave?.();
      })
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        pinnedCat = pinnedCat === c.category ? null : c.category;
        apply();
      });
    motion(rect, 'cell', { i, slot: i, key: `${period.key}|${c.category}` });
    const list = byCategory.get(c.category) ?? [];
    list.push({ el: rect.node()!, fill, opacity });
    byCategory.set(c.category, list);
  };
  periods.forEach((p, i) => {
    p.up.forEach((c, j) => paintCell(c, p, i, y0 - (j + 1) * cell + gap / 2));
    p.down.forEach((c, j) => paintCell(c, p, i, y0 + j * cell + gap / 2));
    p.flat.forEach((c, j) => paintCell(c, p, i, flatBase - (j + 1) * cell + gap / 2));
  });

  // Balance: rising minus falling, on the squares' count scale, so it ends where the excess would.
  const nets = periods.map(netOf);
  const centre = (i: number): number => colX(i) + colW / 2;
  const balance = svg.append('g').attr('class', 'ds-balance').attr('pointer-events', 'none');
  if (periods.length > 1) {
    const path = line().curve(curveMonotoneX)(balanceTrend(nets).map((n, i) => [centre(i), y0 - n * cell])) ?? '';
    const under = balance
      .append('path')
      .attr('d', path)
      .attr('fill', 'none')
      .attr('stroke', halo)
      .attr('stroke-width', 4.5)
      .attr('stroke-linejoin', 'round')
      .attr('opacity', 0.9);
    const over = balance
      .append('path')
      .attr('class', 'ds-net-line')
      .attr('d', path)
      .attr('fill', 'none')
      .attr('stroke', ink.strong)
      .attr('stroke-width', 1.75)
      .attr('stroke-linejoin', 'round');
    motion(under, 'line', { head: false, d: 300 });
    motion(over, 'line', { d: 300 });
  }
  const marker = balance.append('circle').attr('r', 4).attr('fill', ink.strong).attr('stroke', halo).attr('stroke-width', 2);
  const pill = balance.append('g').attr('class', 'ds-net');
  const pillBox = pill.append('rect').attr('height', 17).attr('rx', 8.5).attr('fill', ink.strong);
  const pillText = pill
    .append('text')
    .attr('dy', '0.35em')
    .attr('text-anchor', 'middle')
    .attr('font-size', 10)
    .attr('font-weight', 600)
    .attr('fill', ink.onStrong);
  motion(marker, 'pop', { d: 700 });
  motion(pill, 'label', { d: 760 });

  // How often the pinned category rose, over every period the data has.
  function pinnedStats(category: string): { up: number; seen: number } {
    let up = 0;
    let seen = 0;
    for (const p of model.periods) {
      if (p.up.some((c) => c.category === category)) up += 1;
      if ([...p.up, ...p.down, ...p.flat].some((c) => c.category === category)) seen += 1;
    }
    return { up, seen };
  }

  function paintMarks(): void {
    const marked = hoveredCat ?? pinnedCat;
    if (marked === paintedMark) return;
    for (const c of byCategory.get(paintedMark ?? '') ?? []) {
      c.el.setAttribute('fill', c.fill);
      c.el.setAttribute('fill-opacity', String(c.opacity));
    }
    for (const c of byCategory.get(marked ?? '') ?? []) {
      c.el.setAttribute('fill', ink.strong);
      c.el.setAttribute('fill-opacity', '1');
    }
    paintedMark = marked;
  }

  function paintBalance(fi: number): void {
    const net = nets[fi] ?? 0;
    const x = centre(fi);
    const y = y0 - net * cell;
    marker.attr('cx', x).attr('cy', y);
    const text = `net ${formatNet(net)}`;
    const tw = text.length * 6 + 10;
    const px = Math.min(Math.max(x - tw / 2, left), left + plotW - tw);
    const py = Math.max(TOP + 2, y - 24);
    pillBox.attr('x', px).attr('y', py).attr('width', tw);
    pillText.attr('x', px + tw / 2).attr('y', py + 8.5).text(text);
  }

  /** The pinned category with how often it rose; rebuilt only when the pin changes. */
  function paintChip(first = false): void {
    if (pinnedCat === chipFor && !first) return;
    chipFor = pinnedCat;
    chip.selectAll('*').remove();
    (chip.node() as HTMLSpanElement).style.visibility = pinnedCat ? '' : 'hidden';
    if (!pinnedCat) {
      chip.attr('aria-hidden', 'true');
      fillChip(chip, '\u00a0', '');
    } else {
      chip.attr('aria-hidden', null);
      const { up, seen } = pinnedStats(pinnedCat);
      fillChip(chip, pinnedCat, `rose in ${up} of ${seen}`);
      chip
        .append('button')
        .attr('type', 'button')
        .attr('class', 'ds-chip-close')
        .attr('aria-label', 'Release')
        .style('color', muted)
        .text('×')
        .on('click', (event: MouseEvent) => {
          event.stopPropagation();
          pinnedCat = null;
          apply();
        });
    }
    // the first paint comes before the plot is sized; after that, a chip too wide for its line asks for more room
    if (!sized) return;
    const now = (top.node() as HTMLDivElement).getBoundingClientRect().height;
    options.onPin?.(pinnedCat, Math.abs(now - topHeight) > 0.5);
  }

  function fillChip(el: Span, category: string, note: string): void {
    el.append('span').attr('class', 'ds-swatch').style('background', ink.strong);
    el.append('span').attr('title', category).text(truncateString(category, 24));
    el.append('span').style('color', muted).text(note);
  }

  function apply(): void {
    const fi = hoveredCol ?? periods.length - 1;
    hoverBand.attr('display', hoveredCol === null ? 'none' : null).attr('x', colX(hoveredCol ?? 0));
    paintMarks();
    paintBalance(fi);
    showSummary(fi);
    paintChip();
  }

  apply();
}

type Span = Selection<HTMLSpanElement, unknown, null, undefined>;

/**
 * The line above the plot: the period's name, how many rose and fell, the net, and how many stayed put. Each stat
 * holds every period's value stacked in one grid cell with only the shown one visible, so it is always as wide as
 * its widest value: moving between columns never shifts the pinned chip or changes where the line wraps. Returns
 * the function that shows a period by its index.
 */
function drawSummary(summary: Div, periods: DotStripPeriod[], shades: string[], ink: DotStripInk): (index: number) => void {
  const square = (colour: string) => (el: Span) =>
    el.append('span').attr('class', 'ds-swatch').style('background', colour);
  const counted = (swatch: (el: Span) => void, text: (p: DotStripPeriod) => string) => (el: Span, p: DotStripPeriod) => {
    swatch(el);
    el.append('span').text(text(p));
  };
  const fills: Array<(el: Span, p: DotStripPeriod) => void> = [
    (el, p) => el.append('strong').text(p.label),
    counted(square(shades[6]!), (p) => `${p.up.length} rising`),
    counted(square(shades[1]!), (p) => `${p.down.length} falling`),
    counted(
      (el) => el.append('span').attr('class', 'ds-line-swatch').style('background', ink.strong),
      (p) => `net ${formatNet(netOf(p))}`,
    ),
  ];
  if (periods.some((p) => p.flat.length)) {
    fills.push((el, p) => {
      if (p.flat.length) el.text(`${p.flat.length} unchanged`);
    });
  }
  const slots = fills.map((fill) => {
    const slot = summary.append('span').attr('class', 'ds-slot');
    return periods.map((p) => {
      const el = slot.append('span').attr('class', 'ds-stat');
      fill(el, p);
      return el.node() as HTMLSpanElement;
    });
  });
  let shown = -1;
  return (index) => {
    if (index === shown) return;
    for (const values of slots) {
      values[shown]?.classList.remove('is-shown');
      values[index]?.classList.add('is-shown');
    }
    shown = index;
  };
}

/** Eight shades from the biggest fall to the biggest rise, with −X% · 0% · +X% under them. */
function drawKey(top: Div, scale: number, shades: string[], muted: string): void {
  const key = top.append('div').attr('class', 'ds-key').attr('aria-label', 'Colour key');
  const row = key.append('div').attr('class', 'ds-key-row');
  for (const shade of shades) row.append('span').attr('class', 'ds-key-cell').style('background', shade);
  const labels = key.append('div').attr('class', 'ds-key-labels').style('color', muted);
  const pct = String(scale);
  for (const text of [`−${pct}%`, '0%', `+${pct}%`]) labels.append('span').text(text);
  motion(key, 'fade');
}
