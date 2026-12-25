import { beforeAll, describe, expect, it, vi } from 'vitest';

import { applyWidgetContext, notifyHostTheme } from '../../../context/index.js';
import networkFixture from '../../../stories/fixtures/network-graph.fusedash.json';
import panelsFixture from '../../../stories/fixtures/network-graph.panels.json';

let observed: (() => void)[] = [];

beforeAll(async () => {
  class StubResizeObserver {
    constructor(private cb: () => void) {
      observed.push(cb);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {
      observed = observed.filter((c) => c !== this.cb);
    }
  }
  globalThis.ResizeObserver =
    StubResizeObserver as unknown as typeof ResizeObserver;
  await import('../element/ui9000-network-graph.js');
});

type Shadowed = HTMLElement & {
  shadowRoot: ShadowRoot;
  updateComplete: Promise<unknown>;
  showLegend: boolean;
  showTooltip: boolean;
  showConnections: boolean;
  wheelZoom: boolean;
  message: string;
};

const flush = () => new Promise((r) => setTimeout(r, 40));

function sizeRoot(el: Shadowed, width = 800, height = 480): void {
  const root = el.shadowRoot.querySelector('.chart-root') as HTMLElement | null;
  if (!root) return;
  Object.defineProperty(root, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(root, 'clientHeight', { value: height, configurable: true });
}

/**
 * `show-*` are Lit boolean attributes — hosts turn them off by omitting the
 * attribute or setting the property, never by `show-legend="false"`.
 */
async function mount(
  data: unknown = networkFixture,
  props: Partial<{ showLegend: boolean; showTooltip: boolean; showConnections: boolean }> = {},
): Promise<Shadowed> {
  const el = document.createElement('ui9000-network-graph') as Shadowed;
  el.setAttribute('data', JSON.stringify(data));
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  sizeRoot(el);
  for (const cb of observed) cb();
  await flush();
  await el.updateComplete;
  return el;
}

/** Waits for the simulation to stop moving what `read` reports. */
async function settled(read: () => unknown): Promise<void> {
  let last = '';
  for (let step = 0; step < 120; step += 1) {
    const now = JSON.stringify(read());
    if (now === last) return;
    last = now;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('the graph did not settle');
}

/** Opens every section of the legend: the node types, then the size filter they reveal. */
async function openLegend(el: Shadowed): Promise<void> {
  for (;;) {
    const folded = el.shadowRoot.querySelector<HTMLButtonElement>('.legend-chevron[aria-expanded="false"]');
    if (!folded) return;
    folded.click();
    await el.updateComplete;
  }
}

const click = async (el: Shadowed, selector: string): Promise<void> => {
  (el.shadowRoot.querySelector(selector) as HTMLElement).dispatchEvent(
    new MouseEvent('click', { bubbles: true, composed: true }),
  );
  await el.updateComplete;
};

const text = (el: Shadowed, selector: string): string =>
  el.shadowRoot.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('ui9000-network-graph', () => {
  it('paints node types from the group palette in order of appearance', async () => {
    const el = await mount({
      nodes: [
        { id: 'a', label: 'A', type: 'investment_bank', value: 1 },
        { id: 'b', label: 'B', type: 'fund', value: 2 },
      ],
      links: [],
    });
    const fills = [...el.shadowRoot.querySelectorAll('.node-background')].map((node) =>
      node.getAttribute('stroke')?.toLowerCase(),
    );
    expect(fills.map((color) => color?.length)).toEqual([7, 7]);
    expect(new Set(fills).size).toBe(2);
    el.remove();
  });

  it('opens with the node the data marks selected', async () => {
    const data = structuredClone(networkFixture) as { data: Array<{ nodes: Array<Record<string, unknown>> }> };
    data.data[0].nodes[1].selected = true;
    const el = await mount(data);
    const tag = el.shadowRoot.querySelector('.chart-root .node-tag');
    expect(tag?.textContent).toContain('Fifth Third Bancorp');
    // The list is off by default; its checkbox is offered while a node is selected.
    expect(el.shadowRoot.querySelector('.connections-panel')).toBeNull();
    expect(el.shadowRoot.querySelector('.connections-toggle input')).not.toBeNull();
    el.remove();
  });

  it('starts the connection curves past the name tag, or at the node when the dots of the list are on its left', async () => {
    const data = structuredClone(networkFixture) as { data: Array<{ nodes: Array<Record<string, unknown>> }> };
    data.data[0].nodes[1].selected = true;
    const el = await mount(data, { showConnections: true });
    const root = el.shadowRoot;
    const place = (element: Element | null, left: number, top: number, width: number, height: number): void => {
      Object.defineProperty(element, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(left, top, width, height),
      });
    };
    const selected = root.querySelector('.chart-root .node-tag')!.closest('g.node')!;
    place(root.querySelector('.network-stage'), 0, 0, 1000, 600);
    place(selected.querySelector('.node-background'), 300, 280, 40, 40);
    place(selected.querySelector('.node-tag rect'), 310, 270, 150, 60);
    for (const dot of root.querySelectorAll('[data-dot]')) place(dot, 800, 100, 8, 8);
    const starts = (): string[] =>
      [...root.querySelectorAll('.fan-path')].map((path) => path.getAttribute('d')!.split(' C')[0]);
    const draw = (el as unknown as { drawFan: () => void }).drawFan.bind(el);

    draw();
    expect(starts().length).toBeGreaterThan(0);
    // The tag's right edge (460) and a gap of 6.
    expect(new Set(starts())).toEqual(new Set(['M466 300']));

    for (const dot of root.querySelectorAll('[data-dot]')) place(dot, 40, 100, 8, 8);
    draw();
    // The node's left edge (300), the gap the other way.
    expect(new Set(starts())).toEqual(new Set(['M294 300']));
    el.remove();
  });

  describe('connections list placement', () => {
    const place = (element: Element | null, left: number, top: number, width: number, height: number): void => {
      Object.defineProperty(element, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(left, top, width, height),
      });
    };
    type Placing = { placeConnections: () => Promise<void> };

    /** The graph opened on a selected node, its stage 1000 × 600 and the node 40 wide at `nodeLeft`. */
    async function opened(nodeLeft: number) {
      const data = structuredClone(networkFixture) as { data: Array<{ nodes: Array<Record<string, unknown>> }> };
      data.data[0].nodes[1].selected = true;
      const el = await mount(data, { showConnections: true });
      const root = el.shadowRoot;
      const selected = root.querySelector('.chart-root .node-tag')!.closest('g.node')!;
      place(root.querySelector('.network-stage'), 0, 0, 1000, 600);
      place(selected.querySelector('.node-background'), nodeLeft, 280, 40, 40);
      place(selected.querySelector('.node-tag rect'), nodeLeft + 10, 270, 150, 60);
      const graphX = (): number =>
        Number(/translate\(([-\d.]+)/.exec(root.querySelector('.graph-root')!.getAttribute('transform') ?? '')?.[1]);
      return { el, root, graphX, placeFor: () => (el as unknown as Placing).placeConnections() };
    }

    it('raises the list above the legend under it, and lowers it when the legend shrinks', async () => {
      const { el, root } = await opened(150);
      const panel = root.querySelector<HTMLElement>('.connections-panel')!;
      const legend = root.querySelector('.graph-legend')!;
      const fit = (): void => (el as unknown as { fitConnectionsToOverlays: () => void }).fitConnectionsToOverlays();
      place(panel, 740, 64, 252, 472);
      // The legend open, its top at 300: 300 up from the foot, then 12 and the 40 the list scrolls past its box.
      place(legend, 700, 300, 292, 292);
      fit();
      expect(panel.style.bottom).toBe('352px');
      // Closed, its top at 548: the list still clears its header, 52 + 52 up.
      place(legend, 800, 548, 192, 44);
      fit();
      expect(panel.style.bottom).toBe('104px');
      // A legend beside the list, not under it, leaves it be.
      place(legend, 400, 300, 292, 292);
      fit();
      expect(panel.style.bottom).toBe('64px');
      el.remove();
    });

    it('shows the connections toggle as an icon when its label has no room beside the view toggle', async () => {
      const { el, root } = await opened(150);
      const update = async (): Promise<void> => {
        (el as unknown as { requestUpdate: () => void }).requestUpdate();
        await el.updateComplete;
        await el.updateComplete;
      };
      const toggle = (): HTMLElement => root.querySelector<HTMLElement>('.connections-toggle')!;
      place(root.querySelector('.view-toggle'), 8, 8, 192, 48);
      // The label (its text measured about 114 wide without a canvas) needs about 306 with the buttons.
      place(root.querySelector('.zoom-controls'), 300, 8, 300, 40);
      await update();
      expect(toggle().hasAttribute('data-icon')).toBe(false);
      place(root.querySelector('.zoom-controls'), 300, 8, 150, 40);
      await update();
      expect(toggle().hasAttribute('data-icon')).toBe(true);
      expect(toggle().getAttribute('title')).toBe('Connections list');
      // Still the checkbox, named by its text, for the keyboard and screen readers.
      expect(toggle().querySelector('input[type="checkbox"]')).not.toBeNull();
      expect(toggle().textContent?.trim()).toBe('Connections list');
      el.remove();
    });

    it('fades the list where rows are hidden: its foot while more lie below, its head once scrolled', async () => {
      const { el, root } = await opened(150);
      const list = root.querySelector<HTMLElement>('.connections-scroll')!;
      const metrics = (scrollTop: number, clientHeight: number, scrollHeight: number): void => {
        for (const [key, value] of Object.entries({ scrollTop, clientHeight, scrollHeight })) {
          Object.defineProperty(list, key, { configurable: true, value });
        }
        list.dispatchEvent(new Event('scroll'));
      };
      metrics(0, 300, 300);
      expect([list.hasAttribute('data-more'), list.hasAttribute('data-scrolled')]).toEqual([false, false]);
      metrics(0, 300, 500);
      expect([list.hasAttribute('data-more'), list.hasAttribute('data-scrolled')]).toEqual([true, false]);
      metrics(100, 300, 500);
      expect([list.hasAttribute('data-more'), list.hasAttribute('data-scrolled')]).toEqual([true, true]);
      metrics(200, 300, 500);
      expect([list.hasAttribute('data-more'), list.hasAttribute('data-scrolled')]).toEqual([false, true]);
      el.remove();
    });

    it('puts the list on the side away from the selected node, mirrored on the left', async () => {
      const right = await opened(800);
      await right.placeFor();
      expect(right.root.querySelector('.connections-panel')?.getAttribute('data-side')).toBe('left');
      right.el.remove();

      const left = await opened(150);
      await left.placeFor();
      expect(left.root.querySelector('.connections-panel')?.getAttribute('data-side')).toBe('right');
      left.el.remove();
    });

    it('slides the graph when the node is still under the list, and only then', async () => {
      // The node just left of the middle: the list goes right, over the node's tag.
      const { el, root, graphX, placeFor } = await opened(460);
      place(root.querySelector('.connections-box'), 640, 100, 250, 400);
      place(root.querySelector('.connections-scroll'), 600, 140, 290, 360);
      const before = graphX();
      await placeFor();
      // The tag's right edge (620) clears the rings' edge (600) by 24: 44 to the left.
      expect(graphX()).toBeCloseTo(before - 44, 0);

      const clear = await opened(100);
      place(clear.root.querySelector('.connections-box'), 640, 100, 250, 400);
      place(clear.root.querySelector('.connections-scroll'), 600, 140, 290, 360);
      const still = clear.graphX();
      await clear.placeFor();
      expect(clear.graphX()).toBe(still);
      clear.el.remove();
      el.remove();
    });

    it('slides the graph back when the list is turned off, unless the viewer moved it', async () => {
      const covered = async () => {
        const graph = await opened(460);
        place(graph.root.querySelector('.connections-box'), 640, 100, 250, 400);
        place(graph.root.querySelector('.connections-scroll'), 600, 140, 290, 360);
        const before = graph.graphX();
        await graph.placeFor();
        expect(graph.graphX()).toBeCloseTo(before - 44, 0);
        return { ...graph, before };
      };

      const untouched = await covered();
      untouched.el.showConnections = false;
      await untouched.el.updateComplete;
      expect(untouched.graphX()).toBeCloseTo(untouched.before, 0);
      untouched.el.remove();

      // A cleared selection leaves the slide: the next selection shows the list there again.
      const cleared = await covered();
      const slid = cleared.graphX();
      cleared.root.querySelector('.chart-root svg')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await cleared.el.updateComplete;
      expect(cleared.root.querySelector('.connections-panel')).toBeNull();
      expect(cleared.graphX()).toBe(slid);
      cleared.el.remove();

      const moved = await covered();
      moved.root.querySelector<HTMLButtonElement>('.zoom-button[aria-label="Zoom in"]')!.click();
      await moved.el.updateComplete;
      const zoomed = moved.graphX();
      moved.el.showConnections = false;
      await moved.el.updateComplete;
      expect(moved.graphX()).toBe(zoomed);
      moved.el.remove();
    });

    it('slides the whole graph clear of the list, as far as the room on the other side allows', async () => {
      /** The selected node clear of the list at 100, another node beside the list at `otherLeft`. */
      async function withOther(otherLeft: number) {
        const graph = await opened(100);
        const other = [...graph.root.querySelectorAll('.chart-root g.node')].find((g) => !g.querySelector('.node-tag'));
        place(other!.querySelector('.node-background'), otherLeft, 300, 40, 40);
        place(graph.root.querySelector('.connections-box'), 640, 100, 250, 400);
        place(graph.root.querySelector('.connections-scroll'), 600, 140, 290, 360);
        const before = graph.graphX();
        await graph.placeFor();
        graph.el.remove();
        return graph.graphX() - before;
      }
      // Its right edge (600) clears the rings' edge (600) by 24: 24 to the left.
      expect(await withOther(560)).toBeCloseTo(-24, 0);
      // 164 would clear it, but the selected node, leftmost at 100, stops 16 inside the stage: 84.
      expect(await withOther(700)).toBeCloseTo(-84, 0);
    });
  });

  it('shows a reset button once the view leaves how it opened, until it is reset', async () => {
    const el = await mount();
    const root = el.shadowRoot;
    // Always drawn, to slide in and out; hidden and inert until the view changes.
    const resetButton = root.querySelector<HTMLButtonElement>('.reset-button')!;
    const shown = () => resetButton.parentElement!.hasAttribute('data-shown') && !resetButton.inert;
    expect(shown()).toBe(false);
    root.querySelector<HTMLButtonElement>('.zoom-button[aria-label="Zoom in"]')!.click();
    await el.updateComplete;
    expect(shown()).toBe(true);
    resetButton.click();
    await el.updateComplete;
    expect(shown()).toBe(false);
    el.remove();
  });

  it('switches to the heatmap and back without rebuilding the graph', async () => {
    const el = await mount();
    const root = el.shadowRoot;
    const graph = root.querySelector('.chart-root svg');
    const button = (label: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.view-button')].find(
        (item) => item.textContent?.trim() === label,
      )!;

    expect(button('Network').getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('.heatmap-root svg')).toBeNull();
    expect(root.querySelector('.trends-dock')).not.toBeNull();

    button('Heatmap').click();
    await el.updateComplete;
    await flush();
    expect(button('Heatmap').getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('.heatmap-root g.heatmap-row')).not.toBeNull();
    // The legend filters the heatmap too, so it stays.
    expect(root.querySelector('.graph-legend')).not.toBeNull();
    // The floating topic list would cover the last rows, and picks nothing here.
    expect(root.querySelector('.trends-dock')).toBeNull();
    expect(root.querySelector('.heatmap-header')?.textContent).toContain('Link values');

    button('Network').click();
    await el.updateComplete;
    await flush();
    expect(root.querySelector('.heatmap-pane')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('.trends-dock')).not.toBeNull();
    expect(root.querySelector('.chart-root svg')).toBe(graph);
    el.remove();
  });

  it('drops the heatmap fade once its last row is in view', async () => {
    const el = await mount();
    const root = el.shadowRoot;
    [...root.querySelectorAll<HTMLButtonElement>('.view-button')].find((item) => item.textContent?.trim() === 'Heatmap')!.click();
    await el.updateComplete;
    await flush();
    const heatmap = root.querySelector<HTMLElement>('.heatmap-root')!;
    const fade = root.querySelector('.heatmap-fade')!;
    Object.defineProperty(heatmap, 'scrollHeight', { value: 900, configurable: true });
    Object.defineProperty(heatmap, 'clientHeight', { value: 400, configurable: true });
    const scrollTo = (top: number): void => {
      heatmap.scrollTop = top;
      heatmap.dispatchEvent(new Event('scroll'));
    };
    scrollTo(0);
    expect(fade.hasAttribute('data-end')).toBe(false);
    scrollTo(500);
    expect(fade.hasAttribute('data-end')).toBe(true);
    scrollTo(200);
    expect(fade.hasAttribute('data-end')).toBe(false);
    el.remove();
  });

  it('keeps the row picked in the heatmap selected', async () => {
    const el = await mount();
    const root = el.shadowRoot;
    root.querySelectorAll<HTMLButtonElement>('.view-button')[1].click();
    await el.updateComplete;
    await flush();

    root.querySelector('.heatmap-root g.heatmap-row')!.dispatchEvent(new MouseEvent('click'));
    await flush();
    expect(root.querySelector('rect.heatmap-selected-row')).not.toBeNull();
    el.remove();
  });

  it('shows the empty state and no plot for an unusable payload', async () => {
    const el = await mount({ nope: true });
    const root = el.shadowRoot;

    expect(root.querySelector('.empty')?.textContent).toMatch(/Network graph requires/);
    expect(root.querySelector('.network-layout')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('.chart-root svg')).toBeNull();
    expect(root.querySelector('.graph-legend')).toBeNull();

    el.remove();
  });

  it('show-legend toggles the size legend without rebuilding the SVG', async () => {
    const el = await mount();
    const svg = el.shadowRoot.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(el.shadowRoot.querySelector('.graph-legend')).not.toBeNull();
    await openLegend(el);
    expect(el.shadowRoot.querySelectorAll('.legend-thumb')).toHaveLength(2);
    expect(el.shadowRoot.querySelector('.legend-kicker')?.textContent).toBe('Legend');

    el.showLegend = false;
    await el.updateComplete;

    expect(el.shadowRoot.querySelector('.graph-legend')).toBeNull();
    expect(el.shadowRoot.querySelector('svg')).toBe(svg);

    el.remove();
  });

  it('show-tooltip toggles legend-value hover tips without rebuilding', async () => {
    const el = await mount();
    const svg = el.shadowRoot.querySelector('svg');
    await openLegend(el);
    const value = el.shadowRoot.querySelector('.legend-value')!;
    const labelTip = () => document.querySelector('[data-ui9000-label-tooltip]');

    value.dispatchEvent(new MouseEvent('mouseenter'));
    await el.updateComplete;
    expect(labelTip()?.classList.contains('is-open')).toBe(true);

    el.showTooltip = false;
    await el.updateComplete;
    // Clear any tip left from the previous hover before asserting the off path.
    value.dispatchEvent(new MouseEvent('mouseleave'));
    await el.updateComplete;
    value.dispatchEvent(new MouseEvent('mouseenter'));
    await el.updateComplete;

    expect(labelTip()?.classList.contains('is-open')).not.toBe(true);
    expect(el.shadowRoot.querySelector('svg')).toBe(svg);

    el.remove();
  });

  it('collapses the size scale without rebuilding the SVG', async () => {
    const el = await mount();
    const svg = el.shadowRoot.querySelector('svg');
    expect(el.shadowRoot.querySelector('.legend-details')).toBeNull();

    await openLegend(el);
    expect(el.shadowRoot.querySelector('.legend-details')).not.toBeNull();

    (el.shadowRoot.querySelector('[data-section="size"] .legend-chevron') as HTMLButtonElement).click();
    await el.updateComplete;

    expect(el.shadowRoot.querySelector('.legend-details')).toBeNull();
    expect(el.shadowRoot.querySelector('.graph-legend')).not.toBeNull();
    expect(el.shadowRoot.querySelector('svg')).toBe(svg);
    el.remove();
  });

  it('folds the node types and the size filter each on its own', async () => {
    const el = await mount(panelsFixture);
    const svg = el.shadowRoot.querySelector('svg');
    const chevron = (section: string): HTMLButtonElement | null =>
      el.shadowRoot.querySelector(`[data-section="${section}"] .legend-chevron`);
    const toggle = async (section: string): Promise<void> => {
      chevron(section)!.click();
      await el.updateComplete;
    };
    // Folded on open: only the types' header, the size filter waits for them.
    expect(chevron('types')).not.toBeNull();
    expect(chevron('size')).toBeNull();

    // Opening the types opens the size filter with them; their arrow folds only them.
    await toggle('types');
    expect(el.shadowRoot.querySelector('.legend-types')).not.toBeNull();
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('true');
    await toggle('types');
    expect(el.shadowRoot.querySelector('.legend-types')).toBeNull();
    expect(el.shadowRoot.querySelector('.legend-details')).not.toBeNull();

    // Folded too, the size filter goes, and stays folded when the types open again.
    await toggle('size');
    expect(chevron('size')).toBeNull();
    await toggle('types');
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('false');

    await toggle('size');
    await toggle('types');
    // Open, it stays while the types fold...
    expect(el.shadowRoot.querySelector('.legend-types')).toBeNull();
    expect(el.shadowRoot.querySelector('.legend-details')).not.toBeNull();

    // ...and goes once it folds too.
    await toggle('size');
    expect(chevron('size')).toBeNull();
    expect(el.shadowRoot.querySelector('svg')).toBe(svg);

    el.remove();
  });

  it('folds the whole legend from its title and opens it again as it was', async () => {
    const el = await mount(panelsFixture);
    const chevron = (section: string): HTMLButtonElement | null =>
      el.shadowRoot.querySelector(`[data-section="${section}"] .legend-chevron`);
    const title = (): HTMLButtonElement => el.shadowRoot.querySelector<HTMLButtonElement>('.legend-title')!;
    const click = async (button: HTMLButtonElement | null): Promise<void> => {
      button!.click();
      await el.updateComplete;
    };
    // Folded, the title opens it as its arrow does: the size section with the types.
    expect(title().getAttribute('aria-expanded')).toBe('false');
    await click(title());
    expect(el.shadowRoot.querySelector('.legend-types')).not.toBeNull();
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('true');
    // The arrow folds the types only.
    await click(chevron('types'));
    expect(el.shadowRoot.querySelector('.legend-types')).toBeNull();
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('true');

    // Types open, size folded by hand.
    await click(chevron('types'));
    await click(chevron('size'));
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('false');

    await click(title());
    expect(title().getAttribute('aria-expanded')).toBe('false');
    expect(el.shadowRoot.querySelector('.legend-types')).toBeNull();
    expect(chevron('size')).toBeNull();
    expect(chevron('types')?.getAttribute('aria-expanded')).toBe('false');

    // Opened again from the title: as it was.
    await click(title());
    expect(el.shadowRoot.querySelector('.legend-types')).not.toBeNull();
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('false');

    // Shut, the arrow opens it again as it was too.
    await click(title());
    await click(chevron('types'));
    expect(el.shadowRoot.querySelector('.legend-types')).not.toBeNull();
    expect(chevron('size')?.getAttribute('aria-expanded')).toBe('false');

    el.remove();
  });

  describe('panels', () => {
    it('opens on the latest date and the selected topic of the data', async () => {
      const el = await mount(panelsFixture);

      expect(text(el, '.timeline-bubble')).toBe('Aug, 3');
      expect(el.shadowRoot.querySelector('.topic-card[data-selected]')?.textContent).toMatch(
        /Payments/,
      );
      expect(text(el, '.sidebar-title')).toBe('Payments');
      expect(el.shadowRoot.querySelectorAll('.ranking-table tbody tr')).toHaveLength(3);

      el.remove();
    });

    it('leaves out the timeline and the sidebar for data without them', async () => {
      const el = await mount();

      expect(el.shadowRoot.querySelector('.timeline-bar')).toBeNull();
      expect(el.shadowRoot.querySelector('.sidebar')).toBeNull();
      expect(el.shadowRoot.querySelector('.topic-card')).not.toBeNull();

      el.remove();
    });

    it('walks the dates without moving the graph', { timeout: 15000 }, async () => {
      const el = await mount(panelsFixture);
      const svg = el.shadowRoot.querySelector('.chart-root svg');
      const places = (): (string | null)[] =>
        [...el.shadowRoot.querySelectorAll('g.node')].map((node) => node.getAttribute('transform'));
      await settled(places);
      const before = places();
      const shown = (): number =>
        [...el.shadowRoot.querySelectorAll<SVGGElement>('g.node')].filter(
          (node) => node.style.opacity !== '0',
        ).length;
      expect(shown()).toBe(12);

      await click(el, '[aria-label="Previous date"]');

      expect(text(el, '.timeline-bubble')).toBe('Jul, 6');
      expect(shown()).toBe(11);
      expect(el.shadowRoot.querySelector('.chart-root svg')).toBe(svg);
      await new Promise((r) => setTimeout(r, 300));
      expect(places()).toEqual(before);

      el.remove();
    });

    it('sorts the ranking both ways', async () => {
      const el = await mount(panelsFixture);
      const first = (): string => text(el, '.ranking-table tbody tr td:nth-child(2)');
      expect(first()).toBe('North Office');

      await click(el, '.sidebar-title .icon-button');

      expect(first()).toBe('East Office');

      el.remove();
    });

    it('clears the sidebar metrics when the selected topic is picked again', async () => {
      const el = await mount(panelsFixture);
      expect(el.shadowRoot.querySelector('.metric-tabs')).not.toBeNull();

      await click(el, '.topic-card[data-selected]');

      expect(el.shadowRoot.querySelector('.metric-tabs')).toBeNull();
      expect(text(el, '.sidebar-title')).toMatch(/^Top offices/);

      el.remove();
    });

    it('lists every link on the card, with no button to show more', async () => {
      const spokes = Array.from({ length: 8 }, (_, index) => ({ id: `s${index}`, label: `Spoke ${index}`, type: 'Office' }));
      const el = await mount({
        data: [
          {
            nodes: [{ id: 'hub', label: 'Hub', type: 'Office', selected: true }, ...spokes],
            links: spokes.map((spoke) => ({ source: 'hub', target: spoke.id, type: 'primary' })),
          },
        ],
      });
      const hub = [...el.shadowRoot.querySelectorAll('g.node')].find((node) => node.textContent?.includes('Hub'));
      hub?.querySelector('.node-plus')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;

      expect(text(el, '.node-card .card-name strong')).toBe('Hub');
      const rows = el.shadowRoot.querySelectorAll('.node-card section[aria-label="Connections"] tbody tr');
      expect(rows).toHaveLength(8);
      expect(el.shadowRoot.querySelector('.view-all')).toBeNull();
      el.remove();
    });

    it('opens a focus view from the node, with a card for its links', async () => {
      const el = await mount(panelsFixture);
      const plus = el.shadowRoot.querySelector('g.node .node-plus') as SVGElement;

      plus.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;

      const overlay = el.shadowRoot.querySelector('.focus-overlay') as HTMLElement;
      expect(overlay).not.toBeNull();
      expect(el.shadowRoot.querySelector('.view-toggle')?.hasAttribute('hidden')).toBe(true);
      expect(el.shadowRoot.querySelector('.graph-legend')).toBeNull();
      expect(el.shadowRoot.querySelector('.node-card')).not.toBeNull();
      expect(el.shadowRoot.querySelector('.sidebar')).toBeNull();

      overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await el.updateComplete;

      expect(el.shadowRoot.querySelector('.focus-overlay')).toBeNull();
      expect(el.shadowRoot.querySelector('.sidebar')).not.toBeNull();

      el.remove();
    });

    it('keeps "All topics" in the focus view picker, and it clears the topic', async () => {
      const el = await mount(panelsFixture);
      (el.shadowRoot.querySelector('g.node .node-plus') as SVGElement).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await el.updateComplete;
      const host = el as unknown as { _topicName: string | null };
      const open = async (): Promise<HTMLElement[]> => {
        (el.shadowRoot.querySelector('[data-picker="topic"] .picker-btn') as HTMLElement).click();
        await el.updateComplete;
        return [...el.shadowRoot.querySelectorAll<HTMLElement>('[data-picker="topic"] .menu-item')];
      };
      const picked = (await open()).find((item) => item.textContent?.trim() !== 'All topics')!;
      const name = picked.textContent!.trim();
      picked.click();
      await el.updateComplete;
      expect(host._topicName).toBe(name);

      const all = (await open()).find((item) => item.textContent?.trim() === 'All topics');
      expect(all).toBeDefined();
      all!.click();
      await el.updateComplete;
      expect(host._topicName).toBeNull();
      el.remove();
    });

    it('offers in the focus view only the topics of its linked nodes, and the picked one faded', async () => {
      const data = structuredClone(networkFixture) as { data: Array<{ nodes: Array<Record<string, unknown>> }> };
      // Fifth Third Bancorp is linked to Citigroup alone, an investment_bank.
      data.data[0].nodes[1].selected = true;
      const el = await mount(data);
      const host = el as unknown as { _topicName: string | null; requestUpdate: () => void };
      host._topicName = 'asset_management';
      host.requestUpdate();
      await el.updateComplete;
      (el.shadowRoot.querySelector('.node-tag')!.closest('g.node')!.querySelector('.node-plus') as SVGElement).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await el.updateComplete;
      (el.shadowRoot.querySelector('[data-picker="topic"] .picker-btn') as HTMLElement).click();
      await el.updateComplete;
      const items = [...el.shadowRoot.querySelectorAll<HTMLElement>('[data-picker="topic"] .menu-item')].map(
        (item) => `${item.textContent?.trim()}${item.hasAttribute('data-muted') ? ' (muted)' : ''}`,
      );
      expect(items).toEqual(['All topics', 'investment_bank', 'asset_management (muted)']);
      el.remove();
    });

    it('unfolds the narrow details on the first pick of a focus view, and leaves them be after', async () => {
      const el = await mount(panelsFixture);
      const layout = el.shadowRoot.querySelector('.network-layout') as HTMLElement;
      Object.defineProperty(layout, 'clientWidth', { value: 600, configurable: true });
      for (const cb of observed) cb();
      await flush();
      await el.updateComplete;
      const host = el as unknown as { _detailsOpen: boolean };
      const openView = async (): Promise<void> => {
        (el.shadowRoot.querySelector('g.node .node-plus') as SVGElement).dispatchEvent(
          new MouseEvent('click', { bubbles: true }),
        );
        await el.updateComplete;
        const canvas = el.shadowRoot.querySelector('.focus-canvas') as HTMLElement;
        Object.defineProperty(canvas, 'clientWidth', { value: 600, configurable: true });
        Object.defineProperty(canvas, 'clientHeight', { value: 480, configurable: true });
        for (const cb of observed) cb();
        await flush();
        await el.updateComplete;
      };
      const pick = async (index: number): Promise<void> => {
        el.shadowRoot.querySelectorAll('.focus-item')[index].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await el.updateComplete;
      };
      await openView();
      expect(host._detailsOpen).toBe(false);
      await pick(0);
      expect(host._detailsOpen).toBe(true);
      // The card's name and role are in the folded panel's header.
      expect(el.shadowRoot.querySelector('.compact-subtitle')?.textContent?.trim()).toBeTruthy();

      // Folded again by the viewer: the next pick leaves it folded.
      (el.shadowRoot.querySelector('.compact-header') as HTMLElement).click();
      await el.updateComplete;
      expect(host._detailsOpen).toBe(false);
      await pick(1);
      expect(host._detailsOpen).toBe(false);

      // A new focus view starts over.
      (el.shadowRoot.querySelector('.focus-overlay') as HTMLElement).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      await el.updateComplete;
      await openView();
      await pick(0);
      expect(host._detailsOpen).toBe(true);
      el.remove();
    });

    it('keeps keyboard focus on the picked item, so Escape still closes', async () => {
      const el = await mount(panelsFixture);
      (el.shadowRoot.querySelector('g.node .node-plus') as SVGElement).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await el.updateComplete;
      const canvas = el.shadowRoot.querySelector('.focus-canvas') as HTMLElement;
      Object.defineProperty(canvas, 'clientWidth', { value: 700, configurable: true });
      Object.defineProperty(canvas, 'clientHeight', { value: 480, configurable: true });
      for (const cb of observed) cb();
      await flush();
      const item = el.shadowRoot.querySelector('.focus-item') as SVGGElement;
      item.focus();

      item.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;

      expect(el.shadowRoot.querySelector('.focus-item')).toBe(item);
      expect(el.shadowRoot.activeElement).toBe(item);
      expect(item.getAttribute('aria-pressed')).toBe('true');
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.focus-overlay')).toBeNull();

      el.remove();
    });

    it('closes the focus view of a node the timeline hides', async () => {
      const el = await mount(panelsFixture);
      const node = [...el.shadowRoot.querySelectorAll('g.node')].at(-1) as SVGGElement;
      (node.querySelector('.node-plus') as SVGElement).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.focus-overlay')).not.toBeNull();

      await click(el, '[aria-label="Previous date"]');

      expect(el.shadowRoot.querySelector('.focus-overlay')).toBeNull();

      el.remove();
    });

    it('moves the selected heatmap row without redrawing the grid', async () => {
      const el = await mount(panelsFixture);
      const toggle = el.shadowRoot.querySelectorAll('.view-button')[1] as HTMLElement;
      const heatmap = el.shadowRoot.querySelector('.heatmap-root') as HTMLElement;
      Object.defineProperty(heatmap, 'clientWidth', { value: 700, configurable: true });
      Object.defineProperty(heatmap, 'clientHeight', { value: 480, configurable: true });
      toggle.click();
      await flush();
      const svg = heatmap.querySelector('svg');
      const row = heatmap.querySelector('.heatmap-row-bar') as SVGElement;
      expect(svg).not.toBeNull();

      row.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await flush();

      expect(heatmap.querySelector('svg')).toBe(svg);
      expect(heatmap.querySelector('.heatmap-selected-row')?.getAttribute('visibility')).toBe(
        'visible',
      );

      el.remove();
    });

    it('follows the page style in node colours and the accent', async () => {
      const el = await mount(panelsFixture);
      const fills = (): (string | null | undefined)[] =>
        [...el.shadowRoot.querySelectorAll('g.node .node-background')].map((node) =>
          node.getAttribute('stroke'),
        );
      const before = fills();
      const accent = (el.shadowRoot.querySelector('.network-layout') as HTMLElement).style.getPropertyValue('--graph-accent');

      applyWidgetContext(el, { mode: 'light', styleId: 'palette1' });
      notifyHostTheme();
      await flush();
      await el.updateComplete;

      expect(fills()).not.toEqual(before);
      expect(
        (el.shadowRoot.querySelector('.network-layout') as HTMLElement).style.getPropertyValue('--graph-accent'),
      ).not.toBe(accent);

      el.remove();
    });

    it('picks the period from the chart-menu list', async () => {
      const el = await mount(panelsFixture);
      const button = (): HTMLButtonElement =>
        el.shadowRoot.querySelector('[data-picker="period"] .picker-btn') as HTMLButtonElement;
      expect(button().textContent).toContain('Last 6 months');
      expect(el.shadowRoot.querySelector('.picker-menu')).toBeNull();

      button().click();
      await el.updateComplete;
      const options = [...el.shadowRoot.querySelectorAll('.picker-menu [role="option"]')];
      expect(options.map((option) => option.textContent?.trim())).toEqual([
        'Last 3 months',
        'Last 6 months',
        'Last 12 months',
      ]);
      expect(button().getAttribute('aria-expanded')).toBe('true');

      (options[0] as HTMLButtonElement).click();
      await el.updateComplete;

      expect(el.shadowRoot.querySelector('.picker-menu')).toBeNull();
      expect(button().textContent).toContain('Last 3 months');

      el.remove();
    });

    it('closes the picker on Escape and on a click elsewhere', async () => {
      const el = await mount(panelsFixture);
      const button = el.shadowRoot.querySelector('[data-picker="period"] .picker-btn') as HTMLElement;
      button.click();
      await el.updateComplete;
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.picker-menu')).toBeNull();

      button.click();
      await el.updateComplete;
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.picker-menu')).toBeNull();

      el.remove();
    });

    it('drops the selection of a node the timeline hides', async () => {
      const el = await mount(panelsFixture, { showConnections: true });
      const last = [...el.shadowRoot.querySelectorAll('g.node')].find((node) =>
        node.textContent?.includes('Insurers'),
      ) as SVGGElement;
      last.querySelector('.node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.connections-panel')).not.toBeNull();

      await click(el, '[aria-label="Previous date"]');

      expect(el.shadowRoot.querySelector('.connections-panel')).toBeNull();
      // No node dims for the selection any more; only the selected topic, Payments, stands out.
      const opacities = [...el.shadowRoot.querySelectorAll<SVGGElement>('g.node')].map((node) => [
        node.textContent ?? '',
        node.querySelector<SVGGElement>('.node-visual')!.style.opacity,
      ]);
      expect(opacities.filter(([, opacity]) => opacity === '1').map(([name]) => name.replace(/[\d.,\s]+$/, ''))).toEqual(
        expect.arrayContaining(['Payroll', 'Billing']),
      );
      expect(opacities.some(([, opacity]) => opacity === '0.45')).toBe(false);

      el.remove();
    });

    it('dims the whole graph gently for a topic with no node on it', async () => {
      const el = await mount(panelsFixture);
      const opacities = (): string[] =>
        [...el.shadowRoot.querySelectorAll<SVGGElement>('.node-visual')].map((node) => node.style.opacity);
      [...el.shadowRoot.querySelectorAll<HTMLElement>('.topic-card')]
        .find((card) => card.textContent?.includes('Onboarding'))!
        .click();
      await el.updateComplete;
      expect(new Set(opacities())).toEqual(new Set(['0.85']));
      // Its selected card has a dashed border; the others are on the graph.
      expect(el.shadowRoot.querySelector('.topic-card[data-selected]')?.hasAttribute('data-off-graph')).toBe(true);
      expect(el.shadowRoot.querySelectorAll('.topic-card[data-off-graph]')).toHaveLength(1);

      // A selected node takes over.
      el.shadowRoot.querySelector('g.node .node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(opacities()).toContain('1');
      expect(opacities()).not.toContain('0.85');

      el.remove();
    });

    it("fades a topic's ring while the legend hides all of its nodes", async () => {
      const el = await mount(panelsFixture);
      const ring = (name: string): Element =>
        [...el.shadowRoot.querySelectorAll('.topic-card')]
          .find((card) => card.textContent?.includes(name))!
          .querySelector('.topic-ring')!;
      const uncheck = async (type: string): Promise<void> => {
        [...el.shadowRoot.querySelectorAll<HTMLLabelElement>('label.legend-type')]
          .find((row) => row.textContent?.includes(type))!
          .querySelector('input')!
          .click();
        await el.updateComplete;
      };
      await openLegend(el);
      // Payments is on Payroll and Billing (Service) and Partner Banks (Partner).
      await uncheck('Service');
      expect(ring('Payments').hasAttribute('data-faded')).toBe(false);
      await uncheck('Partner');
      expect(ring('Payments').hasAttribute('data-faded')).toBe(true);
      expect(el.shadowRoot.querySelector('.topic-card[data-selected]')?.hasAttribute('data-off-graph')).toBe(true);
      // Its value is the data's own: it holds whatever is shown.
      expect(el.shadowRoot.querySelector('.topic-card[data-selected] .topic-value')?.hasAttribute('data-faded')).toBe(false);
      // Onboarding has no node at all: its ring is grey, not faded.
      expect(ring('Onboarding').hasAttribute('data-faded')).toBe(false);

      await uncheck('Partner');
      expect(ring('Payments').hasAttribute('data-faded')).toBe(false);

      el.remove();
    });

    it('brings a selection the legend hid back with its type, unless another was picked meanwhile', async () => {
      const data = structuredClone(networkFixture) as { data: Array<{ nodes: Array<Record<string, unknown>> }> };
      data.data[0].nodes[1].selected = true;
      const el = await mount(data);
      const toggle = async (type: string): Promise<void> => {
        [...el.shadowRoot.querySelectorAll<HTMLLabelElement>('label.legend-type')]
          .find((row) => row.textContent?.includes(type))!
          .querySelector('input')!
          .click();
        await el.updateComplete;
      };
      const tagged = (): string | undefined =>
        el.shadowRoot.querySelector('.chart-root .node-tag > text')?.textContent ?? undefined;
      await openLegend(el);
      expect(tagged()).toContain('Fifth Third Bancorp');

      // Fifth Third Bancorp is a super_regional_bank.
      await toggle('super_regional_bank');
      expect(tagged()).toBeUndefined();
      await toggle('super_regional_bank');
      expect(tagged()).toContain('Fifth Third Bancorp');

      // A node picked while it is hidden is the one that stays.
      await toggle('super_regional_bank');
      const other = [...el.shadowRoot.querySelectorAll<SVGGElement>('.chart-root g.node')].find(
        (node) => node.style.opacity !== '0' && !node.textContent?.includes('Fifth Third'),
      )!;
      other.querySelector('.node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      const picked = tagged();
      expect(picked).toBeDefined();
      await toggle('super_regional_bank');
      expect(tagged()).toBe(picked);

      el.remove();
    });

    it('fades the link count of a node type the legend hides', async () => {
      const el = await mount(networkFixture);
      const value = (name: string): Element =>
        [...el.shadowRoot.querySelectorAll('.topic-card')]
          .find((card) => card.textContent?.includes(name))!
          .querySelector('.topic-value')!;
      await openLegend(el);
      [...el.shadowRoot.querySelectorAll<HTMLLabelElement>('label.legend-type')]
        .find((row) => row.textContent?.includes('consumer_focused_bank'))!
        .querySelector('input')!
        .click();
      await el.updateComplete;
      expect(value('consumer_focused_bank').hasAttribute('data-faded')).toBe(true);
      expect(value('investment_bank').hasAttribute('data-faded')).toBe(false);

      el.remove();
    });

    it("titles the folded details after the ranking when the topic has no details of its own", async () => {
      const el = await mount(panelsFixture);
      const host = el as unknown as { _layoutWidth: number; _topicName: string | null; requestUpdate: () => void };
      host._layoutWidth = 600;
      host.requestUpdate();
      await el.updateComplete;
      expect(text(el, '.compact-title')).toBe('Payments');

      host._topicName = 'Onboarding';
      host.requestUpdate();
      await el.updateComplete;
      expect(text(el, '.compact-title')).toBe('Top offices');

      el.remove();
    });

    it("brings the selected topic's nodes forward, under a node selection", async () => {
      const el = await mount(panelsFixture);
      const node = (name: string): SVGGElement =>
        [...el.shadowRoot.querySelectorAll<SVGGElement>('g.node')].find(
          (group) => group.querySelector('.node-label-title')?.textContent?.replace(/\s+/g, '').startsWith(name.replace(/\s+/g, '')),
        )!;
      const opacity = (name: string): string =>
        node(name).querySelector<SVGGElement>('.node-visual')!.style.opacity;
      const glow = (name: string): string =>
        node(name).querySelector<SVGCircleElement>('.node-glow')!.style.opacity;

      // Payments is selected on open: its nodes glow, the others dim gently.
      expect(opacity('Payroll')).toBe('1');
      expect(opacity('North Office')).toBe('0.35');
      expect(Number(glow('Payroll'))).toBeGreaterThan(Number(glow('North Office')));

      // A selected node dims what is not linked to it, but not the topic's nodes, which keep their glow.
      const topicGlow = glow('Payroll');
      node('North Office').querySelector('.node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(opacity('Audit')).toBe('0.45');
      expect(opacity('Partner Banks')).toBe('1');
      expect(glow('Partner Banks')).toBe(topicGlow);

      // Without the node, then without the topic, nothing is dimmed.
      node('North Office').querySelector('.node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(opacity('North Office')).toBe('0.35');
      el.shadowRoot.querySelector<HTMLElement>('.topic-card[data-selected]')!.click();
      await el.updateComplete;
      expect(opacity('North Office')).toBe('1');
      expect(glow('Payroll')).toBe(glow('North Office'));

      el.remove();
    });

    it('draws the connection curves only when something moves', { timeout: 20000 }, async () => {
      const el = await mount(panelsFixture, { showConnections: true });
      const places = (): (string | null)[] =>
        [...el.shadowRoot.querySelectorAll('g.node')].map((node) => node.getAttribute('transform'));
      await settled(places);
      el.shadowRoot
        .querySelector('g.node .node-drag-area')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      await flush();
      expect(el.shadowRoot.querySelector('.connections-panel')).not.toBeNull();

      const frames = vi.spyOn(window, 'requestAnimationFrame');
      await new Promise((r) => setTimeout(r, 300));
      expect(frames).not.toHaveBeenCalled();
      frames.mockRestore();

      el.remove();
    });

    it('turns plain-wheel zoom on after the graph is drawn', async () => {
      const el = await mount(panelsFixture);
      const svg = el.shadowRoot.querySelector('.chart-root svg') as SVGSVGElement;
      const layer = (): string | null | undefined =>
        [...svg.children].find((child) => child.getAttribute('transform')?.includes('scale'))
          ?.getAttribute('transform');
      const wheel = (): void => {
        svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }));
      };
      const before = layer();
      wheel();
      expect(layer()).toBe(before);

      (el as Shadowed).wheelZoom = true;
      await el.updateComplete;
      wheel();

      expect(layer()).not.toBe(before);
      expect(el.shadowRoot.querySelector('.chart-root svg')).toBe(svg);
      el.remove();
    });

    it('zooms with ctrl or cmd and the wheel over the connections panel', async () => {
      const el = await mount(panelsFixture, { showConnections: true });
      el.shadowRoot
        .querySelector('g.node .node-drag-area')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      const svg = el.shadowRoot.querySelector('.chart-root svg') as SVGSVGElement;
      const panel = el.shadowRoot.querySelector('.connections-list') as HTMLElement;
      const layer = (): string | null | undefined =>
        [...svg.children].find((child) => child.getAttribute('transform')?.includes('scale'))
          ?.getAttribute('transform');
      const wheel = (init: Partial<WheelEvent>): WheelEvent => {
        const event = new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true, composed: true, ...init });
        panel.dispatchEvent(event);
        return event;
      };
      const before = layer();

      // A plain wheel scrolls the list.
      expect(wheel({}).defaultPrevented).toBe(false);
      expect(layer()).toBe(before);

      expect(wheel({ metaKey: true }).defaultPrevented).toBe(true);
      expect(layer()).not.toBe(before);
      el.remove();
    });

    it('turns the connections list on and off from its checkbox, without drawing the graph again', async () => {
      const el = await mount(panelsFixture);
      const checkbox = (): HTMLInputElement | null =>
        el.shadowRoot.querySelector<HTMLInputElement>('.connections-toggle input');
      expect(checkbox()).toBeNull();
      el.shadowRoot
        .querySelector('g.node .node-drag-area')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.connections-panel')).toBeNull();
      expect(checkbox()?.checked).toBe(false);
      const svg = el.shadowRoot.querySelector('.chart-root svg');

      checkbox()!.click();
      await el.updateComplete;
      expect((el as Shadowed & { showConnections: boolean }).showConnections).toBe(true);
      expect(el.shadowRoot.querySelector('.connections-panel')).not.toBeNull();

      checkbox()!.click();
      await el.updateComplete;

      expect(el.shadowRoot.querySelector('.connections-panel')).toBeNull();
      expect(el.shadowRoot.querySelector('.fan-overlay')).toBeNull();
      // Still selected, and the graph is not drawn again.
      expect(el.shadowRoot.querySelector('.node-tag')).not.toBeNull();
      expect(el.shadowRoot.querySelector('.chart-root svg')).toBe(svg);
      el.remove();
    });

    it('lays the names out again when the theme brings another font', async () => {
      const el = await mount(panelsFixture);
      const svg = el.shadowRoot.querySelector('.chart-root svg');
      applyWidgetContext(el, { mode: 'dark', theme: { fontFamily: 'Georgia, serif' } });
      notifyHostTheme();
      await flush();
      await el.updateComplete;
      await flush();
      expect(el.shadowRoot.querySelector('.chart-root svg')).not.toBe(svg);
      el.remove();
    });

    it('says the words of the data in the legend', async () => {
      const el = await mount(panelsFixture);
      await openLegend(el);

      const titles = [...el.shadowRoot.querySelectorAll('.legend-kicker')].map((node) => node.textContent);
      expect(titles).toEqual(['Legend', 'Node size: staff']);
      expect(el.shadowRoot.querySelector('.legend-caption')).toBeNull();
      expect(el.shadowRoot.querySelectorAll('.legend-type')).toHaveLength(3);

      el.remove();
    });

    it('hides and shows a node type from its checkbox in the legend, without drawing the graph again', async () => {
      const el = await mount(panelsFixture);
      const svg = el.shadowRoot.querySelector('.chart-root svg');
      const north = [...el.shadowRoot.querySelectorAll<SVGGElement>('g.node')].find((node) =>
        node.textContent?.includes('North Office'),
      )!;
      north.querySelector('.node-drag-area')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot.querySelector('.chart-root .node-tag')).not.toBeNull();
      await openLegend(el);
      const office = (): HTMLInputElement =>
        [...el.shadowRoot.querySelectorAll<HTMLLabelElement>('label.legend-type')]
          .find((row) => row.textContent?.includes('Office'))!
          .querySelector('input')!;
      expect(office().checked).toBe(true);

      office().click();
      await el.updateComplete;
      expect(office().checked).toBe(false);
      expect(office().closest('.legend-type')!.hasAttribute('data-hidden')).toBe(true);
      expect(north.style.opacity).toBe('0');
      // The selected node was an office: hidden, it is no longer selected.
      expect(el.shadowRoot.querySelector('.chart-root .node-tag')).toBeNull();
      const others = [...el.shadowRoot.querySelectorAll<SVGGElement>('g.node')].filter(
        (node) => !node.textContent?.includes('Office'),
      );
      expect(others.every((node) => node.style.opacity === '1')).toBe(true);

      office().click();
      await el.updateComplete;
      expect(north.style.opacity).toBe('1');
      expect(el.shadowRoot.querySelector('.chart-root svg')).toBe(svg);
      el.remove();
    });

    it('shows the message of the host in place of the empty text', async () => {
      const el = document.createElement('ui9000-network-graph') as Shadowed;
      el.message = 'Pick a dataset';
      el.setAttribute('data', JSON.stringify({ nodes: [], links: [] }));
      document.body.append(el);
      await el.updateComplete;
      await flush();
      await el.updateComplete;

      expect(text(el, '.stage-message')).toBe('Pick a dataset');
      expect(el.shadowRoot.querySelector('.empty')).toBeNull();

      el.remove();
    });
  });
});

describe('network graph toggles', () => {
  it('turn off with the attribute value "false", and show-connections stays off then', () => {
    const el = document.createElement('ui9000-network-graph') as HTMLElement & {
      showLegend: boolean;
      showTooltip: boolean;
      showConnections: boolean;
    };
    el.setAttribute('show-legend', 'false');
    el.setAttribute('show-tooltip', 'false');
    el.setAttribute('show-connections', 'false');
    expect([el.showLegend, el.showTooltip, el.showConnections]).toEqual([false, false, false]);
    const on = document.createElement('ui9000-network-graph') as typeof el;
    on.setAttribute('show-connections', '');
    expect([on.showLegend, on.showTooltip, on.showConnections]).toEqual([true, true, true]);
  });
});
