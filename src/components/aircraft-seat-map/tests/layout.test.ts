import { describe, expect, it } from 'vitest';

import {
  layoutSeatMap,
  mapPath,
  MAX_ROWS,
  MIN_ROWS,
  normalizeAircraftSeatMap,
  placeParts,
  resolveAircraft,
  roomsAcross,
  seatBeside,
  SEAT_MAP_AIRCRAFT,
} from '../lib/index.js';

const boeing = SEAT_MAP_AIRCRAFT['737-max-10'];
const airbus = SEAT_MAP_AIRCRAFT.a320;

describe('seat map layout', () => {
  it('lands on the design with its rows, at the spacing it has them', () => {
    const spaced = (aircraft: typeof boeing, pitch: number) => {
      const { business, economy } = aircraft.cabins;
      return { ...aircraft, cabins: { business: { ...business, pitch }, economy } };
    };
    // the design's 737 has two rows between its overwing exits, real ones have one
    const b = layoutSeatMap(spaced(boeing, 20.741), { business: 4, economy: 27 }, {}, { overwingExits: [17, 19] });
    expect([b.tailShift, b.height]).toEqual([0, 1200]);
    expect(b.rows.map((r) => r.number)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    // positions read off the 737 export
    expect(b.rows[4].y).toBeCloseTo(291.66, 1);
    expect(b.rows[16].y).toBeCloseTo(557.41, 1);
    expect(b.rows[30].y).toBeCloseTo(864.63, 1);
    expect(b.exits[0]).toBeCloseTo(544.93, 1);
    expect(b.exits[1]).toBeCloseTo(603.27, 1);

    // the design's A320 has nothing between its last row and the rear doors
    const rooms = { ...airbus.rooms, beforeRearDoors: [] };
    const a = layoutSeatMap({ ...spaced(airbus, 24.022), rooms }, { business: 4, economy: 25 });
    expect(a.tailShift).toBe(0);
    // positions read off the A320 export
    expect(a.rows[4].y).toBeCloseTo(302.09, 1);
    expect(a.rows.at(-1)!.y).toBeCloseTo(810.34, 1);
    expect(a.exits[0]).toBeCloseTo(405.18, 1);
    expect(a.exits[1]).toBeCloseTo(436.79, 1);
  });

  it.each([boeing, airbus])('centres the seats of both cabins on the row numbers ($label)', (aircraft) => {
    for (const businessLetters of [undefined, [...'ABCDEF']]) {
      const { layout } = normalizeAircraftSeatMap({ aircraft: aircraft.id, businessLetters, removed: [] });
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
    expect(last({ economyRows: 25 })).toEqual(['34A', '34B', '34C', '34D', '34E', '34F']);
    expect(last({ economyRows: 25, removed: ['34A', '34B', '34C'] })).toEqual(['34D', '34E', '34F']);
    expect(last({ businessRows: 15, economyRows: 0 })).toEqual(['15A', '15C', '15D', '15F']);
  });

  it('grows and shrinks the plane with its rows, wings on the exits', () => {
    const more = layoutSeatMap(boeing, { business: 4, economy: 36 });
    const fewer = layoutSeatMap(boeing, { business: 2, economy: 15 });
    expect(more.tailShift).toBeGreaterThan(more.wingShift);
    expect(more.wingShift).toBeGreaterThan(0);
    expect(fewer.tailShift).toBeLessThan(fewer.wingShift);
    expect(fewer.wingShift).toBeLessThan(0);
    for (const { exits, wingShift } of [more, fewer]) {
      expect(exits[1] - wingShift).toBeCloseTo(boeing.wingExitY, 1);
    }
  });

  // Where the wings meet the body, front and back, as a share of the plane's length (the makers' airport planning documents).
  it.each([
    ['737-8', boeing, 31, 0.367, 0.537],
    ['737-10', boeing, 36, 0.39, 0.543],
    ['A318', airbus, 19, 0.331, 0.522],
    ['A320', airbus, 28, 0.345, 0.503],
    ['A321', airbus, 39, 0.387, 0.52],
  ])('has the wings about where the real plane has them (%s)', (_, aircraft, rows, front, back) => {
    const { wingShift, tailShift } = layoutSeatMap(aircraft, { business: 4, economy: rows - 4 });
    const [root, nose, end] = aircraft === boeing ? [[441.5, 638.9], 0.7, 1199.3] : [[387.5, 559.3], -1.8, 1141.2];
    const along = (y: number) => (y + wingShift - nose) / (end + tailShift - nose);
    expect(Math.abs(along(root[0]) - front)).toBeLessThan(0.035);
    expect(Math.abs(along(root[1]) - back)).toBeLessThan(0.035);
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
    // the airlines' and makers' own numbers
    expect(normalizeAircraftSeatMap({ aircraft: 'a318' }).counts).toMatchObject({ business: 8, economy: 99, total: 107 });
    expect(normalizeAircraftSeatMap({ aircraft: 'a320' }).counts).toMatchObject({ business: 16, economy: 141, total: 157 });
    expect(normalizeAircraftSeatMap({}).counts).toMatchObject({ business: 16, economy: 188, total: 204 });
    expect(normalizeAircraftSeatMap({ businessRows: '2', economyRows: '20' }).counts.total).toBe(128);
    expect(normalizeAircraftSeatMap({ businessRows: 0, economyRows: 30 }).counts).toMatchObject({ business: 0, total: 180 });
    expect(normalizeAircraftSeatMap({ businessRows: -4, economyRows: 'x' }).counts).toMatchObject({ business: 0, economy: 192 });
  });

  it('gives an aircraft the exits and gaps of the real one only with its rows, unless the data has its own', () => {
    const cabin = (payload: object) => {
      const { layout, counts } = normalizeAircraftSeatMap(payload);
      const before = (y: number) => layout.rows.find((row) => row.y > y)!.number;
      const full = layout.rows.reduce((sum, row) => sum + (row.seats[0].seatClass === 'business' ? 4 : 6), 0);
      return [layout.exits.map(before), layout.doors.map(before), full - counts.total];
    };
    expect(cabin({})).toEqual([[17, 18], [28], 4]);
    expect(cabin({ aircraft: 'a320', businessRows: '4', economyRows: 24 })).toEqual([[15, 16], [], 3]);
    expect(cabin({ aircraft: 'a318' })).toEqual([[15], [], 3]);
    // each field on its own
    expect(cabin({ removed: [] })).toEqual([[17, 18], [28], 0]);
    expect(cabin({ overwingExits: [16], exitDoors: [] })).toEqual([[16], [], 4]);
    expect(cabin({ removed: 'none', exitDoors: null })).toEqual(cabin({}));
    // other rows: as many overwing exits, by the number of rows, and nothing else
    expect(cabin({ economyRows: 28 })).toEqual([[15, 16], [], 0]);
    expect(cabin({ aircraft: 'a318', economyRows: 18 })).toEqual([[14], [], 0]);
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
    expect(model.counts).toMatchObject({ total: 157, economy: 141, booked: 1, selected: 0, restricted: 2 });
    expect(model.layout.rows.find((r) => r.number === 14)!.seats.map((s) => s.id)).toEqual(['14B', '14C', '14D', '14E']);
    expect(model.layout.height).toBe(normalizeAircraftSeatMap({ aircraft: 'a320' }).layout.height);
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

  it('never lets the limit go above the seats there are to pick', () => {
    const limit = (payload: object, picked?: Set<string>) => normalizeAircraftSeatMap({ maxSelected: 300, ...payload }, picked).maxSelected;
    const { total } = normalizeAircraftSeatMap({}).counts;
    expect([limit({}), limit({ maxSelected: total - 1 })]).toEqual([total, total - 1]);
    expect(limit({ booked: ['7A', '7B'], restricted: ['7C'], keptEmpty: ['7D'] })).toBe(total - 4);
    expect(limit({ removed: ['7E'] })).toBe(limit({ removed: [] }) - 1);
    // a booked seat the data selects can be picked, and the viewer's own picks do not change the limit
    const data = { booked: ['7A', '7B'], selected: ['7B'] };
    expect([limit(data), limit(data, new Set()), limit(data, new Set(['8A', '8B']))]).toEqual([total - 1, total - 1, total - 1]);
    // 0 stays no limit, and with no seat to pick there is nothing to limit
    const booked = normalizeAircraftSeatMap({}).layout.rows.flatMap((r) => r.seats.map((s) => s.id));
    expect([limit({ maxSelected: 0 }), limit({ booked }), limit({ booked, maxSelected: 1 })]).toEqual([0, 0, 0]);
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
    expect(layout.height).toBe(normalizeAircraftSeatMap({ aircraft }).layout.height);
  });

  it('blocks the middle business seats with six letters, unless booked or told not to', () => {
    const blocked = (payload: object) =>
      normalizeAircraftSeatMap({ businessRows: 2, ...payload })
        .layout.rows.flatMap((r) => r.seats)
        .filter((s) => s.status === 'keptEmpty')
        .map((s) => s.id);
    const six = { businessLetters: [...'ABCDEF'] };
    expect(blocked({ ...six, booked: ['1B'], selected: ['2B'], restricted: ['1E', '5A'] })).toEqual(['2B', '2E']);
    expect(blocked({ businessLetters: [...'ACDFGH'] })).toEqual(['1C', '1G', '2C', '2G']);
    expect([blocked({ ...six, blockMiddleBusinessSeats: false }), blocked({ ...six, blockMiddleBusinessSeats: 'false' })]).toEqual([[], []]);
    expect([blocked({}), blocked({ blockMiddleBusinessSeats: true }), blocked({ ...six, businessRows: 0 })]).toEqual([[], [], []]);
  });

  it('keeps any listed seat empty, after removed, restricted and booked, before selected', () => {
    const { layout, counts, maxSelected } = normalizeAircraftSeatMap({
      businessRows: 1,
      businessLetters: [...'ABCDEF'],
      keptEmpty: ['7b', '7C', '7D', '7E', '7F', '99A'],
      // 1B is one of the middle seats in business
      booked: ['7B', '1B', '7D'],
      selected: ['7C', '7A'],
      restricted: ['7D'],
      removed: ['7E'],
    });
    const status = (id: string) => layout.rows.flatMap((r) => r.seats).find((s) => s.id === id)?.status;
    expect(['7A', '7B', '7C', '7D', '7E', '7F'].map(status)).toEqual(['selected', 'booked', 'keptEmpty', 'restricted', undefined, 'keptEmpty']);
    expect(['1B', '1E'].map(status)).toEqual(['booked', 'keptEmpty']);
    expect(counts).toMatchObject({ keptEmpty: 3, booked: 2, selected: 1, restricted: 1 });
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
    expect(resolveAircraft('Airbus A318').id).toBe('a318');
    expect(resolveAircraft('Boeing 737 MAX 10').id).toBe('737-max-10');
    expect(resolveAircraft(undefined).id).toBe('737-max-10');
  });
});

describe('exits and rooms from the data', () => {
  const layoutOf = (payload: object) => normalizeAircraftSeatMap(payload).layout;
  const rowY = (layout: ReturnType<typeof layoutOf>, number: number) => layout.rows.find((row) => row.number === number)!.y;

  it.each(['737-max-10', 'a320'])('puts each exit in front of its row, clear of the seats, however many (%s)', (aircraft) => {
    for (const overwingExits of [[14], [14, 15], [12, 14, 16]]) {
      const layout = layoutOf({ aircraft, overwingExits, exitDoors: [22] });
      expect(layout.exits).toHaveLength(overwingExits.length);
      expect(layout.doors).toHaveLength(1);
      const openings = [...overwingExits.map((row, i) => [row, layout.exits[i], 7.13]), [22, layout.doors[0], 8.25]];
      for (const [row, y, half] of openings) {
        expect(y - half - (rowY(layout, row - 1) + 13.5)).toBeGreaterThan(1);
        expect(rowY(layout, row) - (y + half)).toBeGreaterThan(1);
      }
    }
  });

  it.each(['737-max-10', 'a320'])('has one row between its overwing exits unless the data lists them (%s)', (aircraft) => {
    for (const economyRows of [16, undefined, 40]) {
      const { exits, rows } = layoutOf({ aircraft, economyRows });
      expect(rows.filter((row) => row.y > exits[0] && row.y < exits[1])).toHaveLength(1);
    }
  });

  it('keeps the wings on the exits, clear of the front doors and the tail', () => {
    for (const aircraft of [boeing, airbus]) {
      const shift = (overwingExits?: number[]) => layoutOf({ aircraft: aircraft.id, overwingExits }).wingShift;
      const [usual, back] = [shift(), shift([20, 21])];
      expect(back).toBeGreaterThan(usual);
      // no exits: the wings stay about where they were
      expect(Math.abs(shift([]) - usual)).toBeLessThan(1);
      for (const row of [2, 34]) {
        const layout = layoutOf({ aircraft: aircraft.id, overwingExits: [row] });
        expect(aircraft.wingRoot[0] + layout.wingShift).toBeGreaterThan(163);
        expect(aircraft.wingRoot[1] + layout.wingShift).toBeLessThan(aircraft.tailStart + layout.tailShift - 60);
      }
    }
  });

  it('skips rows that are not there, the first row, and anything that is not a row', () => {
    const { exits, doors } = layoutOf({ overwingExits: ['17', 99, 1, null, 'x', 2.5], exitDoors: [17, 1] });
    expect([exits, doors.length]).toEqual([[], 1]);
    expect(layoutOf({ overwingExits: 'all' }).exits).toEqual(layoutOf({}).exits);
  });

  it('makes room ahead of the rear doors only when there is something in it', () => {
    for (const aircraft of ['737-max-10', 'a320']) {
      const height = (beforeRearDoors: unknown[]) => layoutOf({ aircraft, beforeRearDoors, removed: [] }).height;
      expect(height(['lavatory', null]) - height([])).toBeCloseTo(20.6, 1);
      expect(height([null, 'bar'])).toBe(height([]));
    }
  });

  it('puts a room beside a last row without seats on its side', () => {
    const height = (removed: string[], beforeRearDoors: unknown[]) => layoutOf({ aircraft: 'a320', removed, beforeRearDoors }).height;
    const right = ['33D', '33E', '33F'];
    expect(height(right, [null, 'lavatory'])).toBe(height(right, []));
    expect(height(right, ['lavatory', null]) - height(right, [])).toBeCloseTo(20.6, 1);
    expect(height(right.slice(1), [null, 'lavatory']) - height(right, [])).toBeCloseTo(20.6, 1);
  });

  it('reads rooms left to right and leaves out what it does not know', () => {
    const { rooms } = normalizeAircraftSeatMap({
      front: ['Galley', 'lavatory', 'galley'],
      back: ['lavatory', 'bar', null, 'galley', 'galley'],
    }).aircraft;
    expect(rooms).toEqual({
      front: ['galley', 'lavatory'],
      beforeRearDoors: ['lavatory', 'galley'],
      back: ['lavatory', null, null, 'galley'],
    });
  });

  it('shares the space at the back among its rooms, side by side', () => {
    for (let count = 1; count <= 4; count += 1) {
      const slots = roomsAcross(Array.from({ length: count }, (_, i) => (i ? 'lavatory' : 'galley')), [550, 554], [650, 646], 0, 20);
      expect(slots).toHaveLength(count);
      slots.forEach((slot, i) => {
        const left = i ? slots[i - 1].x + slots[i - 1].width / 2 : 550.7;
        expect(slot.x - slot.width / 2).toBeGreaterThan(left);
        expect(slot.width).toBeGreaterThan(20);
      });
    }
  });
});

describe('mapPath', () => {
  it('moves heights only, H and V included', () => {
    expect(mapPath('M1 10L2 90V95H50C1 80 2 5 3 100Z', (y) => (y >= 50 ? y + 7 : y))).toBe(
      'M1 10L2 97V102H50C1 87 2 5 3 107Z',
    );
  });
});

describe('wings and tail', () => {
  it.each([boeing, airbus])('move with the exits and the end of the cabin, at the size of the design ($label)', (aircraft) => {
    const { art, cabins, exits } = aircraft;
    for (const economy of [15, cabins.economy.rows, cabins.economy.rows + 10]) {
      const layout = layoutSeatMap(aircraft, { business: 2, economy });
      const place = placeParts(aircraft, layout);
      const exitY = layout.exits[1];
      /** How far each point of some paths moves; across the plane they never do. */
      const moves = (list: Array<{ d: string }>, map: (d: string) => string) => {
        const points = (d: string) => {
          const ys: number[] = [];
          const xs = mapPath(d, (y) => (ys.push(y), 0));
          return { xs, ys };
        };
        return list.flatMap(({ d }) => {
          const [from, to] = [points(d), points(map(d))];
          expect(to.xs).toBe(from.xs);
          return to.ys.map((y, i) => y - from.ys[i]);
        });
      };
      for (const move of moves([...art.wings, ...art.engines], place.wings)) {
        expect(move).toBeCloseTo(exitY - aircraft.wingExitY, 1);
      }
      for (const move of moves([...art.tail, ...art.fin], place.tail)) expect(move).toBeCloseTo(layout.height - 1200, 1);
      expect(layout.wingBottom - exitY).toBeCloseTo(aircraft.wingBottom - aircraft.wingExitY, 1);
      expect(layout.exits[1]).toBeGreaterThan(layout.exits[0] + exits.gap);
    }
  });
});
