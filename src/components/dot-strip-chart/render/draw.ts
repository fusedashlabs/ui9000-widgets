import { select, type Selection } from 'd3-selection';
import { curveMonotoneX, line } from 'd3-shape';

import { motion } from '../../../motion/tag.js';
import { DUR, EASE, motionSettings } from '../../../motion/tokens.js';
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
const KEY_MIN_WIDTH = 300;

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
  /** The square that pinned it (`periodKey|category`), ringed so it can be found again among its category's. */
  pinnedSquare?: string | null;
  /**
   * After a click pins, moves or releases the selection. `relayout` is true when the chip wrapping onto a line of
   * its own (or leaving it) changed the height above the plot: draw again, passing the pin back, so the plot fits.
   */
  onPin?: (category: string | null, relayout: boolean, square: string | null) => void;
  /**
   * The label tooltip (`axisLabelHandlers()` on the element): the pinned category's full name when the chip shortens
   * it, and why the oldest periods are missing when the "showing last N periods" note is hovered.
   */
  onAxisLabelHover?: (text: string, event: MouseEvent) => void;
  onAxisLabelLeave?: () => void;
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
  let pinnedSquare: string | null = pinnedCat ? (options.pinnedSquare ?? null) : null;
  let chipFor: string | null = null;
  let ringFor: string | null = null;
  /** After the first paint: what changes then came from a click, and animates. */
  let applied = false;
  let reportedSquare: string | null = pinnedSquare;
  let chipMotion: Animation | null = null;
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
  showSummary(shown.periods.length - 1);

  // The chip keeps its line while nothing is pinned (hidden, holding its height), so pinning moves nothing.
  const chip = lead.append('span').attr('class', 'ds-chip').style('background', ink.band);
  paintChip(true);
  // When the oldest periods give way so a column stays 4px wide, a note under the chip says how many are shown.
  if (shown.dropped > 0) {
    // one short line: the label tooltip does not wrap
    const why = `The oldest ${shown.dropped} of ${model.periods.length} periods don't fit at this width.`;
    const note = lead
      .append('span')
      .attr('class', 'ds-note')
      .style('color', muted)
      .text(`showing last ${shown.periods.length} periods`);
    labelTip(note, () => why);
  }
  if (options.showKey !== false && width >= KEY_MIN_WIDTH) drawKey(top, model.scale, shades, muted);

  const body = root.append('div').attr('class', 'ds-body');
  const topHeight = (top.node() as HTMLDivElement).getBoundingClientRect().height;
  // where the plot starts, margins included, as laid out (the row above it sits closer when the header holds the summary)
  const above = (body.node() as HTMLDivElement).getBoundingClientRect().top - container.getBoundingClientRect().top;
  const plotHeight = Math.max(0, Math.floor(height - above));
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
      pinnedSquare = null;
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
      // the narrow margin (under 360px) has no room for the word
      .text(left >= 44 ? 'Unch.' : '±0');
  }
  motion(leftAxis.selectAll<SVGTextElement, unknown>('text'), 'axis');

  // The squares. A column comes in together, the columns wave in left to right.
  const cells = svg.append('g').attr('class', 'ds-cells');
  const squares = new Map<string, { x: number; y: number; col: number }>();
  // the pinned square's outline, over the squares and under the balance line
  const ring = svg.append('g').attr('class', 'ds-ring').attr('pointer-events', 'none');
  const byCategory = new Map<string, Array<{ el: SVGRectElement; fill: string; opacity: number }>>();
  const paintCell = (c: DotStripCell, period: DotStripPeriod, i: number, y: number): void => {
    const fill = c.value === 0 ? ink.flat : shades[binOf(c.value, model.scale)]!;
    const opacity = c.value === 0 ? 0.8 : 1;
    const square = `${period.key}|${c.category}`;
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
        // the ringed square again releases; any other square pins its category and takes the ring
        if (pinnedSquare === square) {
          pinnedCat = null;
          pinnedSquare = null;
        } else {
          pinnedCat = c.category;
          pinnedSquare = square;
        }
        apply();
      });
    squares.set(square, { x: dotX(i), y, col: i });
    motion(rect, 'cell', { i, slot: i, key: square });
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
  /** Returns whether the chip changed the room above the plot, or null when nothing changed (or not yet sized). */
  function paintChip(first = false): boolean | null {
    if (pinnedCat === chipFor && !first) return null;
    chipFor = pinnedCat;
    if (!first) options.onAxisLabelLeave?.();
    const el = chip.node() as HTMLSpanElement;
    chipMotion?.cancel();
    chipMotion = null;
    if (!pinnedCat) {
      chip.attr('aria-hidden', 'true');
      // first paint: something the height of a chip, to hold the line; on release the last chip stays to fade out
      if (first) {
        chip.selectAll('*').remove();
        fillChip(chip, '\u00a0', '');
      }
      if (sized) chipMotion = animateChip(el, false);
      if (!chipMotion) el.style.visibility = 'hidden';
      else chipMotion.onfinish = () => (el.style.visibility = 'hidden');
    } else {
      chip.selectAll('*').remove();
      chip.attr('aria-hidden', null);
      el.style.visibility = '';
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
          pinnedSquare = null;
          apply();
        });
      // a click brings it in; a redraw that already has the pin just shows it
      if (sized) chipMotion = animateChip(el, true);
    }
    // the first paint comes before the plot is sized; after that, a chip too wide for its line asks for more room
    if (!sized) return null;
    const now = (top.node() as HTMLDivElement).getBoundingClientRect().height;
    return Math.abs(now - topHeight) > 0.5;
  }

  /** Shows the label tooltip over `el` while the pointer is on it, with whatever `text` returns (null: nothing). */
  function labelTip(el: Span, text: (node: HTMLSpanElement) => string | null): void {
    const show = (event: MouseEvent): void => {
      const t = text(el.node() as HTMLSpanElement);
      if (t) options.onAxisLabelHover?.(t, event);
    };
    el.on('mouseenter', show)
      .on('mousemove', show)
      .on('mouseleave', () => options.onAxisLabelLeave?.());
  }

  function fillChip(el: Span, category: string, note: string): void {
    el.append('span').attr('class', 'ds-swatch').style('background', ink.strong);
    const shortName = truncateString(category, 24);
    const name = el.append('span').attr('class', 'ds-chip-name').text(shortName);
    const count = el.append('span').attr('class', 'ds-chip-note').style('color', muted).text(note);
    // Whatever the chip leaves out: the full name when it is cut (to 24 characters, or clipped for want of room),
    // and "rose in N of M" when a narrow chart hides it.
    labelTip(name, (node) => {
      const cut = shortName !== category || node.scrollWidth > node.clientWidth;
      const countHidden = note !== '' && getComputedStyle(count.node() as HTMLSpanElement).display === 'none';
      if (countHidden) return `${category} — ${note}`;
      return cut ? category : null;
    });
  }

  function apply(): void {
    const fi = hoveredCol ?? periods.length - 1;
    hoverBand.attr('display', hoveredCol === null ? 'none' : null).attr('x', colX(hoveredCol ?? 0));
    paintMarks();
    paintBalance(fi);
    showSummary(fi);
    const relayout = paintChip();
    paintRing();
    // Reading the ringed square's column (the pointer on the column, not on a square): the ring steps aside and the
    // square shows plain. On a square, the ring stays.
    const ringCol = pinnedSquare ? squares.get(pinnedSquare)?.col : undefined;
    ring.attr('display', hoveredCat === null && hoveredCol !== null && hoveredCol === ringCol ? 'none' : null);
    if (sized && (relayout !== null || pinnedSquare !== reportedSquare)) {
      reportedSquare = pinnedSquare;
      options.onPin?.(pinnedCat, relayout ?? false, pinnedSquare);
    }
    applied = true;
  }

  /**
   * An outline around the square that was clicked, in the marked squares' ink, kept off its neighbours by a band of
   * the surface colour: the one square of its category that stands out. A click brings it in, settling onto the
   * square; a redraw that already has it just shows it.
   */
  function paintRing(): void {
    if (pinnedSquare === ringFor) return;
    const arriving = applied;
    ringFor = pinnedSquare;
    ring.selectAll('*').remove();
    const at = pinnedSquare ? squares.get(pinnedSquare) : undefined;
    if (!at) return;
    const space = Math.max(1, dot * 0.18);
    const stroke = Math.max(1, Math.min(2, dot * 0.2));
    const o = space + stroke / 2;
    const outline = (colour: string, widthPx: number) =>
      ring
        .append('rect')
        .attr('x', at.x - o)
        .attr('y', at.y - o)
        .attr('width', dot + 2 * o)
        .attr('height', dot + 2 * o)
        .attr('rx', dot * 0.3 + o)
        .attr('fill', 'none')
        .attr('stroke', colour)
        .attr('stroke-width', widthPx);
    outline(halo, 2 * o + 1);
    outline(ink.strong, stroke);
    if (arriving) animateRing(ring.node() as SVGGElement);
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

/**
 * The pinned chip arriving (a small pop, so the eye catches it) or leaving (a quick fade). Follows the motion
 * settings every chart does — the Storybook switch and `prefers-reduced-motion` — and returns null when off.
 */
function animateChip(el: HTMLElement, arriving: boolean): Animation | null {
  const { enabled, speed } = motionSettings();
  if (!enabled) return null;
  return arriving
    ? el.animate(
        [
          { opacity: 0, transform: 'translateY(3px) scale(0.92)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: DUR.legendItem * speed, easing: EASE.pop },
      )
    : el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140 * speed, easing: EASE.exit, fill: 'forwards' });
}

/** The ring closing in on its square: starts wide and faint, settles at the square's edge. */
function animateRing(el: SVGGElement): void {
  const { enabled, speed } = motionSettings();
  if (!enabled) return;
  el.style.transformBox = 'fill-box';
  el.style.transformOrigin = 'center';
  el.animate(
    [
      { opacity: 0, transform: 'scale(1.8)' },
      { opacity: 1, transform: 'scale(1)' },
    ],
    { duration: DUR.legendItem * speed, easing: EASE.out },
  );
}
