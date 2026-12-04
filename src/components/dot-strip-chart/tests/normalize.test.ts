import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/dot-strip.default.json';
import { binOf, declineRuns, dotStripShades, formatChange, layoutDotStrip, normalizeDotStripData, type DotStripFusePayload } from '../lib/index.js';
import { SEQUENTIAL_2, SEQUENTIAL_3 } from '../../../utils/chart-theme.js';

const fuse = fixture as unknown as DotStripFusePayload;

describe('normalizeDotStripData', () => {
  it('reads a FuseDash payload: a period per month, rising, falling and unchanged per period', () => {
    const model = normalizeDotStripData(fuse);
    expect(model.periods).toHaveLength(100);
    expect(model.categories).toHaveLength(20);
    expect(model.labels).toEqual({ period: 'Month', category: 'Product', change: 'Sales change' });
    expect(model.periods[0]!.label).toBe('Jan 2018');
    for (const p of model.periods) expect(p.up.length + p.down.length + p.flat.length).toBe(20);
  });

  it('stacks the biggest changes furthest from zero', () => {
    const p = normalizeDotStripData(fuse).periods[20]!;
    const ups = p.up.map((c) => c.value);
    const downs = p.down.map((c) => c.value);
    expect(ups).toEqual([...ups].sort((a, b) => a - b));
    expect(downs).toEqual([...downs].sort((a, b) => b - a));
  });

  it('sorts dated periods by time and keeps labels in data order', () => {
    const dated = normalizeDotStripData([
      { period: '2026-03-01', category: 'a', change: 1 },
      { period: '2026-01-01', category: 'a', change: -1 },
    ]);
    expect(dated.periods.map((p) => p.label)).toEqual(['Jan 2026', 'Mar 2026']);
    const labelled = normalizeDotStripData({
      changes: [
        { period: 'Q2', category: 'a', change: 1 },
        { period: 'Q1', category: 'a', change: 0 },
      ],
      labels: { category: 'Region' },
    });
    expect(labelled.periods.map((p) => p.label)).toEqual(['Q2', 'Q1']);
    expect(labelled.periods[1]!.flat).toHaveLength(1);
    expect(labelled.labels.category).toBe('Region');
  });

  it('skips rows with no period, no category or no number', () => {
    const model = normalizeDotStripData([
      { period: '', category: 'a', change: 1 },
      { period: 'Q1', category: ' ', change: 1 },
      { period: 'Q1', category: 'b', change: null },
      { period: 'Q1', category: 'c', change: 2 },
    ]);
    expect(model.categories).toEqual(['c']);
  });

  it('takes the category from groupBy when xAxe names only the period', () => {
    const model = normalizeDotStripData({
      data: [{ q: 'Q1', region: 'North', delta: 2 }],
      xAxe: ['q'],
      yAxe: ['delta'],
      groupBy: ['region'],
    });
    expect(model.categories).toEqual(['North']);
    expect(model.labels.category).toBe('region');
  });

  it('saturates the shade at a round number near the 95th percentile', () => {
    expect(normalizeDotStripData([{ period: 'a', category: 'x', change: 3 }]).scale).toBe(2.5);
    expect(normalizeDotStripData(fuse).scale).toBeGreaterThan(0);
  });

  it('is empty for nothing it can draw', () => {
    expect(normalizeDotStripData(null).periods).toEqual([]);
    expect(normalizeDotStripData({ data: [] }).periods).toEqual([]);
    expect(normalizeDotStripData({ data: [{ a: 1 }], xAxe: ['a'] }).periods).toEqual([]);
  });
});

describe('dot strip helpers', () => {
  it('bins a change into eight shades around zero', () => {
    expect([-2, -0.6, -0.3, -0.1, 0.1, 0.3, 0.6, 2].map((v) => binOf(v, 1))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('finds stretches of two periods or more where more fell than rose', () => {
    const p = (up: number, down: number) => ({
      key: '',
      label: '',
      date: null,
      up: Array.from({ length: up }, () => ({ id: '', category: '', value: 1 })),
      down: Array.from({ length: down }, () => ({ id: '', category: '', value: -1 })),
      flat: [],
    });
    expect(declineRuns([p(2, 1), p(0, 2), p(0, 2), p(3, 0), p(0, 1), p(0, 1), p(0, 1)])).toEqual([
      { from: 1, to: 2 },
      { from: 4, to: 6 },
    ]);
    expect(declineRuns([p(0, 2), p(2, 0)])).toEqual([]);
  });

  it('writes a change with its sign', () => {
    expect([0.16, -1.2, 0].map(formatChange)).toEqual(['+0.16%', '−1.20%', '0.00%']);
  });

  it('keeps the latest periods that fit a column 4px wide', () => {
    const layout = layoutDotStrip(normalizeDotStripData(fuse), 200, 300);
    expect(layout.periods.length).toBe(Math.floor((200 - 28 - 4) / 4));
    expect(layout.dropped).toBe(100 - layout.periods.length);
    expect(layout.periods.at(-1)!.label).toBe('Apr 2026');
  });

  it('shades falling on ramp 3 and rising on ramp 2, turned round in dark', () => {
    const light = dotStripShades('default', 'light');
    expect(light[0]).toBe(SEQUENTIAL_3.default[6]);
    expect(light[7]).toBe(SEQUENTIAL_2.default[6]);
    const dark = dotStripShades('palette2', 'dark');
    expect(dark[0]).toBe(SEQUENTIAL_3.palette2[0]);
    expect(dark[7]).toBe(SEQUENTIAL_2.palette2[0]);
  });
});
