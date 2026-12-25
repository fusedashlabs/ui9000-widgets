// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

import areaFixture from '../../stories/fixtures/area.fusedash.json';
import areaGroupedFixture from '../../stories/fixtures/area-grouped-bar.fusedash.json';
import { linesAndBars, scatterAndHistogram } from '../../stories/fixtures/combined.js';
import bubbleFixture from '../../stories/fixtures/bubble.fusedash.json';
import histogramFixture from '../../stories/fixtures/histogram.fusedash.json';
import lineFixture from '../../stories/fixtures/line.fusedash.json';
import lolliFixture from '../../stories/fixtures/lollipop.fusedash.json';
import scatterFixture from '../../stories/fixtures/scatter.fusedash.json';
import waterfallFixture from '../../stories/fixtures/waterfall.fusedash.json';
import violinFixture from '../../stories/fixtures/violin.fusedash.json';
import boxFixture from '../../stories/fixtures/boxplot.fusedash.json';

beforeAll(async () => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;

  await Promise.all([
    import('../area-chart/element/ui9000-area-chart.js'),
    import('../area-grouped-bar-chart/element/ui9000-area-grouped-bar-chart.js'),
    import('../bubble-chart/element/ui9000-bubble-chart.js'),
    import('../combined-chart/element/ui9000-combined-chart.js'),
    import('../histogram-chart/element/ui9000-histogram-chart.js'),
    import('../line-chart/element/ui9000-line-chart.js'),
    import('../lollipop/element/ui9000-lollipop.js'),
    import('../scatter-plot-chart/element/ui9000-scatter-plot.js'),
    import('../waterfall-chart/element/ui9000-waterfall-chart.js'),
    import('../violin-chart/element/ui9000-violin-chart.js'),
    import('../box-plot-chart/element/ui9000-box-plot-chart.js'),
  ]);
});

type Shadowed = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<unknown> };

const flush = () => new Promise((resolve) => setTimeout(resolve, 60));

async function mount(tag: string, data: unknown): Promise<Shadowed> {
  const el = document.createElement(tag) as Shadowed;
  el.style.width = '640px';
  el.style.height = '360px';
  el.setAttribute('data', JSON.stringify(data));
  document.body.append(el);
  await el.updateComplete;
  await flush();
  await el.updateComplete;
  return el;
}

/** The fill and font size every tick label of one axis is painted with. */
function ink(root: ShadowRoot, axis: '.x-axis' | '.y-axis'): string[] {
  const texts = [...root.querySelectorAll(`${axis} .tick text`)];
  return [...new Set(texts.map((t) => `${t.getAttribute('fill')}|${t.getAttribute('font-size')}`))];
}

/** Charts that draw their axes with d3-axis ticks. Step line draws its own, with the same ink on both. */
const CHARTS = [
  ['ui9000-area-chart', areaFixture],
  ['ui9000-area-grouped-bar-chart', areaGroupedFixture],
  ['ui9000-bubble-chart', bubbleFixture],
  ['ui9000-combined-chart', linesAndBars],
  ['ui9000-combined-chart', scatterAndHistogram],
  ['ui9000-histogram-chart', histogramFixture],
  ['ui9000-line-chart', lineFixture],
  ['ui9000-lollipop', lolliFixture],
  ['ui9000-scatter-plot', scatterFixture],
  ['ui9000-waterfall-chart', waterfallFixture],
  ['ui9000-violin-chart', violinFixture],
  ['ui9000-box-plot-chart', boxFixture],
] as const;

describe.each(CHARTS)('%s', (tag, data) => {
  it('paints the X axis labels in the same colour and size as the Y axis labels', async () => {
    const el = await mount(tag, data);
    const x = ink(el.shadowRoot, '.x-axis');
    const y = ink(el.shadowRoot, '.y-axis');
    expect(x.length, `${tag} x`).toBeGreaterThan(0);
    expect(y.length, `${tag} y`).toBeGreaterThan(0);
    expect(x, `${tag} x vs y`).toEqual(y);
    el.remove();
  });
});
