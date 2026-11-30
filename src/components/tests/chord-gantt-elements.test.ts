// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

import chordFlow from '../../stories/fixtures/chord-flow.default.json';
import chordNetwork from '../../stories/fixtures/chord-network.default.json';
import gantt from '../../stories/fixtures/gantt.default.json';

beforeAll(async () => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;

  await Promise.all([
    import('../chord-flow-chart/element/ui9000-chord-flow-chart.js'),
    import('../chord-network-chart/element/ui9000-chord-network-chart.js'),
    import('../gantt-chart/element/ui9000-gantt-chart.js'),
  ]);
});

type Shadowed = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<unknown> };

const flush = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(tag: string, data: unknown, attributes: Record<string, string> = {}): Promise<Shadowed> {
  const el = document.createElement(tag) as Shadowed;
  el.style.width = '800px';
  el.style.height = '480px';
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  el.setAttribute('data', JSON.stringify(data));
  document.body.append(el);
  await el.updateComplete;
  await flush();
  await el.updateComplete;
  return el;
}

const CASES = [
  { tag: 'ui9000-chord-flow-chart', data: chordFlow, plot: '.ribbons path', legend: 2 },
  { tag: 'ui9000-chord-network-chart', data: chordNetwork, plot: '.lines path', legend: 6 },
  { tag: 'ui9000-gantt-chart', data: gantt, plot: '.gantt-plot', legend: 5, attributes: { today: '2026-11-30' } },
] as const;

describe.each(CASES)('$tag', ({ tag, data, plot, legend, ...rest }) => {
  const attributes = 'attributes' in rest ? rest.attributes : {};

  it('draws its plot and a legend entry for each colour from the data attribute', async () => {
    const el = await mount(tag, data, attributes);
    expect(el.shadowRoot.querySelectorAll(plot).length).toBeGreaterThan(0);
    expect(el.shadowRoot.querySelectorAll('.legend-item')).toHaveLength(legend);
    expect(el.shadowRoot.querySelector('.empty')).toBeNull();
    el.remove();
  });

  it('hides the legend with show-legend off', async () => {
    const el = await mount(tag, data, attributes);
    (el as unknown as { showLegend: boolean }).showLegend = false;
    await el.updateComplete;
    expect(el.shadowRoot.querySelectorAll('.legend-item')).toHaveLength(0);
    el.remove();
  });

  it('says there is no data for an empty payload', async () => {
    const el = await mount(tag, []);
    expect(el.shadowRoot.querySelector('.empty')).not.toBeNull();
    expect(el.shadowRoot.querySelectorAll(plot)).toHaveLength(0);
    el.remove();
  });
});
