import type { AircraftSeatMapPayload } from '../../../../src/components/aircraft-seat-map/index.js';
import { normalizeAircraftSeatMap, resolveAircraft, rowsAheadOfExit } from '../../../../src/components/aircraft-seat-map/lib/index.js';

/** The planes come from the map itself, with their rows, exits, rooms and missing seats: a sample adds its bookings. */
export const boeing: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: '737-max-10',
  booked: ['4C', '7A', '7B', '7C', '8F', '10D', '10E', '10F'],
  maxSelected: 1,
};

export const airbus: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: 'a320',
  booked: ['4C', '12A', '12B', '12C', '13F'],
  maxSelected: 1,
};

export const seatTypes: AircraftSeatMapPayload = {
  ...airbus,
  name: 'Airbus A320 (customized)',
  // as on many short flights in Europe: six seats a row in business, with the middle ones kept empty
  businessLetters: ['A', 'B', 'C', 'D', 'E', 'F'],
  restricted: ['10A', '10B', '10C', '33F'],
  keptEmpty: ['10E', '11B', '11E'],
  accessible: ['10C', '10D'],
  removed: ['14A', '14F', '16A', '16F', '33A', '33B', '33C'],
};

export const airbusA318: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: 'a318',
  booked: ['2C', '11D'],
  maxSelected: 3,
};

/** The wings reach about this many rows behind the last exit over them. */
const WING_ROWS = 5;

const rowsOf = (data: AircraftSeatMapPayload) => normalizeAircraftSeatMap(data).layout.rows.map((row) => row.number);

/**
 * A sample for the rows picked in the settings. The map drops a plane's own exit doors and gaps with other rows, so the
 * sample brings them along: its overwing exits move as the map's usual ones do, its exit doors stay as far along the
 * plane but behind the wings, with the seats it removes beside them, and the seats it removes from its last row stay in
 * the last row.
 */
export function withRows(data: AircraftSeatMapPayload, businessRows: number, economyRows: number): AircraftSeatMapPayload {
  const aircraft = resolveAircraft(data.aircraft);
  const { business, economy } = aircraft.cabins;
  if (businessRows === business.rows && economyRows === economy.rows) return data;
  const { overwingExits, exitDoors, removed } = { ...aircraft.usualCabin, ...data };
  const from = rowsOf(data);
  const to = rowsOf({ ...data, businessRows, economyRows });
  /** Rows that keep their distance to the first of them, which goes where `place` says. */
  const move = (rows: number[], place: (first: number) => number) => {
    const first = from.indexOf(rows[0]);
    const start = Math.round(place(first));
    return new Map(rows.map((row) => [row, to[start + from.indexOf(row) - first]]));
  };
  const further = rowsAheadOfExit(aircraft, to.length) - rowsAheadOfExit(aircraft, from.length);
  const exits = move(overwingExits, (first) => first + further);
  const behindWings = Math.max(...[...exits.values()].map((row) => to.indexOf(row))) + WING_ROWS;
  const doors = move(exitDoors.flatMap((row) => [row, row - 1]), (first) =>
    Math.max((first / from.length) * to.length, behindWings),
  );
  const moved = new Map([...doors, [from[from.length - 1], to[to.length - 1]]]);
  return {
    ...data,
    overwingExits: [...exits.values()],
    ...(exitDoors.length && { exitDoors: exitDoors.map((row) => doors.get(row)!) }),
    removed: removed.map((id) => id.replace(/^\d+/, (row) => String(moved.get(Number(row)) ?? row))),
  };
}

/** The highest selection limit the map takes: the seats there are to pick. */
export function seatsToPick(data: AircraftSeatMapPayload): number {
  return normalizeAircraftSeatMap({ ...data, maxSelected: Number.MAX_SAFE_INTEGER }).maxSelected;
}

/** A sample for the business letters picked in the settings: its booked business seats stay the same seats. */
export function withLetters(data: AircraftSeatMapPayload, businessRows: number, letters: string): AircraftSeatMapPayload {
  if (letters.length !== 4 || !data.booked) return data;
  const rename = (id: string) =>
    Number.parseInt(id, 10) <= businessRows ? id.replace(/[ACDF]$/, (letter) => letters['ACDF'.indexOf(letter)]) : id;
  return { ...data, booked: data.booked.map(rename) };
}
