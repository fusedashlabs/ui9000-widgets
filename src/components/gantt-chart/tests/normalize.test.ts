import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/gantt.default.json';
import minimal from '../../../stories/fixtures/gantt.minimal.json';
import { normalizeGanttData, toDay, type GanttFusePayload } from '../lib/index.js';

const fuse = fixture as unknown as GanttFusePayload;

describe('normalizeGanttData', () => {
  it('reads a FuseDash payload: tasks, phases, labels and the optional columns', () => {
    const model = normalizeGanttData(fuse);
    expect(model.tasks).toHaveLength(18);
    expect(model.groups.map((g) => g.name)).toEqual(['Research', 'Design', 'Development', 'Testing', 'Launch']);
    expect(model.hasAssignee).toBe(true);
    expect(model.hasEffort).toBe(true);
    expect(model.labels.task).toBe('Task name');
    expect(model.labels.effort).toBe('Effort hours');
  });

  it('makes a task with no end a milestone on its start, and reads progress as a share', () => {
    const model = normalizeGanttData(fuse);
    const signOff = model.tasks.find((t) => t.name === 'Research sign-off')!;
    expect(signOff.milestone).toBe(true);
    expect(signOff.end).toBe(signOff.start);
    expect(signOff.dependsOn).toEqual(['Customer interviews', 'Competitor analysis']);
    expect(model.tasks.find((t) => t.name === 'Wireframes')!.progress).toBeCloseTo(1);
    expect(model.tasks.find((t) => t.name === 'Launch day')!.progress).toBe(0);
  });

  it('spans each phase from its first start to its last end', () => {
    const model = normalizeGanttData(fuse);
    const research = model.groups[0]!;
    expect(research.start).toBe(Math.min(...research.tasks.map((t) => t.start)));
    expect(research.end).toBe(Math.max(...research.tasks.map((t) => t.end)));
  });

  it('works with only a task, a start and an end', () => {
    const model = normalizeGanttData(minimal as unknown as GanttFusePayload);
    expect(model.groups).toEqual([]);
    expect(model.hasAssignee).toBe(false);
    expect(model.tasks).toHaveLength(18);
  });

  it('takes tasks as a list or under `tasks`, with dependencies as a list or a string', () => {
    const tasks = [
      { name: 'a', start: '2026-11-30', end: '2026-12-02', progress: 50 },
      { name: 'b', start: '2026-12-03', dependsOn: 'a; c', group: 'Ship' },
    ];
    for (const input of [tasks, { tasks }]) {
      const model = normalizeGanttData(input);
      expect(model.tasks.map((t) => t.name)).toEqual(['a', 'b']);
      expect(model.tasks[0]!.progress).toBe(0.5);
      expect(model.tasks[1]!.dependsOn).toEqual(['a', 'c']);
      expect(model.groups.map((g) => g.name)).toEqual(['Other', 'Ship']);
    }
  });

  it('drops rows with no name or no usable start, and ends no earlier than the start', () => {
    const model = normalizeGanttData([
      { name: '', start: '2026-11-30' },
      { name: 'bad', start: 'soon' },
      { name: 'late', start: '2026-12-05', end: '2026-12-01' },
    ]);
    expect(model.tasks.map((t) => t.name)).toEqual(['late']);
    expect(model.tasks[0]!.end).toBe(model.tasks[0]!.start);
  });

  it('counts days from the epoch in UTC', () => {
    expect(toDay('1970-01-02')).toBe(1);
    expect(toDay('')).toBeNull();
    expect(toDay('nope')).toBeNull();
  });

  it('reads a date written out as the day it names, whatever the time zone', () => {
    expect(toDay('Nov 6, 2026')).toBe(toDay('2026-11-06'));
    expect(toDay('2026-11-06T23:30:00Z')).toBe(toDay('2026-11-06'));
  });

  it('is empty for nothing it can draw', () => {
    expect(normalizeGanttData(null).tasks).toEqual([]);
    expect(normalizeGanttData({ data: [] }).tasks).toEqual([]);
  });
});
