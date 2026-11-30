/** One task, as a chat payload names it. */
export interface GanttTaskDatum {
  name: string;
  /** ISO date (`2026-11-06`) or anything `Date` reads. */
  start: string | number;
  /** Last day of the task. Without it the task is a milestone on `start`. */
  end?: string | number | null;
  /** The phase the task sits in. */
  group?: string;
  /** Names of the tasks this one waits for. */
  dependsOn?: string[] | string;
  /** 0–1, or 0–100. */
  progress?: number | null;
  assignee?: string;
  /** Effort in hours. */
  effort?: number | null;
}

export interface GanttLabels {
  task: string;
  start: string;
  end: string;
  group: string;
  dependsOn: string;
  assignee: string;
  progress: string;
  effort: string;
}

/** Chat payload that already describes the tasks. */
export interface GanttGraphPayload {
  tasks: GanttTaskDatum[];
  labels?: Partial<GanttLabels>;
}

/** FuseDash widget payload (`WidgetItem`-shaped, chrome fields ignored). */
export interface GanttFusePayload {
  data: Array<Record<string, unknown>>;
  /** [task, start, end, dependsOn, assignee] — the last three are optional. */
  xAxe?: string[] | null;
  /** [progress, effort] — both optional. */
  yAxe?: string[] | null;
  /** The phase field. */
  groupBy?: string | string[] | null;
  axisDetails?: Record<string, { label?: string }> | null;
  palette?: { customColors?: Array<{ hex: string }> | null } | null;
}

export type GanttInput = GanttTaskDatum[] | GanttGraphPayload | GanttFusePayload;

export interface GanttTask {
  id: string;
  name: string;
  /** Empty without phases. */
  group: string;
  /** Days since 1970-01-01, UTC. */
  start: number;
  /** Last day, inclusive. A milestone ends where it starts. */
  end: number;
  milestone: boolean;
  /** 0–1, or null when the data has none. */
  progress: number | null;
  dependsOn: string[];
  assignee: string;
  effort: number | null;
}

export interface GanttGroup {
  name: string;
  tasks: GanttTask[];
  start: number;
  end: number;
}

export interface GanttModel {
  tasks: GanttTask[];
  /** Phases in the order the data first names them; empty without phases. */
  groups: GanttGroup[];
  /** The data names an assignee / effort column, so the full table shows it. */
  hasAssignee: boolean;
  hasEffort: boolean;
  labels: GanttLabels;
  /** Colours from the payload, when it brings its own. */
  colors: string[];
}
