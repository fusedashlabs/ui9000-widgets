import { describe, expect, it } from 'vitest';

import { balanceTrend, countTicks, normalizeDotStripData, periodDate, topAxisMarks } from '../lib/index.js';
import { registerDotStripChart, type Ui9000DotStripChart } from '../index.js';

describe('periodDate', () => {
  it('reads milliseconds and seconds alike, and leaves small numbers as labels', () => {
    expect(periodDate(Date.UTC(2013, 2, 1))).toBe(Date.UTC(2013, 2, 1));
    expect(periodDate(Date.UTC(2013, 2, 1) / 1000)).toBe(Date.UTC(2013, 2, 1));
    expect(periodDate(2013)).toBeNull();
    expect(periodDate('Mar 2013')).not.toBeNull();
    expect(periodDate('Q1')).toBeNull();
  });

  it('labels a period given in seconds with its month, not 1970', () => {
    const model = normalizeDotStripData([{ period: Date.UTC(2013, 2, 1) / 1000, category: 'a', change: 1 }]);
    expect(model.periods[0]!.label).toBe('Mar 2013');
  });
});

describe('topAxisMarks', () => {
  const periods = Array.from({ length: 36 }, (_, i) => ({
    key: String(i),
    label: String(i),
    date: Date.UTC(2020 + Math.floor(i / 12), i % 12, 1),
    up: [],
    down: [],
    flat: [],
  }));

  it('marks the first period of each year when the periods are dates', () => {
    const marks = topAxisMarks(periods, (i) => i * 20, 800);
    expect(marks.map((m) => m.text)).toEqual(['2020', '2021', '2022']);
  });

  it('leaves out a label that would run past the edge', () => {
    const marks = topAxisMarks(periods, (i) => i * 20, 250);
    expect(marks.map((m) => m.text)).not.toContain('2022');
  });
});

describe('balanceTrend', () => {
  it('is the net per period under 24 periods, and a centred 3-period average from 24', () => {
    expect(balanceTrend([1, -1, 3])).toEqual([1, -1, 3]);
    const long = Array.from({ length: 24 }, (_, i) => (i % 2 ? 2 : 0));
    const trend = balanceTrend(long);
    expect(trend[5]).toBeCloseTo((0 + 2 + 0) / 3);
    expect(trend[0]).toBeCloseTo(1);
  });
});

describe('countTicks', () => {
  it('takes a round step that leaves 18px between ticks, up and down from 0', () => {
    expect(countTicks(20, 3, 2)).toEqual([1, 2, 3, -1, -2, 0]);
    expect(countTicks(4, 12, 0)).toEqual([5, 10, 0]);
  });
});

describe('dot strip toggles', () => {
  it('turn off with the attribute value "false"', () => {
    registerDotStripChart();
    const el = document.createElement('ui9000-dot-strip-chart') as Ui9000DotStripChart;
    el.setAttribute('show-legend', 'false');
    el.setAttribute('show-tooltip', 'false');
    expect([el.showLegend, el.showTooltip]).toEqual([false, false]);
  });
});
