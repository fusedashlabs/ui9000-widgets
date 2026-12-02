import { select, type Selection } from 'd3-selection';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { hexWithAlpha } from '../../../utils/fusedash-visual.js';
import {
  DAY_MS,
  HEADER_HEIGHT,
  MILESTONE_MARK,
  clipLabel,
  dependencyChain,
  dependencyPath,
  formatDay,
  formatDuration,
  formatMonth,
  ganttRows,
  layoutGantt,
  mondays,
  monthStarts,
  type GanttColumn,
  type GanttModel,
  type GanttRow,
  type GanttScale,
  type GanttTask,
} from '../lib/index.js';

/** Smallest frame that still fits a timeline. */
const MIN_WIDTH = 160;
const MIN_HEIGHT = 80;
/** What stays visible of a task outside the chain that is traced. */
const DIM_BAR = 0.2;
const DIM_ROW = 0.4;
/** Width of one glyph at 11px, for deciding whether a name fits beside its bar. */
const GLYPH = 6.2;

export interface GanttHover {
  task: GanttTask;
  event: MouseEvent;
}

export interface RenderGanttOptions {
  model: GanttModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  /** Colour of a phase; without phases, of `''`. */
  colorFor: (group: string) => string;
  /** Today, as days since 1970-01-01. Defaults to the clock. */
  today?: number;
  onHover?: (payload: GanttHover) => void;
  onLeave?: () => void;
}

type G = Selection<SVGGElement, unknown, null, undefined>;

const cssSoft = (colour: string): string => `color-mix(in srgb, ${colour} 45%, transparent)`;

/**
 * Gantt: a table of the tasks beside a timeline of bars, grouped by phase. A
 * phase row collapses its tasks; a bar traces its dependency chain, and the
 * rest of the plan fades until a second click or a click on empty space.
 */
