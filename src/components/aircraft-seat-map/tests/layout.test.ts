import { describe, expect, it } from 'vitest';

import {
  layoutSeatMap,
  mapPath,
  MAX_ROWS,
  MIN_ROWS,
  normalizeAircraftSeatMap,
  placeParts,
  resolveAircraft,
  seatBeside,
  SEAT_MAP_AIRCRAFT,
} from '../lib/index.js';

const boeing = SEAT_MAP_AIRCRAFT['737-max-10'];
const airbus = SEAT_MAP_AIRCRAFT.a320;

describe('seat map layout', () => {
  it('lands on the design with the usual rows', () => {
    const b = layoutSeatMap(boeing, { business: 4, economy: 27 });
    expect([b.wingShift, b.tailShift, b.height]).toEqual([0, 0, 1200]);
    expect(b.rows.map((r) => r.number)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    // positions read off the 737 export
    expect(b.rows[4].y).toBeCloseTo(291.66, 1);
    expect(b.rows[16].y).toBeCloseTo(557.41, 1);
    expect(b.rows[30].y).toBeCloseTo(864.63, 1);
    expect(b.exits[0]).toBeCloseTo(544.93, 1);
    expect(b.exits[1]).toBeCloseTo(603.27, 1);

    const a = layoutSeatMap(airbus, { business: 4, economy: 25 });
    expect([a.wingShift, a.tailShift]).toEqual([0, 0]);
    // positions read off the A320 export
    expect(a.rows[4].y).toBeCloseTo(302.09, 1);
    expect(a.rows.at(-1)!.y).toBeCloseTo(810.34, 1);
    expect(a.exits[0]).toBeCloseTo(405.18, 1);
    expect(a.exits[1]).toBeCloseTo(436.79, 1);
  });

  it.each([boeing, airbus])('centres the seats of both cabins on the row numbers ($label)', (aircraft) => {
    for (const businessLetters of [undefined, [...'ABCDEF']]) {
      const { layout } = normalizeAircraftSeatMap({ aircraft: aircraft.id, businessLetters });
      for (const row of layout.rows) {
        row.seats.forEach(({ x }, i) => {
          const across = row.seats.at(-1 - i)!.x + 12;
          expect((x + across) / 2, `row ${row.number}`).toBeCloseTo(aircraft.centerX, 1);
        });
      }
    }
  });

  it('numbers every row once', () => {
    const rows = layoutSeatMap(airbus, { business: 4, economy: 25 }).rows.map((r) => r.number);
    expect(rows).toEqual([1, 2, 3, 4, ...Array.from({ length: 25 }, (_, i) => i + 10)]);
  });

  it('fills every row, with either cabin alone too, until the data removes seats', () => {
    const last = (payload: object) => normalizeAircraftSeatMap({ aircraft: 'a320', ...payload }).layout.rows.at(-1)!.seats.map((s) => s.id);
    expect(last({})).toEqual(['34A', '34B', '34C', '34D', '34E', '34F']);
    expect(last({ removed: ['34A', '34B', '34C'] })).toEqual(['34D', '34E', '34F']);
    expect(last({ businessRows: 15, economyRows: 0 })).toEqual(['15A', '15C', '15D', '15F']);
  });

  it('grows and shrinks the plane with its rows, wings on the exits', () => {
    const more = layoutSeatMap(boeing, { business: 4, economy: 34 });
    const fewer = layoutSeatMap(boeing, { business: 2, economy: 15 });
    expect(more.tailShift).toBeGreaterThan(more.wingShift);
    expect(more.wingShift).toBeGreaterThan(0);
    expect(fewer.tailShift).toBeLessThan(fewer.wingShift);
    expect(fewer.wingShift).toBeLessThan(0);
    expect(more.exits[0] - more.wingShift).toBeCloseTo(544.93, 1);
    expect(fewer.exits[0] - fewer.wingShift).toBeCloseTo(544.93, 1);
  });

  it.each([boeing, airbus])('never overlaps or drops anything at any count ($label)', (aircraft) => {
    for (let business = 0; business <= MAX_ROWS; business += 1) {
      for (let economy = Math.max(0, MIN_ROWS - business); business + economy <= MAX_ROWS; economy += 1) {
        const l = layoutSeatMap(aircraft, { business, economy });
        const at = `${business}+${economy}`;
        const seats = l.rows.flatMap((r) => r.seats);
        expect(l.rows.length, at).toBe(business + economy);
        expect(new Set(seats.map((s) => s.id)).size, at).toBe(seats.length);
        expect(l.exits, at).toHaveLength(2);
        for (const exit of l.exits) {
          for (const row of l.rows) {
            // seat bottom to exit top, or exit bottom to seat top (the design itself leaves 2.4)
            const clear = row.y > exit ? row.y - (exit + 7.13) : exit - 7.13 - (row.y + 13.5);
            expect(clear, `${at} exit ${exit} row ${row.number}`).toBeGreaterThan(1);
          }
          for (const letter of l.letters) {
            const clear = letter.y > exit ? letter.y - 6 - (exit + 7.13) : exit - 7.13 - letter.y;
            expect(clear, `${at} exit ${exit} letters`).toBeGreaterThan(1);
          }
        }
        // the wings stay behind the front door and clear of the tail cone
        const place = placeParts(aircraft, l);
        const root = aircraft.id === 'a320' ? [340, 562] : [441.5, 640];
        const [top, bottom] = root.map((y) => Number(place.wings(`V${y}`).slice(1)));
        expect(top, at).toBeGreaterThan(163);
        expect(bottom, at).toBeLessThan(aircraft.tailStart + l.tailShift - 60);
      }
    }
  });
});

describe('normalizeAircraftSeatMap', () => {
  it('uses the usual rows when none are given, and takes them as text', () => {
    expect(normalizeAircraftSeatMap({ aircraft: 'a320' }).counts).toMatchObject({ business: 16, economy: 150, total: 166 });
    expect(normalizeAircraftSeatMap({}).counts).toMatchObject({ business: 16, economy: 162, total: 178 });
    expect(normalizeAircraftSeatMap({ businessRows: '2', economyRows: '20' }).counts.total).toBe(128);
    expect(normalizeAircraftSeatMap({ businessRows: 0, economyRows: 30 }).counts).toMatchObject({ business: 0, total: 180 });
    expect(normalizeAircraftSeatMap({ businessRows: -4, economyRows: 'x' }).counts).toMatchObject({ business: 0, economy: 162 });
  });

  it('marks booked and selected seats, selected first, and ignores seats that are not there', () => {
    const model = normalizeAircraftSeatMap({ booked: ['7a', ' 7B', '99Z'], selected: ['7B'] });
    const status = (id: string) => model.layout.rows.flatMap((r) => r.seats).find((s) => s.id === id)?.status;
    expect([status('7A'), status('7B'), status('7C')]).toEqual(['booked', 'selected', 'available']);
    expect(model.counts).toMatchObject({ booked: 1, selected: 1 });
  });

  it('marks restricted seats and leaves removed ones out, without renumbering', () => {
    const model = normalizeAircraftSeatMap({
      aircraft: 'a320',
      booked: ['12A', '12B'],
      selected: ['12B', '12C'],
      restricted: ['12B', '10A'],
      removed: ['12c', '14A', '14F', '99Z'],
    });
    const seats = model.layout.rows.flatMap((r) => r.seats);
    const status = (id: string) => seats.find((s) => s.id === id)?.status;
    expect(['12A', '12B', '12C', '12D', '10A'].map(status)).toEqual(['booked', 'restricted', undefined, 'available', 'restricted']);
    expect(model.counts).toMatchObject({ total: 163, economy: 147, booked: 1, selected: 0, restricted: 2 });
    expect(model.layout.rows.find((r) => r.number === 14)!.seats.map((s) => s.id)).toEqual(['14B', '14C', '14D', '14E']);
    expect(model.layout.height).toBe(1200);
  });

  it('lets one seat be selected unless the data sets a limit, and never fewer than the data selects', () => {
    const limit = (payload: object) => normalizeAircraftSeatMap(payload).maxSelected;
    expect([limit({}), limit({ selected: ['7A'] }), limit({ maxSelected: 'x' })]).toEqual([1, 1, 1]);
    expect(limit({ selected: ['7A', '7B', '7C', '99Z'], restricted: ['7C'] })).toBe(2);
    expect([limit({ maxSelected: 0 }), limit({ maxSelected: 0, selected: ['7A'] }), limit({ maxSelected: 3, selected: ['7A'] })]).toEqual([0, 0, 3]);
    expect(limit({ maxSelected: 2, selected: ['7A', '7B', '7C'] })).toBe(3);
    // the viewer's own picks do not change it
    expect(normalizeAircraftSeatMap({ selected: ['7A', '7B'] }, new Set()).maxSelected).toBe(2);
  });

  it('names the business seats by businessLetters, in place, and keeps A, C, D, F when they are unusable', () => {
    const usual = normalizeAircraftSeatMap({});
    const model = normalizeAircraftSeatMap({ businessLetters: ['a', 'B', ' E', 'F'], booked: ['1B', '1C'], selected: ['5C'] });
    const row = (m: typeof model, i: number) => m.layout.rows[i].seats;
    expect(row(model, 0).map((s) => s.id)).toEqual(['1A', '1B', '1E', '1F']);
    expect(row(model, 0).map((s) => s.x)).toEqual(row(usual, 0).map((s) => s.x));
    expect(model.layout.letters.map((l) => l.text).join('')).toBe('ABEFABCDEF');
    expect(model.counts).toMatchObject({ booked: 1, selected: 1 });
    expect(row(model, 4)[2]).toMatchObject({ id: '5C', status: 'selected' });
    for (const businessLetters of [['A', 'B', 'E'], ['A', 'B', 'B', 'F'], ['A', 'B', 'E', '1'], ['A', 'B', 'C', 'D', 'E'], ['A', 'B', 'C', 'D', 'E', 'E'], 'ABEF', []]) {
      expect(row(normalizeAircraftSeatMap({ businessLetters }), 0).map((s) => s.id)).toEqual(['1A', '1C', '1D', '1F']);
    }
    expect(row(normalizeAircraftSeatMap({}), 0)[1].id).toBe('1C');
  });

  it.each(['737-max-10', 'a320'])('draws six seats a row in business with six letters, where economy has them (%s)', (aircraft) => {
    const { layout, counts } = normalizeAircraftSeatMap({ aircraft, businessLetters: [...'ABCDEF'], blockMiddleBusinessSeats: false });
    const [front, , , , economy] = layout.rows;
    expect(front.seats.map((s) => s.id)).toEqual(['1A', '1B', '1C', '1D', '1E', '1F']);
    expect(front.seats.map((s) => s.x)).toEqual(economy.seats.map((s) => s.x));
    expect(front.seats[1]).toMatchObject({ seatClass: 'business', status: 'available' });
    expect(counts).toMatchObject({ business: 24, keptEmpty: 0 });
    expect(layout.height).toBe(1200);
  });

  it('blocks the middle business seats with six letters, unless told not to', () => {
    const blocked = (payload: object) =>
      normalizeAircraftSeatMap({ businessRows: 2, ...payload })
        .layout.rows.flatMap((r) => r.seats)
        .filter((s) => s.status === 'keptEmpty')
        .map((s) => s.id);
    const six = { businessLetters: [...'ABCDEF'] };
    expect(blocked({ ...six, booked: ['1B'], selected: ['2B'], restricted: ['1E', '5A'] })).toEqual(['1B', '2B', '2E']);
    expect(blocked({ businessLetters: [...'ACDFGH'] })).toEqual(['1C', '1G', '2C', '2G']);
    expect([blocked({ ...six, blockMiddleBusinessSeats: false }), blocked({ ...six, blockMiddleBusinessSeats: 'false' })]).toEqual([[], []]);
    expect([blocked({}), blocked({ blockMiddleBusinessSeats: true }), blocked({ ...six, businessRows: 0 })]).toEqual([[], [], []]);
  });

  it('keeps any listed seat empty, after removed and restricted, before selected and booked', () => {
    const { layout, counts, maxSelected } = normalizeAircraftSeatMap({
      businessRows: 1,
      businessLetters: [...'ABCDEF'],
      keptEmpty: ['7b', '7C', '7D', '7E', '7F', '99A'],
      booked: ['7B'],
      selected: ['7C', '7A'],
      restricted: ['7D'],
      removed: ['7E'],
    });
    const status = (id: string) => layout.rows.flatMap((r) => r.seats).find((s) => s.id === id)?.status;
    expect(['7A', '7B', '7C', '7D', '7E', '7F'].map(status)).toEqual(['selected', 'keptEmpty', 'keptEmpty', 'restricted', undefined, 'keptEmpty']);
    // with the two middle seats in business
    expect(counts).toMatchObject({ keptEmpty: 5, booked: 0, selected: 1, restricted: 1 });
    expect(maxSelected).toBe(1);
  });

  it('steps over removed seats and rows with the arrow keys', () => {
    const removed = ['12C', ...['A', 'B', 'C', 'D', 'E', 'F'].map((letter) => `13${letter}`)];
    const { layout } = normalizeAircraftSeatMap({ aircraft: 'a320', removed });
    expect(seatBeside(layout, '12B', 'ArrowRight')?.id).toBe('12D');
    expect(seatBeside(layout, '12B', 'ArrowDown')?.id).toBe('14B');
    expect(seatBeside(layout, '14B', 'ArrowUp')?.id).toBe('12B');
    expect(seatBeside(layout, '34F', 'ArrowDown')).toBeNull();
  });

  it('draws at most 50 rows and keeps the number asked for', () => {
    const both = normalizeAircraftSeatMap({ businessRows: 60, economyRows: 3 });
    expect([both.layout.rows.length, both.requestedRows, both.raised]).toEqual([50, 63, false]);
    const model = normalizeAircraftSeatMap({ businessRows: 4, economyRows: 5000 });
    expect([model.layout.rows.length, model.requestedRows, model.raised]).toEqual([50, 5004, false]);
  });

  it('draws at least 15 rows in all and says when it added some', () => {
    const rows = (businessRows: number, economyRows: number) => {
      const { layout, raised } = normalizeAircraftSeatMap({ businessRows, economyRows });
      const business = layout.rows.filter((row) => row.seats[0]?.seatClass === 'business').length;
      return [business, layout.rows.length - business, raised];
    };
    expect(rows(0, 3)).toEqual([0, 15, true]);
    expect(rows(4, 11)).toEqual([4, 11, false]);
    expect(rows(4, 10)).toEqual([4, 11, true]);
    expect(rows(10, 5)).toEqual([10, 5, false]);
    expect(rows(20, 0)).toEqual([20, 0, false]);
    expect(rows(9, 0)).toEqual([9, 6, true]);
  });

  it('is empty without a payload', () => {
    for (const input of [null, [], 'x']) {
      expect(normalizeAircraftSeatMap(input).empty).toBe(true);
    }
  });

  it('reads aircraft names', () => {
    expect(resolveAircraft('Airbus A320-200').id).toBe('a320');
    expect(resolveAircraft('Boeing 737 MAX 10').id).toBe('737-max-10');
    expect(resolveAircraft(undefined).id).toBe('737-max-10');
  });
});

describe('mapPath', () => {
  it('moves x and y on their own, H and V included', () => {
    expect(mapPath('M1 10L2 90V95H50C1 80 2 5 3 100Z', (x) => x * 2, (y) => (y >= 50 ? y + 7 : y))).toBe(
      'M2 10L4 97V102H100C2 87 4 5 6 107Z',
    );
  });
});

describe('wing and tail size', () => {
  /** Left- and rightmost x, top and bottom y over the end points and handles of some paths. */
  const box = (paths: string[]) => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const d of paths) mapPath(d, (x) => (xs.push(x), x), (y) => (ys.push(y), y));
    return { width: Math.max(...xs) - Math.min(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };

  it.each([boeing, airbus])('shrinks with the plane and stops at the size of the design ($label)', (aircraft) => {
    const at = (economy: number) => {
      const layout = layoutSeatMap(aircraft, { business: 4, economy });
      const place = placeParts(aircraft, layout);
      const paths = (list: Array<{ d: string }>, map: (d: string) => string) => box(list.map(({ d }) => map(d)));
      return {
        layout,
        wings: paths(aircraft.art.wings, place.wings),
        tail: paths(aircraft.art.tail, place.tail),
        fuselage: box([place.fuselage(aircraft.art.fuselage)]),
      };
    };
    const usual = aircraft.cabins.economy.rows;
    const design = at(usual);
    let last = at(15);
    for (let economy = 16; economy <= usual; economy += 1) {
      const next = at(economy);
      expect(next.wings.width).toBeGreaterThanOrEqual(last.wings.width);
      expect(next.tail.width).toBeGreaterThanOrEqual(last.tail.width);
      last = next;
    }
    const short = at(15);
    expect(short.layout.scale).toBeLessThan(0.87);
    expect(short.tail.width / design.tail.width).toBeCloseTo(short.layout.tailScale, 2);
    // the tail gives up half as much as the wings
    expect(1 - short.layout.tailScale).toBeCloseTo((1 - short.layout.scale) / 2, 5);
    expect(short.wings.top).toBeLessThan(short.layout.exits[0]);
    expect(short.wings.bottom).toBeGreaterThan(short.layout.exits[1]);
    expect(short.wings.bottom).toBeCloseTo(short.layout.wingBottom, 0);
    expect(short.fuselage.bottom).toBeLessThanOrEqual(short.layout.height);
    expect(at(usual + 10).wings.width).toBeCloseTo(design.wings.width, 1);
    expect(design.layout.scale).toBe(1);
  });
});
