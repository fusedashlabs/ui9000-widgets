import { describe, expect, it } from 'vitest';

import { registerArcDiagramChart, type Ui9000ArcDiagramChart } from '../index.js';

describe('arc diagram toggles', () => {
  it('turn off with the attribute value "false", as ui9000-chart-renderer sets them', () => {
    registerArcDiagramChart();
    const el = document.createElement('ui9000-arc-diagram-chart') as Ui9000ArcDiagramChart;
    el.setAttribute('show-legend', 'false');
    el.setAttribute('show-tooltip', 'false');
    el.setAttribute('show-controls', 'false');
    expect(el.showLegend).toBe(false);
    expect(el.showTooltip).toBe(false);
    expect(el.showControls).toBe(false);
  });

  it('stay on by default and with a bare attribute', () => {
    registerArcDiagramChart();
    const el = document.createElement('ui9000-arc-diagram-chart') as Ui9000ArcDiagramChart;
    expect([el.showLegend, el.showTooltip, el.showControls]).toEqual([true, true, true]);
    el.setAttribute('show-legend', '');
    expect(el.showLegend).toBe(true);
  });
});
