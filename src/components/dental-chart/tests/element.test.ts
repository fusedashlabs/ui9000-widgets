import { beforeAll, describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/dental-chart.figma.json';

type Host = HTMLElement & {
  shadowRoot: ShadowRoot;
  updateComplete: Promise<unknown>;
  view: string;
};

beforeAll(async () => {
  const { registerDentalChart } = await import('../index.js');
  registerDentalChart();
});

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function mount(data: unknown = fixture, attrs: Record<string, string> = {}): Promise<Host> {
  const host = document.createElement('ui9000-dental-chart') as Host;
  host.setAttribute('data', JSON.stringify(data));
  for (const [key, value] of Object.entries(attrs)) host.setAttribute(key, value);
  document.body.appendChild(host);
  await host.updateComplete;
  await frame();
  await host.updateComplete;
  return host;
}

const listen = <T>(host: Host, name: string): T[] => {
  const seen: T[] = [];
  host.addEventListener(name, (e) => seen.push((e as CustomEvent<T>).detail));
  return seen;
};

const toothEl = (host: Host, id: number) => host.shadowRoot.querySelector<SVGGElement>(`.tooth[data-tooth="${id}"]`)!;

describe('ui9000-dental-chart', () => {
  it('draws the 32 teeth from the front with their numbers and groups', async () => {
    const host = await mount();
    const svg = host.shadowRoot.querySelector('svg.dental.front');
    expect(svg).toBeTruthy();
    expect(host.shadowRoot.querySelectorAll('.tooth')).toHaveLength(32);
    expect(toothEl(host, 16).querySelector('.num')?.textContent).toBe('16');
    expect([...host.shadowRoot.querySelectorAll('.group')].map((g) => g.textContent)).toContain('Incisors');
    expect(host.shadowRoot.querySelector('.perio .pocket')).toBeTruthy();
  });

  it('marks missing teeth, implants and statuses', async () => {
    const host = await mount();
    expect(toothEl(host, 18).classList.contains('missing')).toBe(true);
    expect(toothEl(host, 36).querySelector('.implant')).toBeTruthy();
    expect(toothEl(host, 17).classList.contains('has-status')).toBe(true);
    expect(toothEl(host, 17).querySelector('.crown')?.getAttribute('fill')).toBe('#F2557F');
    expect(toothEl(host, 17).getAttribute('aria-label')).toContain('Caries');
  });

  it('lists the lines, the statuses and the restorations in use in the legend', async () => {
    const host = await mount();
    const legend = host.shadowRoot.querySelector('.legend')?.textContent ?? '';
    for (const word of ['Probing depth', 'Gingival margin', 'Caries', 'Needs treatment', 'Ceramic crown', 'Metal crown', 'Implant', 'Missing']) {
      expect(legend).toContain(word);
    }
  });

  it('switches to the arch view from the toolbar and says so', async () => {
    const host = await mount();
    const changes = listen<{ view: string }>(host, 'view-change');
    const arch = [...host.shadowRoot.querySelectorAll<HTMLButtonElement>('.view')].find((b) => b.textContent?.trim() === 'Arch')!;
    arch.click();
    await host.updateComplete;
    expect(changes).toEqual([{ view: 'arch' }]);
    expect(host.view).toBe('arch');
    expect(host.getAttribute('view')).toBe('arch');
    expect(host.shadowRoot.querySelector('svg.dental.arch')).toBeTruthy();
    expect(host.shadowRoot.querySelectorAll('.tooth')).toHaveLength(32);
    // the perio lines belong to the front view
    expect(host.shadowRoot.querySelector('.legend')?.textContent).not.toContain('Probing depth');
  });

  it('selects a tooth on click and clears it on a second click', async () => {
    const host = await mount();
    const picks = listen<{ id: number | null; label: string; name: string }>(host, 'tooth-select');
    toothEl(host, 16).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await host.updateComplete;
    expect(picks[0]).toEqual({ id: 16, label: '16', name: 'Upper right first molar' });
    expect(toothEl(host, 16).classList.contains('selected')).toBe(true);
    expect(toothEl(host, 16).getAttribute('aria-pressed')).toBe('true');
    toothEl(host, 16).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await host.updateComplete;
    expect(picks[1]).toEqual({ id: null, label: '', name: '' });
    expect(toothEl(host, 16).classList.contains('selected')).toBe(false);
  });

  it('selects with Enter from the keyboard', async () => {
    const host = await mount();
    const picks = listen<{ id: number | null }>(host, 'tooth-select');
    toothEl(host, 21).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(picks[0]?.id).toBe(21);
  });

  it('starts from selected-tooth in the chart numbering and relabels with numbering', async () => {
    const host = await mount(fixture, { numbering: 'universal', 'selected-tooth': '3' });
    // the fixture's FDI numbers read as Universal only where they are 1–32: 16 is Universal 16 (FDI 28)
    expect(toothEl(host, 16).classList.contains('selected')).toBe(true);
    expect(toothEl(host, 16).querySelector('.num')?.textContent).toBe('3');
  });

  it('opens the tooltip with the tooth and its measurements', async () => {
    const host = await mount();
    toothEl(host, 16).dispatchEvent(new MouseEvent('mouseenter', { clientX: 10, clientY: 10 }));
    const tip = document.querySelector('[data-ui9000-chart-tooltip]');
    expect(tip?.textContent).toContain('Upper right first molar');
    expect(tip?.textContent).toContain('3 · 5 · 6 mm');
    toothEl(host, 16).dispatchEvent(new MouseEvent('mouseleave'));
  });

  it('hides the toolbar and the legend on request', async () => {
    const host = await mount(fixture, { 'show-toolbar': 'false', 'show-legend': 'false' });
    expect(host.shadowRoot.querySelector('.views')).toBeNull();
    expect(host.shadowRoot.querySelector('.legend')).toBeNull();
  });

  it('says No data when no tooth can be read', async () => {
    const host = await mount({ teeth: [] });
    expect(host.shadowRoot.querySelector('.empty')?.textContent).toContain('No data');
    expect(host.shadowRoot.querySelector('svg.dental')).toBeNull();
  });
});
