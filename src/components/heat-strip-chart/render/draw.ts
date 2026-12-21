import { select, type Selection } from 'd3-selection';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { formatFuseNumber } from '../../../utils/format-text.js';
import { truncateString } from '../../../utils/truncate.js';
import {
  AXIS_H,
  SORTS,
  classBreaks,
  classColor,
  classOf,
  layoutHeatStrip,
  sortRows,
  tickStep,
  valueTicks,
  type HeatStripCell,
  type HeatStripInk,
  type HeatStripModel,
  type HeatStripRow,
  type HeatStripSort,
} from '../lib/index.js';

/** Smallest frame that still fits a few rows. */
const MIN_WIDTH = 120;
const MIN_HEIGHT = 60;
/** The value axis names its unit next to the first tick from this width. */
const AXIS_UNIT_MIN_WIDTH = 520;
/** Rows out of focus. */
const DIM = 0.35;

export interface HeatStripHover {
  row: HeatStripRow;
  cell: HeatStripCell;
  event: MouseEvent;
}

export interface RenderHeatStripOptions {
  model: HeatStripModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  /** The sequential ramp, palest first (`heatStripShades`). */
  shades: string[];
  ink: HeatStripInk;
  /** The colour key above the rows. */
  showKey?: boolean;
  /** Row order; data order by default. */
  sort?: HeatStripSort;
  /**
   * A sort was chosen. The element keeps it and draws again; without this callback the renderer draws itself again
   * in the new order.
   */
  onSort?: (sort: HeatStripSort) => void;
  /** The row held when drawing starts, kept by the element across redraws. */
  pinned?: string | null;
  /** After a click holds or releases a row. */
  onPin?: (key: string | null) => void;
  /** The label tooltip (`axisLabelHandlers()` on the element): a shortened category's full name. */
  onAxisLabelHover?: (text: string, event: MouseEvent) => void;
  onAxisLabelLeave?: () => void;
  onHover?: (payload: HeatStripHover) => void;
  onLeave?: () => void;
}

type Div = Selection<HTMLDivElement, unknown, null, undefined>;
type G = Selection<SVGGElement, unknown, null, undefined>;

const fmt = (v: number): string => formatFuseNumber(v);

/** The axis title cut to fit `room` px (10px bold capitals with letter spacing run about 7.5px each). */
function fitTitle(text: string, room: number): string {
  const fits = Math.max(1, Math.floor(room / 7.5));
  return text.length <= fits ? text : `${text.slice(0, Math.max(1, fits - 1))}…`;
}

/**
 * Heat strip (range heatmap): a distribution per category. Each row is a category, the horizontal axis a value cut
 * into equal steps, and each cell's shade how many fall there, on a binned sequential scale (palest = rare, so rare
 * values still show). The first and last value of each row are written at its ends; a thin mark shows the median.
 *
 * Hover a cell for its count; hover a row to bring it forward and read it above; click to hold it (click empty
 * space to release). The rows sort by data order, name, median or range: the buttons sit beside the key while it
 * fits on one line next to them, and move under it (still at the right) before the key would wrap.
 */
