import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/gantt.default.json';
import {
  dependencyChain,
  ganttRows,
  layoutGantt,
  mondays,
  monthStarts,
  normalizeGanttData,
  toDay,
  type GanttFusePayload,
} from '../lib/index.js';

const model = normalizeGanttData(fixture as unknown as GanttFusePayload);
const task = (name: string) => model.tasks.find((t) => t.name === name)!;

describe('layoutGantt', () => {
  it('leaves the table out under 600px, shows three columns, then the full table from 1000px', () => {
    expect(layoutGantt(model, 480).columns).toEqual([]);
    expect(layoutGantt(model, 480).tableWidth).toBe(0);
    expect(layoutGantt(model, 640).columns.map((c) => c.key)).toEqual(['task', 'start', 'duration']);
    expect(layoutGantt(model, 1100).columns.map((c) => c.key)).toEqual(['index', 'task', 'assignee', 'effort', 'start', 'duration']);
    expect(layoutGantt(model, 1100).tableWidth).toBe(440);
  });

  it('puts every task inside the timeline, with room for the last name', () => {
    const layout = layoutGantt(model, 800);
    const { scale } = layout;
    expect(scale).not.toBeNull();
    for (const t of model.tasks) {
      expect(scale!.x(t.start)).toBeGreaterThan(0);
      expect(scale!.x(t.end + 1)).toBeLessThan(layout.timelineWidth - 8);
    }
  });

  it('is taller per row when there is a table', () => {
    expect(layoutGantt(model, 800).rowHeight).toBe(32);
    expect(layoutGantt(model, 400).rowHeight).toBe(26);
  });
});

describe('ganttRows', () => {
  it('lists each phase and its tasks, and only the phase once it is collapsed', () => {
    expect(ganttRows(model, new Set())).toHaveLength(18 + 5);
    const rows = ganttRows(model, new Set(['Design']));
    expect(rows).toHaveLength(18 + 5 - 4);
    expect(rows.some((r) => r.kind === 'task' && r.task.group === 'Design')).toBe(false);
  });
});

describe('dependencyChain', () => {
  it('walks up to what a task waits for and down to what waits for it', () => {
    const chain = dependencyChain(model.tasks, task('Visual design'));
    const names = model.tasks.filter((t) => chain.has(t.id)).map((t) => t.name);
    expect(names).toContain('Wireframes');
    expect(names).toContain('Research sign-off');
    expect(names).toContain('Front-end build');
    expect(names).toContain('Launch day');
    expect(names).not.toContain('QA test plan');
  });
});

describe('ticks', () => {
  it('starts a month on its first day and a week on a Monday', () => {
    const from = toDay('2026-11-10')!;
    const to = toDay('2027-01-20')!;
    expect(monthStarts(from, to)).toEqual([toDay('2026-11-01'), toDay('2026-12-01'), toDay('2027-01-01')]);
    const weeks = mondays(from, to);
    expect(weeks[0]).toBe(toDay('2026-11-16'));
    expect(new Set(weeks.map((d) => new Date(d * 86_400_000).getUTCDay()))).toEqual(new Set([1]));
  });
});
