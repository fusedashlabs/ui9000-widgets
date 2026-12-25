// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Ui9000AircraftSeatMap } from '../index.js';
import '../index.js';
import { allowViewEvent, createSeatMapView } from '../render/view.js';

async function mount(data: unknown, attrs: Record<string, string> = {}): Promise<ShadowRoot> {
  const el = document.createElement('ui9000-aircraft-seat-map');
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.setAttribute('data', JSON.stringify(data));
  document.body.appendChild(el);
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('ui9000-aircraft-seat-map', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws every seat with its status and sums them up', async () => {
    const root = await mount({ name: 'Flight 1204', aircraft: 'a320', booked: ['12A', '12B'], selected: ['15B'], removed: ['33E', '33F'] });
    expect(root.querySelectorAll('.plane .seat')).toHaveLength(158);
    expect(root.querySelectorAll('.plane .booked')).toHaveLength(2);
    expect(root.querySelector('[data-seat="15B"]')?.classList.contains('selected')).toBe(true);
    expect(root.querySelectorAll('.overwing-exit')).toHaveLength(2);
    expect(root.querySelector('.widget-title')?.textContent).toContain('Flight 1204');
    expect(root.querySelector('.plane')?.getAttribute('aria-label')).toBe(
      'Seat map: Flight 1204 · 158 seats · 2 booked · 1 of 1 selected. 16 business, 142 economy.',
    );
  });

  it('is titled by the aircraft when it has no name', async () => {
    const root = await mount({ economyRows: 80 });
    expect(root.querySelector('.widget-title')?.textContent).toContain('Boeing 737 MAX 10');
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('showing 50 of 84 rows');
  });

  it('draws the exits, lavatories and galleys the data lists', async () => {
    const count = (root: ShadowRoot, selector: string) => root.querySelectorAll(`.plane ${selector}`).length;
    const drawn = (root: ShadowRoot) => ['.overwing-exit', '.exit-door', '.lavatory', '.galley'].map((s) => count(root, s));
    expect(drawn(await mount({ aircraft: '737-max-10' }))).toEqual([2, 1, 4, 3]);
    expect(drawn(await mount({ aircraft: 'a320' }))).toEqual([2, 0, 3, 2]);
    expect(drawn(await mount({ aircraft: 'a318' }))).toEqual([1, 0, 3, 2]);
    expect(
      drawn(
        await mount({
          overwingExits: [17],
          exitDoors: [28],
          front: [null, 'galley'],
          beforeRearDoors: ['lavatory', 'galley'],
          back: ['lavatory', 'lavatory', 'galley'],
        }),
      ),
    ).toEqual([1, 1, 3, 3]);
    expect(drawn(await mount({ overwingExits: [], exitDoors: [], front: [], beforeRearDoors: [], back: [] }))).toEqual([0, 0, 0, 0]);
  });

  it('names the plane only in the title, and reads out the name the data gives it', async () => {
    const texts = (root: ShadowRoot) => [
      root.querySelector('.widget-title')?.textContent?.trim() ?? '',
      root.querySelector('.widget-subtitle')?.textContent?.trim(),
      root.querySelector('.plane')?.getAttribute('aria-label')?.split(' · 0 of')[0],
    ];
    const short = { aircraft: 'a320', businessRows: 2, economyRows: 15 };
    const line = '98 seats · 0 of 1 selected';
    const off = { 'show-header': 'false' };
    expect(texts(await mount({ ...short, name: 'Airbus A318' }))).toEqual(['Airbus A318', line, 'Seat map: Airbus A318 · 98 seats']);
    expect(texts(await mount({ ...short, name: 'Flight 1204' }))).toEqual(['Flight 1204', line, 'Seat map: Flight 1204 · 98 seats']);
    expect(texts(await mount({ ...short, name: 'Airbus A318' }, off))).toEqual(['', line, 'Seat map: Airbus A318 · 98 seats']);
    expect(texts(await mount(short, { ...off, 'chart-title': 'Airbus A318' }))).toEqual(['', line, 'Seat map: Airbus A318 · 98 seats']);
    expect(texts(await mount(short, off))).toEqual(['', line, 'Seat map: 98 seats']);
  });

  it('starts the line under the title with the subtitle, from the attribute or the data', async () => {
    const line = async (data: object, attrs = {}) => {
      const root = await mount({ economyRows: 11, booked: ['4C'], ...data }, attrs);
      expect(root.querySelector('.plane')?.getAttribute('aria-label')).toContain(root.querySelector('.widget-subtitle')!.textContent!.trim());
      return root.querySelector('.widget-subtitle')?.textContent?.trim();
    };
    const counts = '82 seats · 1 booked · 0 of 1 selected';
    expect(await line({ subtitle: ' to Boston ' })).toBe(`to Boston · ${counts}`);
    expect(await line({ subtitle: 'to Boston' }, { 'chart-subtitle': 'Gate B12', 'show-header': 'false' })).toBe(`Gate B12 · ${counts}`);
    expect(await line({ subtitle: 'to Boston' }, { 'chart-subtitle': '' })).toBe(`to Boston · ${counts}`);
    for (const subtitle of [undefined, '', '  ', 7, ['x']]) expect(await line({ subtitle })).toContain(counts);
    expect(await line({ subtitle: null })).toBe(counts);
  });

  it('has a legend, off with show-legend="false"', async () => {
    expect((await mount({})).querySelectorAll('.legend li')).toHaveLength(6);
    expect((await mount({}, { 'show-legend': 'false' })).querySelector('.legend')).toBeNull();
  });

  it('folds the legend to its title and opens it again', async () => {
    const root = await mount({});
    const el = root.host as Ui9000AircraftSeatMap;
    const title = root.querySelector<HTMLButtonElement>('#legend-plane')!;
    expect(title.getAttribute('aria-expanded')).toBe('true');
    title.click();
    await el.updateComplete;
    expect(root.querySelectorAll('.legend li')).toHaveLength(0);
    expect(title.getAttribute('aria-expanded')).toBe('false');
    title.click();
    await el.updateComplete;
    expect(root.querySelectorAll('.legend li')).toHaveLength(6);
  });

  it('makes room for half the legend when the wing is in its way, and for all of it only in a narrow card', async () => {
    const placed = async (width: number, height: number) => {
      // jsdom has no layout: the sizes of the card's body and of the legend.
      const size = (body: number, legend: number) =>
        function (this: HTMLElement) {
          return this.classList.contains('widget-body') ? body : this.classList.contains('legend') ? legend : 0;
        };
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(size(width, 130));
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(size(height, 252));
      const root = await mount({ aircraft: 'a320' });
      await (root.host as Ui9000AircraftSeatMap).updateComplete;
      const space = root.querySelector<HTMLElement>('.widget-body')!.style.getPropertyValue('--legend-space');
      return [space, root.querySelector('.legend')!.classList.contains('beside')];
    };
    expect(await placed(886, 882)).toEqual(['0px', true]);
    expect(await placed(572, 574)).toEqual(['132px', true]);
    expect(await placed(340, 603)).toEqual(['264px', false]);
    // Too low for the half step: the wing would still be in the way.
    expect(await placed(886, 330)).toEqual(['264px', false]);
  });

  it('has zoom buttons, off with show-zoom="false"', async () => {
    const root = await mount({});
    expect([...root.querySelectorAll('.zoom-button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Reset view', 'Zoom in', 'Zoom out']);
    expect(root.querySelector('.reset-button')?.hasAttribute('inert')).toBe(true);
    expect((await mount({}, { 'show-zoom': 'false' })).querySelector('.zoom-button')).toBeNull();
  });

  it('zooms only with Ctrl or Cmd and the wheel, and leaves one finger to the page until zoomed', () => {
    expect(allowViewEvent({ type: 'wheel' }, true)).toBe(false);
    expect(allowViewEvent({ type: 'wheel', ctrlKey: true }, false)).toBe(true);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 1 } }, false)).toBe(false);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 2 } }, false)).toBe(true);
    expect(allowViewEvent({ type: 'touchstart', touches: { length: 1 } }, true)).toBe(true);
    expect(allowViewEvent({ type: 'mousedown', button: 2 }, true)).toBe(false);
    expect(allowViewEvent({ type: 'dblclick' }, false)).toBe(true);
    expect(allowViewEvent({ type: 'dblclick', altKey: true }, true)).toBe(false);
  });

  it('moves along a zoomed plane with the wheel, and gives the page its own scrolls', () => {
    const card = document.body.appendChild(document.createElement('div'));
    card.innerHTML = '<svg><g></g></svg>';
    const svg = card.querySelector('svg')!;
    const layer = svg.querySelector('g')!;
    const view = createSeatMapView(svg, layer, 1200, () => {});
    /** Whether the plane took the wheel event, `at` milliseconds in. */
    const wheel = (at: number, deltaY: number, on: Element = svg, init: { ctrlKey?: boolean; deltaX?: number } = {}) => {
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, composed: true, ...init });
      Object.defineProperty(event, 'timeStamp', { value: at });
      on.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(wheel(0, 50)).toBe(false); // the whole plane in view
    expect(wheel(1000, -400, svg, { ctrlKey: true })).toBe(true);
    const zoomed = layer.getAttribute('transform');
    expect(wheel(1500, 5, svg, { deltaX: 50 })).toBe(false); // sideways
    expect(layer.getAttribute('transform')).toBe(zoomed);
    const across = () => layer.getAttribute('transform')!.split(',')[0];
    const before = across();
    expect(wheel(2000, 50, svg, { deltaX: 20 })).toBe(true); // a crooked swipe goes straight
    expect(layer.getAttribute('transform')).not.toBe(zoomed);
    expect(across()).toBe(before);
    expect(wheel(2050, 1e5)).toBe(true); // to the tail
    expect(wheel(2100, 50)).toBe(true); // the same scroll does not run on into the page
    expect(wheel(3000, 50)).toBe(false); // a new one does
    expect(wheel(4000, -50, document.body)).toBe(false);
    expect(wheel(4050, -50)).toBe(false); // began on the page
    expect(wheel(5000, -50)).toBe(true);
    view.destroy();
    expect(wheel(6000, -50)).toBe(false);
    card.remove();
  });

  it('selects free seats by click and key, tells the host, and leaves booked ones', async () => {
    const root = await mount({ aircraft: 'a320', booked: ['12A'], selected: ['15B'], maxSelected: 0 });
    const el = root.host as Ui9000AircraftSeatMap;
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
    el.setAttribute('data', JSON.stringify({ aircraft: 'a320', booked: ['12A', '13A'], selected: ['15B'], maxSelected: 0 }));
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
    const root = await mount({ selected: ['7A'], maxSelected: 0 });
    const el = root.host as Ui9000AircraftSeatMap;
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
    const el = root.host as Ui9000AircraftSeatMap;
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

  it('counts towards the seats there are to pick when maxSelected is higher', async () => {
    const line = async (data: object) => (await mount({ aircraft: 'a320', maxSelected: 300, ...data })).querySelector('.widget-subtitle')?.textContent;
    expect(await line({ booked: ['7A', '12A', '12B'] })).toContain('157 seats · 2 booked · 0 of 155 selected');
  });

  it('moves the selection with maxSelected 1, in one event', async () => {
    const root = await mount({ booked: ['7A', '8A'], selected: ['7A'], maxSelected: 1 });
    const el = root.host as Ui9000AircraftSeatMap;
    const sent: unknown[] = [];
    el.addEventListener('ui9000-select', (event) => sent.push((event as CustomEvent).detail));
    const click = async (id: string) => {
      root.querySelector(`[data-seat="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await el.updateComplete;
    };
    expect(root.querySelector('[data-seat="7C"]')?.hasAttribute('aria-disabled')).toBe(false);
    await click('8A'); // booked: the selection stays
    await click('7C');
    expect(sent).toEqual([{ id: '7C', seatClass: 'economy', selected: true, seats: ['7C'] }]);
    expect(root.querySelector('[data-seat="7A"]')?.classList.contains('booked')).toBe(true);
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('2 booked · 1 of 1 selected');
    await click('7C');
    expect(sent.at(-1)).toEqual({ id: '7C', seatClass: 'economy', selected: false, seats: [] });
    expect(root.querySelector('.widget-subtitle')?.textContent).toContain('0 of 1 selected');
  });

  it('never selects a restricted seat, and explains it in the legend only when there is one', async () => {
    const root = await mount({ restricted: ['7A'], removed: ['7B'] });
    root.querySelector('[data-seat="7A"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await (root.host as Ui9000AircraftSeatMap).updateComplete;
    expect(root.querySelector('.plane .selected')).toBeNull();
    expect(root.querySelector('[data-seat="7A"] .seat-dash')).not.toBeNull();
    expect(root.querySelector('[data-seat="7B"]')).toBeNull();
    expect(root.querySelector('.legend')?.textContent).toContain('Restricted');
    expect((await mount({})).querySelector('.legend')?.textContent).not.toContain('Restricted');
  });

  it('keeps the middle business seats of six empty, apart from restricted ones', async () => {
    const root = await mount({ businessLetters: [...'ABCDEF'] });
    root.querySelector('[data-seat="1B"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await (root.host as Ui9000AircraftSeatMap).updateComplete;
    expect(root.querySelector('.plane .selected')).toBeNull();
    expect(root.querySelectorAll('.plane .keptEmpty')).toHaveLength(8);
    expect(root.querySelector('.seat-dash')).toBeNull();
    expect(root.querySelector('[data-seat="1B"]')?.getAttribute('aria-label')).toBe('Seat 1B, Business, Kept empty');
    expect(root.querySelector('.legend')?.textContent).toContain('Kept empty');
    expect(root.querySelector('.legend')?.textContent).not.toContain('Restricted');
  });

  it('marks accessible seats whatever their status, and in the legend only when there are some', async () => {
    const root = await mount({ accessible: ['7c', '7D', '8C', '9C'], booked: ['7D'], restricted: ['8C'], removed: ['9C'] });
    const seat = (id: string) => root.querySelector(`[data-seat="${id}"]`);
    expect([...root.querySelectorAll('.plane .seat-mark')].map((m) => m.closest('.seat')!.getAttribute('data-seat'))).toEqual(['7C', '7D', '8C']);
    expect(seat('8C')?.querySelector('.seat-dash')).toBeNull();
    expect(seat('7C')?.getAttribute('aria-label')).toBe('Seat 7C, Economy, Accessible, Available');
    seat('7C')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    seat('8C')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await (root.host as Ui9000AircraftSeatMap).updateComplete;
    expect([...root.querySelectorAll('.plane .selected')].map((s) => s.getAttribute('data-seat'))).toEqual(['7C']);
    expect(seat('7C')?.querySelector('.seat-mark')).not.toBeNull();
    expect(root.querySelector('.legend')?.textContent).toContain('Accessible');
    expect((await mount({ accessible: ['99Z'] })).querySelector('.legend')?.textContent).not.toContain('Accessible');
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