export function renderGanttChart(container: HTMLElement, options: RenderGanttOptions): void {
  const { model, width, height, theme, colorFor, onHover, onLeave } = options;
  const today = options.today ?? Math.floor(Date.now() / DAY_MS);

  container.replaceChildren();
  if (!model.tasks.length || width < MIN_WIDTH || height < MIN_HEIGHT) return;

  const layout = layoutGantt(model, width);
  const { scale } = layout;
  if (!scale) return;

  const collapsed = new Set<string>();
  let hoverKey: string | null = null;
  let selectedId: string | null = null;

  const border = theme.border ?? '#e5e7eb';
  const borderSoft = cssSoft(border);
  const muted = theme.textMuted;
  const grouped = model.groups.length > 0;

  const root = select(container)
    .append('div')
    .attr('class', 'gantt')
    .style('color', theme.text)
    .style('font-family', theme.fontFamily)
    .style('border-top', `1px solid ${borderSoft}`);

  const head = root.append('div').attr('class', 'gantt-head').style('border-bottom', `1px solid ${border}`);
  if (layout.columns.length) {
    const table = head
      .append('div')
      .attr('class', 'gantt-table')
      .style('width', `${layout.tableWidth}px`)
      .style('border-right', `1px solid ${border}`);
    const row = table
      .append('div')
      .attr('class', 'gantt-row')
      .style('grid-template-columns', layout.gridTemplate)
      .style('height', `${HEADER_HEIGHT}px`);
    for (const column of layout.columns) {
      row
        .append('span')
        .attr('class', 'gantt-head-cell')
        .attr('title', column.key === 'effort' ? 'Effort hours' : column.label)
        .style('text-align', column.align)
        .style('color', muted)
        .text(column.label);
    }
  }
  const headSvg = head
    .append('svg')
    .attr('width', layout.timelineWidth)
    .attr('height', HEADER_HEIGHT)
    .attr('aria-hidden', 'true');
  const monthHeader = headSvg.append('g') as G;
  drawMonthHeader(monthHeader, scale, layout.timelineWidth, today, theme, border);
  motion(monthHeader, 'axis');

  const body = root.append('div').attr('class', 'gantt-body');
  const inner = body.append('div').attr('class', 'gantt-inner');
  const tableHost = layout.columns.length
    ? inner
        .append('div')
        .attr('class', 'gantt-table')
        .style('width', `${layout.tableWidth}px`)
        .style('border-right', `1px solid ${border}`)
    : null;
  const svg = inner.append('svg').attr('class', 'gantt-plot').attr('width', layout.timelineWidth);
  const arrowId = `gantt-arrow-${Math.random().toString(36).slice(2, 8)}`;

  const bodyHeight = Math.max(0, height - HEADER_HEIGHT - 1);
  let rows: GanttRow[] = [];
  let tableRows: Array<{ row: GanttRow; el: Selection<HTMLDivElement, unknown, null, undefined> }> = [];
  let taskEls: Array<{ task: GanttTask; el: Selection<SVGGElement, unknown, null, undefined> }> = [];
  let arrows: Array<{ from: GanttTask; to: GanttTask; el: Selection<SVGPathElement, unknown, null, undefined> }> = [];
  let hoverBand: Selection<SVGRectElement, unknown, null, undefined> | null = null;

  const chain = (): Set<string> | null => {
    const task = selectedId ? rows.find((r) => r.kind === 'task' && r.task.id === selectedId) : undefined;
    return task && task.kind === 'task' ? dependencyChain(model.tasks, task.task) : null;
  };
  const traced = (): boolean => !!selectedId && rows.some((r) => r.kind === 'task' && r.task.id === selectedId);

  const traceTask = (id: string): void => {
    selectedId = selectedId === id ? null : id;
    apply();
  };
  const toggleGroup = (name: string): void => {
    if (collapsed.has(name)) collapsed.delete(name);
    else collapsed.add(name);
    build();
  };

  function build(): void {
    rows = ganttRows(model, collapsed);
    if (selectedId && !traced()) selectedId = null;
    const plotHeight = Math.max(rows.length * layout.rowHeight, bodyHeight);
    tableHost?.selectAll('*').remove();
    svg.selectAll('*').remove();
    svg.attr('height', plotHeight).attr('role', 'img').attr('aria-label', 'Gantt chart');
    svg.on('click', () => {
      selectedId = null;
      apply();
    });

    const rowAt = new Map<string, number>();
    rows.forEach((row, i) => {
      if (row.kind === 'task') rowAt.set(row.task.name, i);
    });
    const centre = (i: number): number => i * layout.rowHeight + layout.rowHeight / 2;
    const { x } = scale!;
    const half = layout.barHeight / 2;

    svg
      .append('defs')
      .append('marker')
      .attr('id', arrowId)
      .attr('viewBox', '0 0 6 6')
      .attr('refX', 5)
      .attr('refY', 3)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0 0L6 3L0 6Z')
      .attr('fill', muted);

    // Grid: a faint line each Monday when a week is wide enough, a firmer one each month.
    const grid = svg.append('g').attr('class', 'grid');
    if (scale!.pxPerDay * 7 >= 14) {
      for (const day of mondays(scale!.minDay, scale!.lastDay)) {
        grid.append('line').attr('x1', x(day)).attr('x2', x(day)).attr('y1', 0).attr('y2', plotHeight).attr('stroke', borderSoft);
      }
    }
    for (const day of monthStarts(scale!.minDay, scale!.lastDay)) {
      if (x(day) <= 0) continue;
      grid.append('line').attr('x1', x(day)).attr('x2', x(day)).attr('y1', 0).attr('y2', plotHeight).attr('stroke', border).attr('stroke-opacity', 0.6);
    }

    hoverBand = svg
      .append('rect')
      .attr('class', 'hover-band')
      .attr('width', layout.timelineWidth)
      .attr('height', layout.rowHeight)
      .attr('fill', theme.surfaceMuted ?? '#f3f4f6')
      .attr('pointer-events', 'none')
      .attr('display', 'none');

    // Dependencies, under the bars.
    const links = svg.append('g').attr('class', 'dependencies').attr('pointer-events', 'none');
    arrows = [];
    rows.forEach((row, i) => {
      if (row.kind !== 'task') return;
      for (const name of row.task.dependsOn) {
        const j = rowAt.get(name);
        const other = j === undefined ? undefined : rows[j];
        if (j === undefined || !other || other.kind !== 'task') continue;
        const from = {
          x: other.task.milestone ? x(other.task.start) + half * 0.9 : x(other.task.end + 1),
          y: centre(j),
        };
        const to = {
          x: row.task.milestone ? x(row.task.start) - half * 0.9 : x(row.task.start),
          y: centre(i),
        };
        const el = links
          .append('path')
          .attr('d', dependencyPath(from, to, layout.rowHeight))
          .attr('fill', 'none')
          .attr('stroke', muted)
          .attr('stroke-dasharray', '3 3')
          .attr('marker-end', `url(#${arrowId})`);
        // dependencies wipe in left → right once both their bars are in
        motion(el, 'link', { o: 'left', i: Math.max(i, j), d: 420 });
        arrows.push({ from: other.task, to: row.task, el });
      }
    });

    taskEls = [];
    tableRows = [];
    rows.forEach((row, i) => {
      const y = centre(i);
      const onEnter = (): void => {
        hoverKey = row.key;
        applyHover();
      };
      const onLeaveRow = (): void => {
        hoverKey = null;
        applyHover();
      };

      // Table row.
      if (tableHost) {
        const el = tableHost
          .append('div')
          .attr('class', 'gantt-row')
          .style('grid-template-columns', layout.gridTemplate)
          .style('height', `${layout.rowHeight}px`)
          .style('border-bottom', `1px solid ${borderSoft}`)
          .style('cursor', 'pointer')
          .on('mouseenter', onEnter)
          .on('mouseleave', onLeaveRow)
          .on('click', () => (row.kind === 'group' ? toggleGroup(row.group.name) : traceTask(row.task.id)));
        for (const column of layout.columns) fillCell(el, column, row, model, grouped, collapsed, theme);
        // table rows rise in top → bottom, alongside their bars
        motion(el, 'row', { i, d: 600 });
        tableRows.push({ row, el });
      }

      // Timeline row.
      const g = svg.append('g').style('cursor', 'pointer').style('transition', 'opacity 0.15s ease');
      g.append('rect').attr('x', 0).attr('y', i * layout.rowHeight).attr('width', layout.timelineWidth).attr('height', layout.rowHeight).attr('fill', 'transparent').on('mouseenter', onEnter).on('mouseleave', onLeaveRow);

      if (row.kind === 'group') {
        const group = row.group;
        const shut = collapsed.has(group.name);
        const x0 = x(group.start);
        const x1 = x(group.end + 1);
        g.on('click', (event: MouseEvent) => {
          event.stopPropagation();
          toggleGroup(group.name);
        });
        if (shut) {
          const summary = g.append('rect').attr('x', x0).attr('y', y - 3).attr('width', Math.max(2, x1 - x0)).attr('height', 6).attr('rx', 3).attr('fill', colorFor(group.name)).attr('opacity', 0.7);
          motion(summary, 'bar', { o: 'left', i, key: row.key });
          nameBeside(g, group.name.toUpperCase(), x0, x1, y, muted, layout.timelineWidth);
          motion(g.selectAll<SVGTextElement, unknown>(':scope > text'), 'label', { i });
        } else {
          g.append('text')
            .attr('x', Math.max(2, x0))
            .attr('y', y)
            .attr('dy', '0.35em')
            .attr('font-size', 10)
            .attr('font-weight', 600)
            .attr('letter-spacing', 0.8)
            .attr('fill', muted)
            .text(clipLabel(group.name.toUpperCase(), 40));
          motion(g.selectAll<SVGTextElement, unknown>(':scope > text'), 'label', { i, d: 600 });
        }
        return;
      }

      const task = row.task;
      const colour = colorFor(task.group);
      const x0 = x(task.start);
      const x1 = x(task.end + 1);
      const mark = g.append('g').attr('class', 'mark');
      const hover = (event: MouseEvent): void => {
        hoverKey = row.key;
        applyHover();
        onHover?.({ task, event });
      };
      mark
        .on('mouseenter', hover)
        .on('mousemove', (event: MouseEvent) => onHover?.({ task, event }))
        .on('mouseleave', () => {
          onLeaveRow();
          onLeave?.();
        })
        .on('click', (event: MouseEvent) => {
          event.stopPropagation();
          traceTask(task.id);
        });

      if (task.milestone) {
        const r = half * 0.9;
        mark.append('path').attr('class', 'shape').attr('d', `M${x0} ${y - r}L${x0 + r} ${y}L${x0} ${y + r}L${x0 - r} ${y}Z`).attr('fill', colour).attr('stroke', 'none').attr('stroke-width', 1.5);
        nameBeside(g, task.name, x0 - r, x0 + r, y, muted, layout.timelineWidth);
      } else {
        const w = Math.max(3, x1 - x0);
        mark.append('rect').attr('class', 'shape').attr('x', x0).attr('y', y - half).attr('width', w).attr('height', layout.barHeight).attr('rx', 4).attr('fill', colour).attr('opacity', task.progress === null ? 1 : 0.4);
        if (task.progress !== null && task.progress > 0) {
          mark.append('rect').attr('x', x0).attr('y', y - half).attr('width', Math.max(4, w * task.progress)).attr('height', layout.barHeight).attr('rx', 4).attr('fill', colour);
        }
        mark.append('rect').attr('class', 'ring').attr('x', x0 - 1.5).attr('y', y - half - 1.5).attr('width', w + 3).attr('height', layout.barHeight + 3).attr('rx', 5).attr('fill', 'none').attr('stroke', theme.text).attr('stroke-width', 1.5).attr('display', 'none');
        nameBeside(g, task.name, x0, x0 + w, y, muted, layout.timelineWidth);
      }
      // a task grows from its start date, a milestone pops; the rows go top → bottom, names rise after
      if (task.milestone) motion(mark, 'pop', { i, key: row.key });
      else motion(mark, 'bar', { o: 'left', i, key: row.key });
      motion(g.selectAll<SVGTextElement, unknown>(':scope > text'), 'label', { i });
      taskEls.push({ task, el: g });
    });

    if (today >= scale!.minDay && today <= scale!.lastDay) {
      const todayLine = svg
        .append('line')
        .attr('class', 'today')
        .attr('x1', x(today))
        .attr('x2', x(today))
        .attr('y1', 0)
        .attr('y2', plotHeight)
        .attr('stroke', theme.primary)
        .attr('stroke-width', 1.5)
        .attr('pointer-events', 'none');
      motion(todayLine, 'draw', { d: 200, dur: 600 });
    }
    apply();

  }

  function applyHover(): void {
    const index = rows.findIndex((r) => r.key === hoverKey);
    hoverBand?.attr('display', index < 0 ? 'none' : null).attr('y', Math.max(0, index) * layout.rowHeight);
    for (const { row, el } of tableRows) {
      el.style('background', row.key === hoverKey ? (theme.surfaceMuted ?? '#f3f4f6') : 'transparent');
    }
  }

  function apply(): void {
    const keep = chain();
    for (const { task, el } of taskEls) {
      const out = !!keep && !keep.has(task.id);
      el.attr('opacity', out ? DIM_BAR : 1);
      el.select('.ring').attr('display', selectedId === task.id && !task.milestone ? null : 'none');
      el.select('.shape').attr('stroke', selectedId === task.id && task.milestone ? theme.text : 'none');
    }
    for (const { from, to, el } of arrows) {
      el.attr('opacity', keep && !(keep.has(from.id) && keep.has(to.id)) ? 0.15 : 0.9);
    }
    for (const { row, el } of tableRows) {
      el.style('opacity', row.kind === 'task' && keep && !keep.has(row.task.id) ? DIM_ROW : 1);
    }
    applyHover();
  }

  build();
}

