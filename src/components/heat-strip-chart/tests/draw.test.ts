import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/heat-strip.few.json';
import { heatStripInk, heatStripShades, normalizeHeatStripData, type HeatStripFusePayload } from '../lib/index.js';
import { renderHeatStripChart, type RenderHeatStripOptions } from '../render/draw.js';

const model = normalizeHeatStripData(fixture as unknown as HeatStripFusePayload);

function draw(extra: Partial<RenderHeatStripOptions> = {}): HTMLElement {
  const container = document.createElement('div');
  renderHeatStripChart(container, {
    model,
    width: 900,
    height: 480,
    theme: DEFAULT_THEME,
    shades: heatStripShades('default', 'light'),
    ink: heatStripInk('light'),
    ...extra,
  });
  return container;
}

const rowNames = (c: HTMLElement) => [...c.querySelectorAll('.hs-row')].map((g) => g.getAttribute('data-key'));
const focusText = (c: HTMLElement) => c.querySelector('.hs-focus')!.textContent;
const enter = (el: Element) => el.dispatchEvent(new MouseEvent('mouseenter'));
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('renderHeatStripChart', () => {
  it('draws a row per category, a cell per value, the key, and the ends of each row', () => {
    const container = draw();
    expect(rowNames(container)).toEqual(model.rows.map((r) => r.key));
    const cells = model.rows.reduce((a, r) => a + r.cells.length, 0);
    expect(container.querySelectorAll('.hs-cells rect')).toHaveLength(cells);
    expect(container.querySelectorAll('.hs-key-item').length).toBeGreaterThan(1);
    expect(container.querySelector('.hs-key')!.textContent).toMatch(/^Requests1–/);
    const first = container.querySelector('.hs-row .hs-ends')!.textContent;
    expect(first).toBe(`${model.rows[0]!.min}${model.rows[0]!.max}`);
    expect(container.querySelectorAll('.hs-median')).toHaveLength(model.rows.length);
  });

  it('shades a bigger count darker', () => {
    const container = draw();
    const rects = [...container.querySelectorAll<SVGRectElement>('.hs-cells rect')];
    const shades = heatStripShades('default', 'light');
    const fillAt = (count: number) => rects.find((r) => Number(r.getAttribute('data-count')) === count)!.getAttribute('fill');
    const counts = rects.map((r) => Number(r.getAttribute('data-count')));
    expect(shades.indexOf(fillAt(Math.max(...counts))!)).toBeGreaterThan(shades.indexOf(fillAt(Math.min(...counts))!));
  });

  it('brings a hovered row forward and reads it in place of the key', () => {
    const container = draw();
    const rows = container.querySelectorAll('.hs-row');
    enter(rows[1]!);
    const row = model.rows[1]!;
    expect(focusText(container)).toContain(row.name);
    expect(focusText(container)).toContain(`median ${row.median}`);
    expect((container.querySelector('.hs-key') as HTMLElement).style.visibility).toBe('hidden');
    expect(rows[0]!.getAttribute('opacity')).toBe('0.35');
    expect(rows[1]!.getAttribute('opacity')).toBe('1');
    rows[1]!.dispatchEvent(new MouseEvent('mouseleave'));
    expect((container.querySelector('.hs-focus') as HTMLElement).style.visibility).toBe('hidden');
    expect(rows[0]!.getAttribute('opacity')).toBe('1');
  });

  it('holds a clicked row, releases on empty space, and reports both', () => {
    const onPin = vi.fn();
    const container = draw({ onPin });
    const rows = container.querySelectorAll('.hs-row');
    click(rows[2]!);
    rows[2]!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(onPin).toHaveBeenLastCalledWith(model.rows[2]!.key);
    expect(focusText(container)).toContain(model.rows[2]!.name);
    click(container.querySelector('.hs-scroll')!);
    expect(onPin).toHaveBeenLastCalledWith(null);
    expect(rows[0]!.getAttribute('opacity')).toBe('1');
  });

  it('starts with the row it is given held', () => {
    const container = draw({ pinned: model.rows[3]!.key });
    expect(focusText(container)).toContain(model.rows[3]!.name);
    expect(draw({ pinned: 'nobody' }).querySelector('.hs-focus')!.textContent).toBe('');
  });

  it('keeps the sort buttons at any width, once there are rows to sort', () => {
    for (const width of [900, 480, 300, 140]) expect(draw({ width }).querySelectorAll('.hs-sort button')).toHaveLength(4);
    expect(draw({ model: { ...model, rows: model.rows.slice(0, 1) } }).querySelector('.hs-sort')).toBeNull();
  });

  it('asks the element to sort, or draws itself again in the new order', () => {
    const onSort = vi.fn();
    const asked = draw({ onSort });
    click(asked.querySelector('[data-sort="name"]')!);
    expect(onSort).toHaveBeenCalledWith('name');

    const alone = draw();
    click(alone.querySelector('[data-sort="median"]')!);
    const medians = [...model.rows].sort((a, b) => a.median - b.median).map((r) => r.key);
    expect(rowNames(alone)).toEqual(medians);
    expect(alone.querySelector('[data-sort="median"]')!.getAttribute('aria-checked')).toBe('true');
  });

  it('shows the value and count of a hovered cell', () => {
    const onHover = vi.fn();
    const container = draw({ onHover });
    enter(container.querySelector('.hs-cells rect')!);
    const { row, cell } = onHover.mock.calls[0]![0];
    expect(row.key).toBe(model.rows[0]!.key);
    expect(cell).toEqual(model.rows[0]!.cells[0]);
  });

  it('leaves out the key when asked, and draws nothing in too small a frame', () => {
    expect(draw({ showKey: false }).querySelector('.hs-key')).toBeNull();
    expect(draw({ width: 100 }).children).toHaveLength(0);
  });
});
