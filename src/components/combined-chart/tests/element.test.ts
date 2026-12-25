// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { bubblesAndLines, linesAndBars, scatterAndHistogram } from '../../../stories/fixtures/combined.js';
import { resolveChartTarget } from '../../chart-renderer/lib/registry.js';
import type { Ui9000CombinedChart } from '../element/ui9000-combined-chart.js';
import metadata from '../metadata.json';

beforeAll(async () => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;
  await import('../element/ui9000-combined-chart.js');
});
afterEach(() => document.body.replaceChildren());

async function settle(el: Ui9000CombinedChart): Promise<ShadowRoot> {
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 60));
  await el.updateComplete;
  return el.shadowRoot as ShadowRoot;
}

async function mount(data: unknown, attributes: Record<string, string> = {}) {
  const el = document.createElement('ui9000-combined-chart') as Ui9000CombinedChart;
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  el.setAttribute('data', JSON.stringify(data));
  document.body.append(el);
  return { el, root: await settle(el) };
}
const legend = (root: ShadowRoot) => [...root.querySelectorAll('.legend-item')].map((item) => item.textContent?.trim());

describe('ui9000-combined-chart', () => {
  it('shows every layer by default and turns one off with "false"', async () => {
    const { el, root } = await mount(linesAndBars);
    expect(root.querySelectorAll('.box')).toHaveLength(12);
    el.setAttribute('show-boxes', 'false');
    await settle(el);
    expect(root.querySelectorAll('.box')).toHaveLength(0);
    expect(root.querySelectorAll('.bar')).toHaveLength(12);
  });

  it('keeps the colours of the other layers when one is turned off', async () => {
    const { el, root } = await mount(linesAndBars);
    const stroke = () => root.querySelectorAll('.line')[root.querySelectorAll('.line').length - 1].getAttribute('stroke');
    const before = stroke();
    el.showBars = false;
    await settle(el);
    expect(stroke()).toBe(before);
  });

  it('says in the legend which layer is on the right axis, while there are two', async () => {
    const { el, root } = await mount(scatterAndHistogram, { 'show-lines': 'false', 'show-areas': 'false', 'show-bubbles': 'false' });
    expect(legend(root)).toEqual(['Weekday', 'Weekend', 'Days in the year (right axis)']);
    el.showScatter = false;
    el.showAreas = true;
    await settle(el);
    expect(legend(root)).toContain('Days in the year (right axis)');
  });

  it('says in the legend what the size of a bubble means, while bubbles are shown', async () => {
    const { el, root } = await mount(bubblesAndLines);
    expect(legend(root)).toContain('Bubble size: Imports');
    el.setAttribute('show-bubbles', 'false');
    await settle(el);
    expect(legend(root)).not.toContain('Bubble size: Imports');
    expect(root.querySelectorAll('.bubble')).toHaveLength(0);
  });

  it('tells an empty payload from a chart with every layer off', async () => {
    expect((await mount({ data: [] })).root.querySelector('.empty')?.textContent).toContain('No data');
    const off = Object.fromEntries(['lines', 'areas', 'bars', 'boxes'].map((name) => [`show-${name}`, 'false']));
    const { root } = await mount(linesAndBars, off);
    expect(root.querySelector('.empty')?.textContent).toContain('Every layer is turned off');
    expect(root.querySelector('svg.plot, .chart-root svg')).toBeNull();
  });

  it('names a layer it cannot place', async () => {
    const { root } = await mount({
      xAxe: 'm',
      layers: [{ type: 'bar', field: 'v' }, { type: 'histogram', field: 'v' }],
      data: [{ m: 'a', v: 1 }],
    });
    expect(root.querySelector('.note')?.textContent).toContain('Not shown: Histogram');
  });

  it('is reached through the chart renderer', () => {
    for (const key of metadata.chartTypeKeys) expect(resolveChartTarget(key)?.tag).toBe('ui9000-combined-chart');
  });
});