export function renderHeatStripChart(container: HTMLElement, options: RenderHeatStripOptions): void {
  const { model, width, height, theme, shades, ink, onHover, onLeave } = options;
  container.replaceChildren();
  if (!model.rows.length || width < MIN_WIDTH || height < MIN_HEIGHT) return;

  const muted = theme.textMuted;
  const halo = theme.surface ?? '#ffffff';
  const sort = options.sort ?? 'data';
  const rows = sortRows(model.rows, sort);
  const breaks = classBreaks(model.maxCount);
  const fillOf = (count: number): string => classColor(classOf(count, breaks), breaks, shades);
  const { labels } = model;

  let hoveredKey: string | null = null;
  let pinnedKey: string | null = options.pinned && rows.some((r) => r.key === options.pinned) ? options.pinned : null;
  let paintedFocus: string | null | undefined;

  const root = select(container)
    .append('div')
    .attr('class', 'heat-strip')
    .style('color', theme.text)
    .style('font-family', theme.fontFamily);

  // Above the rows: the key, or the focused row's figures in its place, and the sort control at the right.
  const top = root.append('div').attr('class', 'hs-top').style('color', muted);
  const lead = top.append('div').attr('class', 'hs-lead');
  // the key and the focus line share one cell, so the line keeps its height when one replaces the other
  const key = options.showKey !== false ? drawKey(lead, model, breaks, shades) : null;
  const focusLine = lead.append('div').attr('class', 'hs-focus').attr('aria-live', 'polite');
  if (rows.length > 1) drawSort(top, sort, ink, theme, (next) => {
    if (next === sort) return;
    if (options.onSort) options.onSort(next);
    else renderHeatStripChart(container, { ...options, sort: next, pinned: pinnedKey });
  });

  const body = root.append('div').attr('class', 'hs-body');
  const above = (body.node() as HTMLDivElement).getBoundingClientRect().top - container.getBoundingClientRect().top;
  const plotHeight = Math.max(0, Math.floor(height - above));

  const axis = body.append('svg').attr('class', 'hs-axis').attr('height', AXIS_H).attr('aria-hidden', 'true');
  const scroll = body
    .append('div')
    .attr('class', 'hs-scroll')
    .on('click', () => {
      pinnedKey = null;
      apply();
    });
  // Size the rows first: when they scroll, the scrollbar takes its width from the plot.
  const rowsSvg = scroll.append('svg').attr('class', 'hs-rows');
  const rowsH = layoutHeatStrip(model, rows, width, plotHeight).rowsH;
  rowsSvg.attr('height', rowsH);
  const inner = (scroll.node() as HTMLDivElement).clientWidth || width;
  const layout = layoutHeatStrip(model, rows, Math.min(width, inner), plotHeight);
  const W = Math.min(width, inner);
  const { labelW, labelChars, cellW, gap, rowH, barH, font, xOf } = layout;
  axis.attr('width', W);
  rowsSvg
    .attr('width', W)
    .attr('role', 'img')
    .attr('aria-label', `${rows.length} rows of ${labels.value} distributions by ${labels.category}`);

  // The value axis, outside the scroll so it stays in view.
  const ticks = valueTicks(model, tickStep(model.max - model.min + model.step, layout.x1 - layout.x0));
  axis
    .append('text')
    .attr('class', 'hs-axis-title')
    .attr('x', labelW - 4)
    .attr('y', AXIS_H - 7)
    .attr('text-anchor', 'end')
    .attr('font-size', 10)
    .attr('font-weight', 600)
    .attr('letter-spacing', 0.6)
    .attr('fill', theme.text)
    .text(fitTitle(labels.category.toUpperCase(), labelW - 4));
  ticks.forEach((t, i) => {
    axis
      .append('text')
      .attr('x', xOf(t) + cellW / 2)
      .attr('y', AXIS_H - 7)
      .attr('text-anchor', 'middle')
      .attr('font-size', 10)
      .attr('fill', muted)
      .text(`${fmt(t)}${i === 0 && W >= AXIS_UNIT_MIN_WIDTH ? ` ${labels.value.toLowerCase()}` : ''}`);
  });
  motion(axis.selectAll<SVGTextElement, unknown>('text'), 'axis');

  // Gridlines at the ticks.
  const grid = rowsSvg.append('g').attr('class', 'hs-grid').attr('pointer-events', 'none');
  for (const t of ticks) {
    const x = xOf(t) + cellW / 2;
    grid.append('line').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', rowsH).attr('stroke', ink.grid);
  }
  motion(grid.selectAll<SVGLineElement, unknown>('line'), 'grid');

  const painted = rows.map((row, r) => drawRow(row, r));

  function drawRow(row: HeatStripRow, r: number) {
    const y = r * rowH;
    const cy = y + rowH / 2;
    const g: G = rowsSvg
      .append('g')
      .attr('class', 'hs-row')
      .attr('data-key', row.key)
      .style('cursor', 'pointer')
      .on('mouseenter', () => {
        hoveredKey = row.key;
        apply();
      })
      .on('mouseleave', () => {
        hoveredKey = null;
        apply();
        onLeave?.();
      })
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        pinnedKey = pinnedKey === row.key ? null : row.key;
        apply();
      });
    // the row's lane: faint, alternating; stronger while the row is in focus
    const stripe = r % 2 ? ink.stripe : 'transparent';
    const lane = g.append('rect').attr('class', 'hs-lane').attr('x', 0).attr('y', y).attr('width', W).attr('height', rowH).attr('fill', stripe);
    const shortName = truncateString(row.name, labelChars);
    const label = g
      .append('text')
      .attr('class', 'hs-label')
      .attr('x', labelW - 6)
      .attr('y', cy)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('font-size', font)
      .attr('fill', theme.text)
      .text(shortName);
    if (shortName !== row.name) {
      label
        .on('mouseenter.tip', (event: MouseEvent) => options.onAxisLabelHover?.(row.name, event))
        .on('mousemove.tip', (event: MouseEvent) => options.onAxisLabelHover?.(row.name, event))
        .on('mouseleave.tip', () => options.onAxisLabelLeave?.());
    }
    motion(label, 'axis', { key: `label|${row.key}` });

    const cells = g.append('g').attr('class', 'hs-cells');
    for (const c of row.cells) {
      const rect = cells
        .append('rect')
        .attr('x', xOf(c.value) + gap / 2)
        .attr('y', cy - barH / 2)
        .attr('width', Math.max(1, cellW - gap))
        .attr('height', barH)
        .attr('fill', fillOf(c.count))
        .attr('data-count', c.count);
      if (onHover) {
        rect
          .on('mouseenter', (event: MouseEvent) => onHover({ row, cell: c, event }))
          .on('mousemove', (event: MouseEvent) => onHover({ row, cell: c, event }))
          .on('mouseleave', () => onLeave?.());
      }
      motion(rect, 'cell', { i: r, slot: r, key: `${row.key}|${c.value}` });
    }

    // the median: a thin mark across the strip, in the card's colour
    if (cellW >= 3) {
      const x = xOf(row.median) + cellW / 2;
      const median = g
        .append('line')
        .attr('class', 'hs-median')
        .attr('x1', x)
        .attr('x2', x)
        .attr('y1', cy - barH / 2 - 1)
        .attr('y2', cy + barH / 2 + 1)
        .attr('stroke', halo)
        .attr('stroke-width', 1.5)
        .attr('pointer-events', 'none');
      motion(median, 'fade', { key: `median|${row.key}` });
    }

    // the first and last value at the ends
    const ends = g.append('g').attr('class', 'hs-ends').attr('pointer-events', 'none').attr('font-size', font - 1).attr('fill', muted);
    ends.append('text').attr('x', xOf(row.min) - 3).attr('y', cy).attr('dy', '0.35em').attr('text-anchor', 'end').text(fmt(row.min));
    ends.append('text').attr('x', xOf(row.max) + cellW + 3).attr('y', cy).attr('dy', '0.35em').text(fmt(row.max));
    motion(ends.selectAll<SVGTextElement, unknown>('text'), 'label', { key: (_, i) => `${i ? 'max' : 'min'}|${row.key}` });

    return { row, g, lane, label, stripe };
  }

  function paintFocusLine(row: HeatStripRow | null): void {
    focusLine.selectAll('*').remove();
    // an empty string clears the inline value, so the stylesheet decides
    key?.style('visibility', row ? 'hidden' : '');
    focusLine.style('visibility', row ? '' : 'hidden');
    if (!row) return;
    focusLine.append('strong').style('color', theme.text).text(truncateString(row.name, 28));
    focusLine.append('span').text(`${fmt(row.total)} · ${labels.value.toLowerCase()} ${fmt(row.min)}–${fmt(row.max)}`);
    focusLine.append('span').text(`median ${fmt(row.median)}`);
    focusLine.append('span').text(`most at ${fmt(row.peak)}`);
  }

  let reportedPin = pinnedKey;
  function apply(): void {
    const focus = pinnedKey ?? hoveredKey;
    if (focus !== paintedFocus) {
      paintedFocus = focus;
      for (const p of painted) {
        const on = !focus || focus === p.row.key;
        const isFocus = focus === p.row.key;
        p.g.attr('opacity', on ? 1 : DIM);
        p.lane.attr('fill', isFocus ? ink.focus : p.stripe);
        p.label.attr('font-weight', isFocus ? 600 : 400);
      }
      paintFocusLine(rows.find((r) => r.key === focus) ?? null);
    }
    if (pinnedKey !== reportedPin) {
      reportedPin = pinnedKey;
      options.onPin?.(pinnedKey);
    }
  }

  apply();
}

