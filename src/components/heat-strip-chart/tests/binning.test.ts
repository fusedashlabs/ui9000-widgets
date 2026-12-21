import { describe, expect, it } from 'vitest';

import { MAX_CELLS, binStep, normalizeHeatStripData } from '../lib/index.js';
import { registerHeatStripChart, type Ui9000HeatStripChart } from '../index.js';

describe('heat strip binning', () => {
  it('leaves values that are already on a grid as they came', () => {
    expect(binStep([100, 110, 120, 130, 150])).toBe(0);
    const model = normalizeHeatStripData([
      { category: 'a', value: 100, count: 2 },
      { category: 'a', value: 110, count: 3 },
    ]);
    expect(model.step).toBe(10);
  });

  it('snaps raw decimals onto round steps, summing the counts, so cells stay readable', () => {
    const records = Array.from({ length: 400 }, (_, i) => ({ category: i % 2 ? 'a' : 'b', value: 1 + i * 0.00731 }));
    const model = normalizeHeatStripData(records);
    const cells = (model.max - model.min) / model.step + 1;
    expect(cells).toBeLessThanOrEqual(MAX_CELLS);
    const total = model.rows.reduce((sum, r) => sum + r.total, 0);
    expect(total).toBe(400);
  });

  it('does not collapse the cells when two samples nearly coincide', () => {
    const model = normalizeHeatStripData([
      { category: 'a', value: 1 },
      { category: 'a', value: 1.0000001 },
      { category: 'a', value: 90 },
    ]);
    expect(model.step).toBeGreaterThan(0.1);
  });
});

describe('heat strip toggles', () => {
  it('turn off with the attribute value "false"', () => {
    registerHeatStripChart();
    const el = document.createElement('ui9000-heat-strip-chart') as Ui9000HeatStripChart;
    el.setAttribute('show-legend', 'false');
    el.setAttribute('show-tooltip', 'false');
    expect([el.showLegend, el.showTooltip]).toEqual([false, false]);
    const on = document.createElement('ui9000-heat-strip-chart') as Ui9000HeatStripChart;
    expect([on.showLegend, on.showTooltip]).toEqual([true, true]);
  });
});
