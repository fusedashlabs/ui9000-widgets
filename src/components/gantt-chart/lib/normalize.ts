import type {
  GanttFusePayload,
  GanttGraphPayload,
  GanttGroup,
  GanttInput,
  GanttLabels,
  GanttModel,
  GanttTask,
  GanttTaskDatum,
} from './types.js';

export const DAY_MS = 86_400_000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/** Past this many tasks the chart keeps the first ones. */
export const MAX_GANTT_TASKS = 500;

export const DEFAULT_LABELS: GanttLabels = {
  task: 'Task name',
  start: 'Start',
  end: 'End',
  group: 'Phase',
  dependsOn: 'Depends on',
  assignee: 'Assignee',
  progress: 'Progress',
  effort: 'Effort',
};

/** Whole days since 1970-01-01 (UTC) for a date, or null when it is not one. */
export function toDay(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value as string | number);
  if (!Number.isFinite(date.getTime())) return null;
  // `2026-11-06` reads as UTC midnight; "Nov 6, 2026" as local midnight, which
  // is the day before in UTC when the zone is ahead of it.
  if (typeof value === 'string' && !ISO_DATE.test(value.trim())) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
  }
  return Math.floor(date.getTime() / DAY_MS);
}

const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const splitNames = (value: unknown): string[] =>
  (Array.isArray(value) ? value.map(String) : String(value ?? '').split(/[,;]/))
    .map((name) => name.trim())
    .filter(Boolean);

interface RawTask {
  name: string;
  group: string | null;
  start: unknown;
  end: unknown;
  progress: unknown;
  dependsOn: unknown;
  assignee: unknown;
  effort: unknown;
}

function buildModel(
  raws: RawTask[],
  grouped: boolean,
  labels: GanttLabels,
  colors: string[],
  columns: { assignee: boolean; effort: boolean },
): GanttModel {
  const tasks: GanttTask[] = [];
  raws.slice(0, MAX_GANTT_TASKS * 4).forEach((raw, index) => {
    const name = raw.name.trim();
    const start = toDay(raw.start);
    if (!name || start === null) return;
    const end = toDay(raw.end);
    const progress = toNumber(raw.progress);
    tasks.push({
      id: `${name}\0${index}`,
      name,
      group: grouped ? raw.group?.trim() || 'Other' : '',
      start,
      end: end === null ? start : Math.max(start, end),
      milestone: end === null,
      progress: progress === null ? null : Math.max(0, Math.min(1, progress > 1 ? progress / 100 : progress)),
      dependsOn: splitNames(raw.dependsOn),
      assignee: String(raw.assignee ?? ''),
      effort: toNumber(raw.effort),
    });
  });
  const kept = tasks.slice(0, MAX_GANTT_TASKS);

  const byGroup = new Map<string, GanttTask[]>();
  if (grouped) {
    for (const task of kept) byGroup.set(task.group, [...(byGroup.get(task.group) ?? []), task]);
  }
  const groups: GanttGroup[] = [...byGroup].map(([name, list]) => ({
    name,
    tasks: list,
    start: Math.min(...list.map((t) => t.start)),
    end: Math.max(...list.map((t) => t.end)),
  }));

  return {
    tasks: kept,
    groups,
    hasAssignee: columns.assignee,
    hasEffort: columns.effort,
    labels,
    colors,
  };
}

function emptyModel(labels: GanttLabels = DEFAULT_LABELS): GanttModel {
  return { tasks: [], groups: [], hasAssignee: false, hasEffort: false, labels, colors: [] };
}

function normalizeFuse(payload: GanttFusePayload): GanttModel {
  const rows = payload.data ?? [];
  const [taskKey = '', startKey = '', endKey = '', dependsKey = '', assigneeKey = ''] = payload.xAxe ?? [];
  const [progressKey = '', effortKey = ''] = payload.yAxe ?? [];
  const groupKey = (Array.isArray(payload.groupBy) ? payload.groupBy[0] : payload.groupBy) ?? '';
  const details = payload.axisDetails ?? undefined;
  const label = (key: string, fallback: string) => (key && details?.[key]?.label) || fallback;
  const labels: GanttLabels = {
    task: label(taskKey, DEFAULT_LABELS.task),
    start: label(startKey, DEFAULT_LABELS.start),
    end: label(endKey, DEFAULT_LABELS.end),
    group: label(groupKey, DEFAULT_LABELS.group),
    dependsOn: label(dependsKey, DEFAULT_LABELS.dependsOn),
    assignee: label(assigneeKey, DEFAULT_LABELS.assignee),
    progress: label(progressKey, DEFAULT_LABELS.progress),
    effort: label(effortKey, DEFAULT_LABELS.effort),
  };
  if (!rows.length || !taskKey || !startKey) return emptyModel(labels);

  const custom = payload.palette?.customColors ?? undefined;
  const raws = rows.map((row) => ({
    name: String(row[taskKey] ?? ''),
    group: groupKey ? String(row[groupKey] ?? '') : null,
    start: row[startKey],
    end: endKey ? row[endKey] : null,
    progress: progressKey ? row[progressKey] : null,
    dependsOn: dependsKey ? row[dependsKey] : '',
    assignee: assigneeKey ? row[assigneeKey] : '',
    effort: effortKey ? row[effortKey] : null,
  }));
  return buildModel(raws, !!groupKey, labels, custom?.length ? custom.map((c) => c.hex) : [], {
    assignee: !!assigneeKey,
    effort: !!effortKey,
  });
}

function normalizeTasks(tasks: GanttTaskDatum[], overrides: Partial<GanttLabels> = {}): GanttModel {
  const labels = { ...DEFAULT_LABELS, ...overrides };
  const grouped = tasks.some((task) => !!task.group);
  const raws = tasks.map((task) => ({
    name: String(task.name ?? ''),
    group: task.group ?? null,
    start: task.start,
    end: task.end ?? null,
    progress: task.progress ?? null,
    dependsOn: task.dependsOn ?? '',
    assignee: task.assignee ?? '',
    effort: task.effort ?? null,
  }));
  return buildModel(raws, grouped, labels, [], {
    assignee: tasks.some((task) => !!task.assignee),
    effort: tasks.some((task) => task.effort !== undefined && task.effort !== null),
  });
}

/** Normalize FuseDash widget or chat payloads into a Gantt model. */
export function normalizeGanttData(input: GanttInput | null | undefined): GanttModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeTasks(input);
  if ('tasks' in input && Array.isArray(input.tasks)) {
    return normalizeTasks((input as GanttGraphPayload).tasks, (input as GanttGraphPayload).labels);
  }
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input as GanttFusePayload);
  return emptyModel();
}