/** The count classes, palest first, each with its range: `1–5`, `≤ 20`, … `> 400`. */
function drawKey(lead: Div, model: HeatStripModel, breaks: number[], shades: string[]): Div {
  const key = lead.append('div').attr('class', 'hs-key').attr('aria-label', 'Colour key');
  key.append('strong').text(model.labels.count);
  const classLabel = (i: number): string => {
    if (!breaks.length) return model.maxCount === 1 ? '1' : `≤ ${fmt(model.maxCount)}`;
    if (i === 0) return breaks[0] === 1 ? '1' : `1–${fmt(breaks[0]!)}`;
    if (i === breaks.length) return `> ${fmt(breaks[i - 1]!)}`;
    return `≤ ${fmt(breaks[i]!)}`;
  };
  for (let i = 0; i <= breaks.length; i += 1) {
    const item = key.append('span').attr('class', 'hs-key-item');
    item.append('i').attr('class', 'hs-key-swatch').style('background', classColor(i, breaks, shades));
    item.append('span').text(classLabel(i));
  }
  motion(key, 'fade');
  return key;
}

/** The sort control: four buttons in one pill, the chosen one filled. */
function drawSort(top: Div, sort: HeatStripSort, ink: HeatStripInk, theme: WidgetTheme, choose: (s: HeatStripSort) => void): void {
  const group = top
    .append('div')
    .attr('class', 'hs-sort')
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Sort rows')
    .style('border-color', ink.border);
  for (const o of SORTS) {
    const on = o.key === sort;
    group
      .append('button')
      .attr('type', 'button')
      .attr('role', 'radio')
      .attr('aria-checked', String(on))
      .attr('data-sort', o.key)
      .style('color', on ? theme.text : theme.textMuted)
      .style('background', on ? ink.active : 'transparent')
      .text(o.label)
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        choose(o.key);
      });
  }
}
