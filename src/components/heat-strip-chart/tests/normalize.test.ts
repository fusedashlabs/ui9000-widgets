import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/heat-strip.default.json';
import { SEQUENTIAL } from '../../../utils/chart-theme.js';
import {
  classBreaks,
  classColor,
  classOf,
  heatStripShades,
  layoutHeatStrip,
  normalizeHeatStripData,
  sortRows,
  tickStep,
  valueTicks,
  type HeatStripFusePayload,
} from '../lib/index.js';

const fuse = fixture as unknown as HeatStripFusePayload;

describe('normalizeHeatStripData', () => {
  it('reads a FuseDash payload: a row per service, a cell per 10 ms', () => {
    const model = normalizeHeatStripData(fuse);
    expect(model.rows).toHaveLength(24);
    expect(model.rows[0]!.name).toBe('auth-service');
    expect(model.labels).toEqual({ category: 'By service', value: 'ms', count: 'Requests' });
    expect(model.step).toBe(10);
    expect(model.min).toBe(10);
    expect(model.max).toBe(720);
    for (const r of model.rows) {
      expect(r.cells.map((c) => c.value)).toEqual([...r.cells.map((c) => c.value)].sort((a, b) => a - b));
      expect(r.min).toBe(r.cells[0]!.value);
      expect(r.max).toBe(r.cells.at(-1)!.value);
    }
  });

  it('sums duplicates and reads the median and the peak', () => {
    const model = normalizeHeatStripData([
      { category: 'a', value: 1, count: 2 },
      { category: 'a', value: 2, count: 3 },
      { category: 'a', value: 2, count: 4 },
      { category: 'a', value: 5, count: 1 },
    ]);
    const row = model.rows[0]!;
    expect(row.cells).toEqual([
      { value: 1, count: 2 },
      { value: 2, count: 7 },
      { value: 5, count: 1 },
    ]);
    expect(row.total).toBe(10);
    expect(row.median).toBe(2);
    expect(row.peak).toBe(2);
    expect(model.step).toBe(1);
    expect(model.maxCount).toBe(7);
  });

  it('counts every record once without a count field, and skips bad rows', () => {
    const model = normalizeHeatStripData({
      xAxe: ['who', 'age'],
      yAxe: [],
      data: [
        { who: 'x', age: 20 },
        { who: 'x', age: 20 },
        { who: 'x', age: 22 },
        { who: '', age: 20 },
        { who: 'y', age: 'old' },
      ],
    });
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]!.cells).toEqual([
      { value: 20, count: 2 },
      { value: 22, count: 1 },
    ]);
    expect(model.labels.count).toBe('Count');
    expect(normalizeHeatStripData([{ category: 'a', value: 1, count: null }]).rows).toHaveLength(0);
    expect(normalizeHeatStripData([{ category: 'a', value: 1, count: 0 }]).rows).toHaveLength(0);
  });

  it('takes records with labels, and gives an empty model for nothing usable', () => {
    const model = normalizeHeatStripData({
      records: [
        { category: 'Rowing', value: 24, count: 3 },
        { category: 'Swimming', value: 19 },
      ],
      labels: { category: 'Sport', value: 'Age' },
    });
    expect(model.rows.map((r) => r.name)).toEqual(['Rowing', 'Swimming']);
    expect(model.labels).toEqual({ category: 'Sport', value: 'Age', count: 'Count' });
    expect(normalizeHeatStripData(null).rows).toEqual([]);
    expect(normalizeHeatStripData({ data: [{ a: 1 }], xAxe: ['a'] }).rows).toEqual([]);
  });
});

describe('colour classes', () => {
  it('starts at 1–5 and rises roughly geometrically to the maximum', () => {
    const breaks = classBreaks(520_000);
    expect(breaks[0]).toBe(5);
    expect(breaks).toHaveLength(6);
    expect(breaks).toEqual([...breaks].sort((a, b) => a - b));
    expect(breaks.at(-1)!).toBeLessThan(520_000);
  });

  it('gives a class per count when there are few', () => {
    expect(classBreaks(4)).toEqual([1, 2, 3]);
    expect(classBreaks(1)).toEqual([]);
    expect(classOf(1, [1, 2, 3])).toBe(0);
    expect(classOf(3, [1, 2, 3])).toBe(2);
    expect(classOf(4, [1, 2, 3])).toBe(3);
  });

  it('spreads the classes over the whole ramp, palest first, turned round in dark', () => {
    const light = heatStripShades('default', 'light');
    expect(light).toEqual(SEQUENTIAL.default);
    expect(heatStripShades('default', 'dark')).toEqual([...SEQUENTIAL.default].reverse());
    const breaks = [1, 2, 3];
    expect(classColor(0, breaks, light)).toBe(light[0]);
    expect(classColor(3, breaks, light)).toBe(light[6]);
    expect(classColor(0, [], light)).toBe(light[6]);
  });
});

describe('layout', () => {
  it('sorts by name, median and widest range, keeping data order by default', () => {
    const { rows } = normalizeHeatStripData(fuse);
    expect(sortRows(rows, 'data')).toEqual(rows);
    const byName = sortRows(rows, 'name').map((r) => r.name);
    expect(byName).toEqual([...byName].sort((a, b) => a.localeCompare(b)));
    const medians = sortRows(rows, 'median').map((r) => r.median);
    expect(medians).toEqual([...medians].sort((a, b) => a - b));
    const ranges = sortRows(rows, 'range').map((r) => r.max - r.min);
    expect(ranges).toEqual([...ranges].sort((a, b) => b - a));
  });

  it('picks round tick steps, fractional ones included', () => {
    expect(tickStep(720, 600)).toBe(100);
    expect(tickStep(0.9, 400)).toBe(0.1);
    const model = normalizeHeatStripData([0.1, 0.2, 0.3, 0.4].map((value) => ({ category: 'a', value })));
    expect(valueTicks(model, 0.1)).toEqual([0.1, 0.2, 0.3, 0.4]);
  });

  it('keeps rows between 12 and 22 px and lays the cells between the label and the end values', () => {
    const model = normalizeHeatStripData(fuse);
    const roomy = layoutHeatStrip(model, model.rows, 900, 2000);
    expect(roomy.rowH).toBe(22);
    const tight = layoutHeatStrip(model, model.rows, 900, 200);
    expect(tight.rowH).toBe(12);
    expect(tight.rowsH).toBe(24 * 12);
    expect(roomy.xOf(model.min)).toBe(roomy.x0);
    expect(roomy.xOf(model.max) + roomy.cellW).toBeCloseTo(roomy.x1);
  });
});
