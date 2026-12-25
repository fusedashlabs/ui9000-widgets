// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

import { Ui9000ChartRenderer } from '../element/ui9000-chart-renderer.js';
import lineFixture from '../../../stories/fixtures/line.fusedash.json';
import lossFixture from '../../../stories/fixtures/loss-indicator.mock.json';
import barGroupedFixture from '../../../stories/fixtures/bar-grouped.fusedash.json';
import mapFixture from '../../../stories/fixtures/map.fusedash.json';
import { resolveChartTarget } from '../lib/registry.js';

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 3000,
  intervalMs = 25,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('Timed out waiting for condition');
}

beforeAll(() => {
  class ResizeObserverStub {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as typeof ResizeObserver;
  // jsdom draws no canvas (the arc diagram paints its arcs on one): a quiet stand-in instead of its error
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
});

describe('Ui9000ChartRenderer', () => {
  it('mounts ui9000-line-chart for lineChart payload', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(lineFixture));
    host.style.width = '640px';
    host.style.height = '320px';
    document.body.appendChild(host);

    await waitFor(
      () => !!host.shadowRoot?.querySelector('.host ui9000-line-chart'),
    );

    const empty = host.shadowRoot?.querySelector('.empty');
    expect(empty instanceof HTMLElement && empty.hidden).toBe(true);
    expect(empty?.textContent ?? '').toBe('');

    host.remove();
  });

  // The widget objects show_workspace stores for these charts: field names by position, rows under `data`.
  const FLOW_ROWS = [
    { source: 'Paris', target: 'Berlin', moves: 12 },
    { source: 'Paris', target: 'Rome', moves: 5 },
    { source: 'Madrid', target: 'Berlin', moves: 7 },
  ];
  it.each([
    [
      'ui9000-chord-flow-chart',
      '.ribbons path',
      { chartType: 'chordFlowChart', name: 'chordFlowChart', xAxe: ['source'], yAxe: ['moves'], groupBy: ['target'], data: FLOW_ROWS },
    ],
    [
      'ui9000-chord-network-chart',
      '.lines path',
      { chartType: 'chordNetworkChart', name: 'chordNetworkChart', xAxe: ['source'], yAxe: ['moves'], groupBy: ['target'], data: FLOW_ROWS },
    ],
    [
      'ui9000-arc-diagram-chart',
      '.arc-overlay',
      {
        chartType: 'arcDiagramChart',
        name: 'arcDiagramChart',
        xAxe: ['source', 'target'],
        yAxe: ['moves'],
        data: FLOW_ROWS,
      },
    ],
    [
      'ui9000-gantt-chart',
      '.gantt-plot',
      {
        chartType: 'ganttChart',
        name: 'gantt-chart',
        xAxe: ['task', 'start_date', 'end_date'],
        yAxe: [],
        data: [
          { task: 'Research', start_date: '2026-11-02', end_date: '2026-11-13' },
          { task: 'Build', start_date: '2026-11-16', end_date: '2026-12-04' },
        ],
      },
    ],
    [
      'ui9000-aircraft-seat-map',
      '.plane .seat',
      { chartType: 'aircraftSeatMap', name: 'aircraft-seat-map', aircraft: 'a320', businessRows: 2, economyRows: 15 },
    ],
    [
      'ui9000-dot-strip-chart',
      '.ds-cells rect',
      {
        chartType: 'dotStripChart',
        name: 'dot-strip-chart',
        xAxe: ['month', 'product'],
        yAxe: ['change'],
        data: [
          { month: '2026-10-01', product: 'Tablet', change: 1.2 },
          { month: '2026-10-01', product: 'Webcam', change: -0.4 },
          { month: '2026-11-01', product: 'Tablet', change: -0.8 },
          { month: '2026-11-01', product: 'Webcam', change: 0 },
        ],
      },
    ],
    [
      'ui9000-heat-strip-chart',
      '.hs-cells rect',
      {
        chartType: 'heatStripChart',
        name: 'heat-strip-chart',
        xAxe: ['service', 'latency'],
        yAxe: ['requests'],
        data: [
          { service: 'search', latency: 20, requests: 300 },
          { service: 'search', latency: 30, requests: 1200 },
          { service: 'checkout', latency: 40, requests: 500 },
          { service: 'checkout', latency: 90, requests: 100 },
        ],
      },
    ],
  ])('mounts %s for the widget object show_workspace stores', async (tag, plot, widget) => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(widget));
    host.style.width = '800px';
    host.style.height = '480px';
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector(`.host ${tag}`));
    const chart = host.shadowRoot!.querySelector(tag) as HTMLElement & { updateComplete?: Promise<unknown> };
    await waitFor(() => !!chart.shadowRoot?.querySelector(plot));
    host.remove();
  });

  it('mounts ui9000-loss-indicator for a lossIndicator payload', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute(
      'data',
      JSON.stringify(lossFixture),
    );
    host.style.width = '446px';
    host.style.height = '240px';
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('.host ui9000-loss-indicator'));

    const card = host.shadowRoot?.querySelector('ui9000-loss-indicator');
    expect(card).toBeTruthy();
    await (card as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete;
    expect(card?.shadowRoot?.querySelector('.value')?.textContent).toBe('24.30%');
    expect(card?.shadowRoot?.querySelector('.trend')?.getAttribute('data-trend')).toBe('down');
    host.remove();
  });

  it('shows empty state for unsupported chart types', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify({ chartType: 'customWidget', data: [] }));
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('.empty'));

    const empty = host.shadowRoot?.querySelector('.empty');
    expect(empty?.textContent).toContain('Unsupported chart type');
    host.remove();
  });

  it('suppresses the mounted chart header when show-header is false', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(lineFixture));
    host.setAttribute('show-header', 'false');
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('.host ui9000-line-chart'));

    const chart = host.shadowRoot?.querySelector('ui9000-line-chart');
    expect(chart?.getAttribute('show-header')).toBe('false');
    expect(chart?.hasAttribute('chart-title')).toBe(false);
    host.remove();
  });

  it('keeps pasted widget JSON off the data attribute', () => {
    const host = document.createElement('ui9000-chart-renderer');
    const payload = JSON.stringify({ chartType: 'lineChart', name: 'Top', data: [] });
    host.widgetJson = payload;
    expect(host.getAttribute('data')).toBeNull();
    expect(host.widgetJson).toBe(payload);
    const serialized = document.createElement('div');
    serialized.appendChild(host);
    expect(serialized.innerHTML).not.toContain('chartType');
    host.remove();
  });

  it('keeps the plot when a later pass clears the data attribute', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    const payload = JSON.stringify(lineFixture);
    host.widgetJson = payload;
    host.setAttribute('chart-title', lineFixture.name);
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('ui9000-line-chart'));

    // Poison the mounted chart first. mountChart writes dataJson only after
    // await loadChart, so a check that the payload is still there can pass
    // on the chart that was already drawn.
    const mounted = host.shadowRoot?.querySelector('ui9000-line-chart') as HTMLElement & {
      dataJson?: string;
    };
    mounted.dataJson = '[]';
    host.setAttribute('data', '{');

    await waitFor(() => {
      const chart = host.shadowRoot?.querySelector('ui9000-line-chart') as
        | (HTMLElement & { dataJson?: string })
        | null;
      return chart?.dataJson === payload && !!chart.shadowRoot?.querySelector('.chart-root svg');
    });

    const chart = host.shadowRoot?.querySelector('ui9000-line-chart');
    expect(host.widgetJson).toBe(payload);
    expect(host.getAttribute('chart-title')).toBe(lineFixture.name);
    expect(chart?.getAttribute('chart-title')).toBe(lineFixture.name);
    expect(chart?.shadowRoot?.querySelector('.empty')).toBeNull();
    const empty = host.shadowRoot?.querySelector('.empty');
    expect(empty instanceof HTMLElement && empty.hidden).toBe(true);
    host.remove();
  });

  it('titles the mounted chart from the widget name by default', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(lineFixture));
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('.host ui9000-line-chart'));

    const chart = host.shadowRoot?.querySelector('ui9000-line-chart');
    expect(chart?.getAttribute('chart-title')).toBe(lineFixture.name);
    expect(chart?.hasAttribute('show-header')).toBe(false);
    host.remove();
  });

  it('applies bar variant attrs from chart-type override', async () => {
    const target = resolveChartTarget('barGrouped');
    expect(target?.attrs?.layout).toBe('grouped');

    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(barGroupedFixture));
    host.setAttribute('chart-type', 'barGrouped');
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('ui9000-bar-chart'));

    const bar = host.shadowRoot?.querySelector('ui9000-bar-chart');
    expect(bar?.getAttribute('layout')).toBe('grouped');
    host.remove();
  });

  it('forwards Mapbox host attrs onto ui9000-map-chart', async () => {
    const host = document.createElement('ui9000-chart-renderer');
    host.setAttribute('data', JSON.stringify(mapFixture));
    host.setAttribute('mapbox-token', 'pk.test');
    host.setAttribute('mapbox-dark-token', 'pk.dark');
    host.setAttribute('geojson-base-url', '/geojson');
    host.setAttribute('pmtiles-base-url', '/pmtiles');
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('ui9000-map-chart'));

    const map = host.shadowRoot?.querySelector('ui9000-map-chart');
    expect(map?.getAttribute('mapbox-token')).toBe('pk.test');
    expect(map?.getAttribute('mapbox-dark-token')).toBe('pk.dark');
    expect(map?.getAttribute('geojson-base-url')).toBe('/geojson');
    expect(map?.getAttribute('pmtiles-base-url')).toBe('/pmtiles');
    host.remove();
  });

  it('forwards header-variant and moves slotted actions onto the mounted chart', async () => {
    const host = document.createElement('ui9000-chart-renderer') as Ui9000ChartRenderer;
    const actions = document.createElement('button');
    actions.slot = 'actions';
    actions.textContent = 'Settings';
    host.setAttribute('data', JSON.stringify(lineFixture));
    host.setAttribute('header-variant', 'dash');
    host.append(actions);
    document.body.appendChild(host);

    await waitFor(() => !!host.shadowRoot?.querySelector('ui9000-line-chart'));

    const chart = host.shadowRoot?.querySelector('ui9000-line-chart');
    expect(chart?.getAttribute('header-variant')).toBe('dash');
    await waitFor(() => chart?.querySelector('[slot="actions"]') === actions);
    await waitFor(() => !chart?.shadowRoot?.querySelector('[part="menu-button"]'));

    host.widgetJson = JSON.stringify({ ...lineFixture, name: 'Updated title' });
    await waitFor(() => chart?.getAttribute('chart-title') === 'Updated title');
    expect(chart?.querySelector('[slot="actions"]')).toBe(actions);
    expect(host.querySelector(':scope > [slot="actions"]')).toBeNull();

    const parent = host.parentElement;
    host.remove();
    parent?.appendChild(host);
    const after = document.createElement('button');
    after.slot = 'actions';
    after.textContent = 'After';
    host.append(after);
    await waitFor(() => chart?.contains(after) === true);
    host.remove();
  });
});