/** A row's cells in the table. */
function fillCell(
  rowEl: Selection<HTMLDivElement, unknown, null, undefined>,
  column: GanttColumn,
  row: GanttRow,
  model: GanttModel,
  grouped: boolean,
  collapsed: ReadonlySet<string>,
  theme: WidgetTheme,
): void {
  const cell = rowEl
    .append('span')
    .attr('class', 'gantt-cell')
    .style('justify-content', column.align === 'right' ? 'flex-end' : column.align === 'center' ? 'center' : 'flex-start');

  if (row.kind === 'group') {
    if (column.key !== 'task') return;
    cell.style('font-weight', 600);
    const open = !collapsed.has(row.group.name);
    cell
      .append('svg')
      .attr('width', 14)
      .attr('height', 14)
      .attr('viewBox', '0 0 14 14')
      .style('flex', 'none')
      .style('transform', open ? 'rotate(0deg)' : 'rotate(-90deg)')
      .style('transition', 'transform 0.15s ease')
      .append('path')
      .attr('d', 'M3.5 5.5L7 9l3.5-3.5')
      .attr('fill', 'none')
      .attr('stroke', 'currentColor')
      .attr('stroke-width', 1.5)
      .attr('stroke-linecap', 'round')
      .attr('stroke-linejoin', 'round');
    cell.append('span').attr('class', 'gantt-clip').attr('title', row.group.name).text(row.group.name);
    return;
  }

  const task = row.task;
  const weak = (): void => {
    cell.style('color', theme.textMuted);
  };
  switch (column.key) {
    case 'index':
      weak();
      cell.text(model.tasks.indexOf(task) + 1);
      break;
    case 'task':
      cell
        .append('span')
        .attr('class', 'gantt-clip')
        .attr('title', task.name)
        .style('padding-left', grouped ? '18px' : '0px')
        .text(task.milestone ? `${MILESTONE_MARK} ${task.name}` : task.name);
      break;
    case 'assignee':
      if (task.assignee) {
        cell
          .append('span')
          .attr('class', 'gantt-avatar')
          .attr('title', task.assignee)
          .style('color', theme.primary)
          .style('background', hexWithAlpha(theme.primary, 15))
          .text(task.assignee.charAt(0).toUpperCase());
      }
      break;
    case 'effort':
      weak();
      cell.text(task.effort === null ? '' : `${task.effort}h`);
      break;
    case 'start':
      weak();
      cell.text(formatDay(task.start));
      break;
    default:
      weak();
      cell.text(formatDuration(task.start, task.end, task.milestone));
  }
}

