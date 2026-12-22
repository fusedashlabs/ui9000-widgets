import { beforeAll, describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/advanced-sankey.figma.json';

let observed: (() => void)[] = [];

beforeAll(async () => {
  // jsdom ships neither ResizeObserver nor layout; drive draws by hand and report sizes the test controls.
  class StubResizeObserver {
    constructor(private cb: () => void) {
      observed.push(cb);
    }
    observe(): void {}
    disconnect(): void {
      observed = observed.filter((c) => c !== this.cb);
    }
  }
  globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver;
  const { registerAdvancedSankeyChart } = await import('../index.js');
  registerAdvancedSankeyChart();
});

type Host = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<unknown>; editable: boolean };

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function mount(attrs: Record<string, string> = {}): Promise<Host> {
  const host = document.createElement('ui9000-advanced-sankey-chart') as Host;
  host.setAttribute('data', JSON.stringify(fixture));
  for (const [key, value] of Object.entries(attrs)) host.setAttribute(key, value);
  document.body.appendChild(host);
  await host.updateComplete;
  const root = host.shadowRoot.querySelector('.chart-root');
  Object.defineProperty(root, 'clientWidth', { value: 1000, configurable: true });
  Object.defineProperty(root, 'clientHeight', { value: 600, configurable: true });
  for (const cb of observed) cb();
  await frame();
  await host.updateComplete;
  // the header is rendered from the model the draw just set
  await frame();
  await host.updateComplete;
  return host;
}

const listen = <T>(host: Host, name: string): T[] => {
  const seen: T[] = [];
  host.addEventListener(name, (e) => seen.push((e as CustomEvent<T>).detail));
  return seen;
};

const nodes = (host: Host): number => host.shadowRoot.querySelectorAll('.chart-root .node').length;

describe('ui9000-advanced-sankey-chart', () => {
  it('draws the plot and a picker and an All filter for every column', async () => {
    const host = await mount();
    expect(host.shadowRoot.querySelector('.chart-root svg')).toBeTruthy();
    const columns = [...host.shadowRoot.querySelectorAll('.column')];
    expect(columns).toHaveLength(5);
    const first = columns[0]!;
    expect(first.querySelector('.picker select')?.textContent).toContain('Source');
    expect(first.querySelector('.filter option')?.textContent).toBe('All');
    host.remove();
  });

  it('says what the user changes: a column change, add and remove each raise an event', async () => {
    const host = await mount();
    const changes = listen<{ index: number; dimension: string }>(host, 'column-change');
    const adds = listen<{ index: number }>(host, 'column-add');
    const removes = listen<{ index: number }>(host, 'column-remove');

    const picker = host.shadowRoot.querySelectorAll<HTMLSelectElement>('.picker select')[2]!;
    picker.value = 'stage';
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    expect(changes).toEqual([{ index: 2, dimension: 'stage' }]);

    host.shadowRoot.querySelector<HTMLButtonElement>('.add')!.click();
    expect(adds).toEqual([{ index: 5 }]);

    host.shadowRoot.querySelectorAll<HTMLButtonElement>('.remove')[1]!.click();
    expect(removes).toEqual([{ index: 1 }]);
    host.remove();
  });

  it('narrows the flows to the chosen node of a column and tells the host', async () => {
    const host = await mount();
    const before = nodes(host);
    const filters = listen<{ index: number; value: string }>(host, 'column-filter');

    const filter = host.shadowRoot.querySelectorAll<HTMLSelectElement>('.filter select')[1]!;
    filter.value = 'New';
    filter.dispatchEvent(new Event('change', { bubbles: true }));
    await host.updateComplete;
    await frame();
    await host.updateComplete;

    expect(filters).toEqual([{ index: 1, value: 'New' }]);
    expect(nodes(host)).toBeLessThan(before);
    // the choices stay whole, so the viewer can go straight to another node, and the chosen one is selected
    const select = [...host.shadowRoot.querySelectorAll<HTMLSelectElement>('.filter select')][1]!;
    expect([...select.options].map((o) => o.textContent)).toEqual(['All', 'Returning', 'New']);
    expect(select.value).toBe('New');
    // the plot, though, keeps just the chosen node of that column
    const segment = [...host.shadowRoot.querySelectorAll('.chart-root .node')].filter((n) =>
      (n.getAttribute('data-id') ?? '').startsWith('c1-'),
    );
    expect(segment.map((n) => n.getAttribute('data-id'))).toEqual(['c1-new']);
    host.remove();
  });

  it('is a plain plot with editable off: no add or remove, pickers disabled', async () => {
    const host = await mount({ editable: 'false' });
    expect(host.editable).toBe(false);
    expect(host.shadowRoot.querySelector('.add')).toBeNull();
    expect(host.shadowRoot.querySelector('.remove')).toBeNull();
    expect(host.shadowRoot.querySelector<HTMLSelectElement>('.picker select')!.disabled).toBe(true);
    host.remove();
  });

  it('shows the empty state for data it cannot draw', async () => {
    const host = document.createElement('ui9000-advanced-sankey-chart') as Host;
    host.setAttribute('data', JSON.stringify([{ source: 'a', target: 'b', value: 1 }, { source: 'b', target: 'a', value: 1 }]));
    document.body.appendChild(host);
    await host.updateComplete;
    for (const cb of observed) cb();
    await frame();
    await host.updateComplete;
    expect(host.shadowRoot.querySelector('.empty')?.textContent).toContain('Circular');
    host.remove();
  });
});
