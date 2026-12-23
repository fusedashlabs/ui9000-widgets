// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import type { Ui9000SeatMap } from '../index.js';
import '../index.js';
import { allowViewEvent } from '../render/view.js';

async function mount(data: unknown, attrs: Record<string, string> = {}): Promise<ShadowRoot> {
  const el = document.createElement('ui9000-seat-map');
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.setAttribute('data', JSON.stringify(data));
  document.body.appendChild(el);
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('ui9000-seat-map', () => {
  it('draws every seat with its status and sums them up', async () => {
    const root = await mount({ name: 'Flight 1204', aircraft: 'a320', booked: ['12A', '12B'], selected: ['15B'], removed: ['34A', '34B', '34C'] });
    expect(root.querySelectorAll('.plane .seat')).toHaveLength(163);
    expect(root.querySelectorAll('.plane .booked')).toHaveLength(2);
    expect(root.querySelector('[data-seat="15B"]')?.classList.contains('selected')).toBe(true);
    expect(root.querySelectorAll('.overwing-exit')).toHaveLength(2);
    expect(root.querySelector('.widget-title')?.textContent).toContain('Flight 1204');
    expect(root.querySelector('.plane')?.getAttribute('aria-label')).toBe(
      'Seat map: Airbus A320 · 163 seats · 2 booked · 1 selected. 16 business, 147 economy.',
    );
  });

  it('is titled by the aircraft when it has no name', async () => {
    const root = await mount({ economyRows: 80 });
    expect(root.querySelector('.widget-title')?.textContent).toContain('Boeing 737 MAX 10');
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('showing 50 of 84 rows');
  });

  it('has a legend, off with show-legend="false"', async () => {
    expect((await mount({})).querySelectorAll('.legend li')).toHaveLength(6);
    expect((await mount({}, { 'show-legend': 'false' })).querySelector('.legend')).toBeNull();
  });

  it('has zoom buttons, off with show-zoom="false"', async () => {
    const root = await mount({});
    expect([...root.querySelectorAll('.zoom-button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Reset view', 'Zoom in', 'Zoom out']);
    expect(root.querySelector('.reset-button')?.hasAttribute('inert')).toBe(true);
    expect((await mount({}, { 'show-zoom': 'false' })).querySelector('.zoom-button')).toBeNull();
  });

  it('leaves the wheel and one finger to the page until zoomed', () => {
    expect(allowViewEvent({ type: 'wheel' }, true)).toBe(false);
    expect(allowViewEvent({ type: 'wheel', ctrlKey: true }, false)).toBe(true);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 1 } }, false)).toBe(false);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 2 } }, false)).toBe(true);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 1 } }, true)).toBe(true);
    expect(allowViewEvent({ type: 'mousedown', button: 2 }, true)).toBe(false);
    expect(allowViewEvent({ type: 'dblclick' }, false)).toBe(true);
    expect(allowViewEvent({ type: 'dblclick', altKey: true }, true)).toBe(false);
  });

  it('selects free seats by click and key, tells the host, and leaves booked ones', async () => {
    const root = await mount({ aircraft: 'a320', booked: ['12A'], selected: ['15B'] });
    const el = root.host as Ui9000SeatMap;
    const seat = (id: string) => root.querySelector<SVGGElement>(`[data-seat="${id}"]`)!;
    const click = (id: string) => seat(id).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    const key = (id: string, k: string) => seat(id).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    const sent: unknown[] = [];
    el.addEventListener('ui9000-select', (event) => sent.push((event as CustomEvent).detail));

    click('12A');
    expect(sent).toEqual([]);
    click('12B');
    key('15B', 'Enter');
    await el.updateComplete;
    expect(sent).toEqual([
      { id: '12B', seatClass: 'economy', selected: true, seats: ['12B', '15B'] },
      { id: '15B', seatClass: 'economy', selected: false, seats: ['12B'] },
    ]);
    expect(seat('12B').getAttribute('aria-checked')).toBe('true');
    expect(seat('15B').classList.contains('available')).toBe(true);
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('1 booked · 1 selected');

    key('12B', 'ArrowRight');
    await el.updateComplete;
    expect(root.querySelectorAll('.seat[tabindex="0"]')).toHaveLength(1);
    expect(seat('12C').getAttribute('tabindex')).toBe('0');

    // new bookings keep the viewer's seat; a new selection in the data replaces it
    el.setAttribute('data', JSON.stringify({ aircraft: 'a320', booked: ['12A', '13A'], selected: ['15B'] }));
    await el.updateComplete;
    expect([...root.querySelectorAll('.plane .selected')].map((s) => s.getAttribute('data-seat'))).toEqual(['12B']);
    el.setAttribute('data', JSON.stringify({ aircraft: 'a320', booked: ['12B'], selected: ['15B'] }));
    await el.updateComplete;
    expect(seat('12B').classList.contains('booked')).toBe(true);
    el.setAttribute('data', JSON.stringify({ aircraft: 'a320', selected: ['20F'] }));
    await el.updateComplete;
    expect([...root.querySelectorAll('.plane .selected')].map((s) => s.getAttribute('data-seat'))).toEqual(['20F']);
  });

  it('goes back to the seats in the data with resetSelection()', async () => {
    const root = await mount({ selected: ['7A'] });
    const el = root.host as Ui9000SeatMap;
    const click = (id: string) => root.querySelector(`[data-seat="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const picked = () => [...root.querySelectorAll('.plane .selected')].map((s) => s.getAttribute('data-seat'));
    click('7B');
    expect(el.selectionChanged).toBe(true);
    click('7B');
    expect(el.selectionChanged).toBe(false);
    click('7A');
    click('9C');
    await el.updateComplete;
    expect(picked()).toEqual(['9C']);
    el.resetSelection();
    await el.updateComplete;
    expect([picked(), el.selectionChanged]).toEqual([['7A'], false]);
  });

  it('stops at maxSelected until a seat is let go', async () => {
    const root = await mount({ selected: ['7A'], maxSelected: 2 });
    const el = root.host as Ui9000SeatMap;
    const sent: string[][] = [];
    el.addEventListener('ui9000-select', (event) => sent.push((event as CustomEvent).detail.seats));
    const click = async (id: string) => {
      root.querySelector(`[data-seat="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
    };
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('1 of 2 selected');
    await click('7B');
    await click('7C');
    expect(sent).toEqual([['7A', '7B']]);
    expect(root.querySelector('[data-seat="7C"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(root.querySelector('[data-seat="7A"]')?.hasAttribute('aria-disabled')).toBe(false);
    await click('7A');
    await click('7C');
    expect(sent.at(-1)).toEqual(['7B', '7C']);
    // a lower limit takes nothing away
    el.setAttribute('data', JSON.stringify({ selected: ['7A'], maxSelected: 1 }));
    await el.updateComplete;
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('2 of 1 selected');
  });

  it('never selects an unavailable seat, and explains it in the legend only when there is one', async () => {
    const root = await mount({ unavailable: ['7A'], removed: ['7B'] });
    root.querySelector('[data-seat="7A"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await (root.host as Ui9000SeatMap).updateComplete;
    expect(root.querySelector('.plane .selected')).toBeNull();
    expect(root.querySelector('[data-seat="7A"] .seat-cross')).not.toBeNull();
    expect(root.querySelector('[data-seat="7B"]')).toBeNull();
    expect(root.querySelector('.legend')?.textContent).toContain('Unavailable');
    expect((await mount({})).querySelector('.legend')?.textContent).not.toContain('Unavailable');
  });

  it('is a picture with selectable="false"', async () => {
    const root = await mount({}, { selectable: 'false' });
    root.querySelector('[data-seat="7A"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(root.querySelector('.plane .selected')).toBeNull();
    expect(root.querySelector('.plane')?.getAttribute('role')).toBe('img');
    expect(root.querySelector('.plane [tabindex]')).toBeNull();
  });

  it('says so when there is no data', async () => {
    const root = await mount([]);
    expect(root.querySelector('.plane')).toBeNull();
    expect(root.querySelector('.empty')).not.toBeNull();
  });
});