/** A name beside a bar — to its right when it fits, else to its left, else none. */
function nameBeside(g: G | Selection<SVGGElement, unknown, null, undefined>, name: string, left: number, right: number, y: number, fill: string, room: number): void {
  const text = clipLabel(name, 32);
  const w = text.length * GLYPH;
  let x: number;
  let anchor: 'start' | 'end' = 'start';
  if (right + 6 + w <= room) x = right + 6;
  else if (left - 6 - w >= 0) {
    x = left - 6;
    anchor = 'end';
  } else return;
  g.append('text').attr('x', x).attr('y', y).attr('dy', '0.35em').attr('text-anchor', anchor).attr('font-size', 11).attr('fill', fill).attr('pointer-events', 'none').text(text);
}

/** The months along the top and the badge on today. */
function drawMonthHeader(g: G, scale: GanttScale, width: number, today: number, theme: WidgetTheme, border: string): void {
  const months = monthStarts(scale.minDay, scale.lastDay);
  const here = scale.x(today);
  const visible = today >= scale.minDay && today <= scale.lastDay;
  // A month's name steps aside when today's badge would sit on it.
  const place = (x0: number, x1: number): { x: number; anchor: 'start' | 'middle' | 'end' } => {
    const middle = (x0 + x1) / 2;
    if (!visible || Math.abs(middle - here) > 55) return { x: middle, anchor: 'middle' };
    if (here + 26 + 60 <= x1) return { x: here + 26, anchor: 'start' };
    return { x: here - 26, anchor: 'end' };
  };
  months.forEach((day, i) => {
    const x0 = Math.max(0, scale.x(day));
    const next = months[i + 1];
    const x1 = Math.min(width, next === undefined ? width : scale.x(next));
    if (x1 - x0 < 50) return;
    if (scale.x(day) > 0) g.append('line').attr('x1', x0).attr('x2', x0).attr('y1', 0).attr('y2', HEADER_HEIGHT).attr('stroke', border).attr('stroke-opacity', 0.6);
    const at = place(x0, x1);
    g.append('text').attr('x', at.x).attr('y', HEADER_HEIGHT / 2 - 2).attr('dy', '0.35em').attr('text-anchor', at.anchor).attr('font-size', 11).attr('fill', theme.textMuted).text(formatMonth(day));
  });
  if (!visible) return;
  g.append('rect').attr('x', here - 20).attr('y', HEADER_HEIGHT - 16).attr('width', 40).attr('height', 16).attr('rx', 3).attr('fill', theme.primary);
  g.append('text').attr('x', here).attr('y', HEADER_HEIGHT - 8).attr('dy', '0.35em').attr('text-anchor', 'middle').attr('font-size', 10).attr('font-weight', 600).attr('fill', '#ffffff').text('Today');
}

