import { DAY_MS } from './normalize.js';
import type { GanttGroup, GanttModel, GanttTask } from './types.js';

export const HEADER_HEIGHT = 30;
/** Width from which the table appears, and from which it shows every column. */
const TABLE_FROM = 600;
const FULL_TABLE_FROM = 1000;

export type GanttColumnKey = 'index' | 'task' | 'assignee' | 'effort' | 'start' | 'duration';

export interface GanttColumn {
  key: GanttColumnKey;
  label: string;
  /** Pixels, or null for the column that takes what is left. */
  width: number | null;
  align: 'left' | 'center' | 'right';
}

export type GanttRow =
  | { kind: 'group'; key: string; group: GanttGroup }
  | { kind: 'task'; key: string; task: GanttTask };

export interface GanttScale {
  minDay: number;
  lastDay: number;
  pxPerDay: number;
  x: (day: number) => number;
}

export interface GanttLayout {
  columns: GanttColumn[];
  /** Pixels the table takes; 0 when it is left out. */
  tableWidth: number;
  gridTemplate: string;
  rowHeight: number;
  barHeight: number;
  timelineWidth: number;
  scale: GanttScale | null;
}

export function ganttColumns(model: GanttModel, width: number): GanttColumn[] {
  if (width < TABLE_FROM) return [];
  const { labels } = model;
  if (width >= FULL_TABLE_FROM) {
    return [
      { key: 'index', label: '#', width: 22, align: 'center' },
      { key: 'task', label: labels.task, width: null, align: 'left' },
      ...(model.hasAssignee ? [{ key: 'assignee', label: labels.assignee, width: 64, align: 'center' } as const] : []),
      ...(model.hasEffort ? [{ key: 'effort', label: 'EH', width: 40, align: 'right' } as const] : []),
      { key: 'start', label: labels.start, width: 52, align: 'right' },
      { key: 'duration', label: 'Dur.', width: 36, align: 'right' },
    ];
  }
  return [
    { key: 'task', label: labels.task, width: null, align: 'left' },
    { key: 'start', label: labels.start, width: 50, align: 'right' },
    { key: 'duration', label: 'Dur.', width: 34, align: 'right' },
  ];
}

/** Days to pixels, with room at the right for the last bar's name. */
export function ganttScale(tasks: GanttTask[], timelineWidth: number): GanttScale | null {
  if (!tasks.length || timelineWidth <= 0) return null;
  const minDay = Math.min(...tasks.map((t) => t.start)) - 1;
  const maxDay = Math.max(...tasks.map((t) => t.end)) + 1;
  const room = timelineWidth > 320 ? Math.min(150, timelineWidth * 0.22) : 40;
  const pxPerDay = Math.max(0.5, (timelineWidth - 8 - room) / (maxDay - minDay));
  return {
    minDay,
    lastDay: minDay + (timelineWidth - 8) / pxPerDay,
    pxPerDay,
    x: (day) => 4 + (day - minDay) * pxPerDay,
  };
}

export function layoutGantt(model: GanttModel, width: number): GanttLayout {
  const columns = ganttColumns(model, width);
  const full = width >= FULL_TABLE_FROM;
  const tableWidth = columns.length ? (full ? 440 : 270) : 0;
  const rowHeight = width >= TABLE_FROM ? 32 : 26;
  const timelineWidth = Math.max(0, width - tableWidth);
  return {
    columns,
    tableWidth,
    gridTemplate: columns.map((c) => (c.width === null ? 'minmax(0, 1fr)' : `${c.width}px`)).join(' '),
    rowHeight,
    barHeight: Math.round(rowHeight * 0.5),
    timelineWidth,
    scale: ganttScale(model.tasks, timelineWidth),
  };
}

/** The rows on show: each phase's header, and its tasks unless it is collapsed. */
export function ganttRows(model: GanttModel, collapsed: ReadonlySet<string>): GanttRow[] {
  if (!model.groups.length) {
    return model.tasks.map((task) => ({ kind: 'task', key: task.id, task }));
  }
  return model.groups.flatMap((group): GanttRow[] => [
    { kind: 'group', key: `group:${group.name}`, group },
    ...(collapsed.has(group.name) ? [] : group.tasks.map((task): GanttRow => ({ kind: 'task', key: task.id, task }))),
  ]);
}

/** The task, what it waits for and what waits for it, all the way along. */
export function dependencyChain(tasks: GanttTask[], from: GanttTask): Set<string> {
  const byName = new Map(tasks.map((task) => [task.name, task]));
  const dependants = new Map<string, GanttTask[]>();
  for (const task of tasks) {
    for (const name of task.dependsOn) dependants.set(name, [...(dependants.get(name) ?? []), task]);
  }
  const chain = new Set([from.id]);
  const walk = (task: GanttTask, upstream: boolean): void => {
    const next = upstream
      ? task.dependsOn.map((name) => byName.get(name)).filter((t): t is GanttTask => !!t)
      : (dependants.get(task.name) ?? []);
    for (const other of next) {
      if (chain.has(other.id)) continue;
      chain.add(other.id);
      walk(other, upstream);
    }
  };
  walk(from, true);
  walk(from, false);
  return chain;
}


/** First day of every month from `minDay` to `lastDay`. */
export function monthStarts(minDay: number, lastDay: number): number[] {
  const out: number[] = [];
  const first = new Date(minDay * DAY_MS);
  let cursor = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  while (cursor / DAY_MS <= lastDay) {
    out.push(Math.floor(cursor / DAY_MS));
    const date = new Date(cursor);
    cursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  }
  return out;
}

/** Every Monday from `minDay` to `lastDay` (day 0, 1 January 1970, was a Thursday). */
export function mondays(minDay: number, lastDay: number): number[] {
  const out: number[] = [];
  for (let day = minDay + (((4 - (minDay % 7)) % 7) + 7) % 7; day <= lastDay; day += 7) out.push(day);
  return out;
}

/** The elbow that joins the end of a task to the start of the one that waits for it. */
export function dependencyPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  rowHeight: number,
): string {
  const down = to.y > from.y;
  const bend = from.y + (down ? rowHeight / 2 : -rowHeight / 2);
  const jog = Math.min(from.x + 8, to.x - 10);
  return `M${from.x} ${from.y}H${from.x + 8}V${bend}H${jog}V${to.y}H${to.x - 2}`;
}
