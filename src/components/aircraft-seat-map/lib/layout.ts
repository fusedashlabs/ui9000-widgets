import type {
  SeatClass,
  SeatMapAircraft,
  SeatMapLayout,
  SeatMapLetter,
  SeatMapMarks,
  SeatMapRow,
  SeatStatus,
} from './types.js';

/** Height of the design's drawing: nose to tail with the usual rows. */
const DESIGN_HEIGHT = 1200;
/** Seat letters sit this far above the first row of their cabin. */
const LETTER_GAP = 10;
/** A seat drawing is 12 wide: letters centre on it. */
export const SEAT_WIDTH = 12;
/** Room an exit door between rows takes, and how far into it the door's centre sits. */
const DOOR = { gap: 17, center: 5 };
/** Rooms ahead of the rear doors push those this much further back. */
const REAR_ROOM = 20.6;
/** The wings join the fuselage behind the front doors, and this far ahead of the tail cone. */
const WINGS_FROM = 165;
const WING_CLEARANCE = 62;
/** Longer versions of both planes get this share of their extra length ahead of the wings (A321, 737-9, 737-10). */
const STRETCH_AHEAD = 0.6;

const round = (n: number) => Math.round(n * 100) / 100;

interface PlannedRow {
  seatClass: SeatClass;
  number: number;
}

/** Rows from nose to tail. */
function planRows(aircraft: SeatMapAircraft, rowCounts: Record<SeatClass, number>): PlannedRow[] {
  const rows: PlannedRow[] = [];
  let next = 1;
  for (const seatClass of ['business', 'economy'] as const) {
    if (rows.length) next = Math.max(next, aircraft.cabins[seatClass].firstRow ?? 0);
    for (let i = 0; i < rowCounts[seatClass]; i += 1) rows.push({ seatClass, number: next++ });
  }
  return rows;
}

/** The rows that have an exit in front of them, as the data lists them. */
export interface SeatMapOpenings {
  /** Left out: as many as the aircraft has, by the number of rows. */
  overwingExits?: number[];
  exitDoors?: number[];
}

interface Placed {
  rowY: number[];
  /** Middle of each overwing exit, and of each exit door. */
  exitY: number[];
  doorY: number[];
  dividerY: number | null;
  end: number;
}

/** How many rows of so many are usually ahead of the first overwing exit, not rounded. */
export function rowsAheadOfExit({ exits: { usual } }: SeatMapAircraft, rows: number): number {
  return rows > usual.rows ? usual.ahead + (rows - usual.rows) * STRETCH_AHEAD : (rows / usual.rows) * usual.ahead;
}

/**
 * Walks down the cabin from the nose: a row at a time, the room between cabins, and the exits in front of their rows.
 * Unless they are listed, the overwing exits go in the aircraft's usual place, with one row between two.
 */
function placeRows(aircraft: SeatMapAircraft, rows: PlannedRow[], { overwingExits, exitDoors = [] }: SeatMapOpenings): Placed {
  const { exits, cabins, cabinGap } = aircraft;
  const boundary = rows.findIndex((row, i) => i > 0 && row.seatClass !== rows[i - 1].seatClass);
  // In its usual place, an exit never takes the room between two cabins: it waits for the next row.
  const after = (i: number) => (i === boundary ? i + 1 : i);
  const first = after(Math.max(1, Math.round(rowsAheadOfExit(aircraft, rows.length))));
  const usual = [first, after(first + 1)].slice(0, aircraft.usualCabin.overwingExits.length);
  const placed: Placed = { rowY: [], exitY: [], doorY: [], dividerY: null, end: 0 };
  let y = aircraft.firstRowY;

  rows.forEach((row, i) => {
    if (i > 0 && exitDoors.includes(row.number)) {
      placed.doorY.push(y + DOOR.center);
      y += DOOR.gap;
    } else if (overwingExits ? i > 0 && overwingExits.includes(row.number) : usual.includes(i)) {
      placed.exitY.push(y + exits.center);
      y += exits.gap;
    }
    if (i === boundary) {
      placed.dividerY = y;
      y += cabinGap;
    }
    placed.rowY.push(y);
    y += cabins[row.seatClass].pitch;
  });

  placed.end = y;
  return placed;
}

/**
 * How far the wings move from where the design has them: with the overwing exit, clear of the front doors and the tail.
 * The rear one, as a plane with a single exit (an A318) lacks the front one.
 */
function shiftWings(aircraft: SeatMapAircraft, exitY: number[], tailShift: number): number {
  const [top, bottom] = aircraft.wingRoot;
  const furthest = aircraft.tailStart + tailShift - WING_CLEARANCE - bottom;
  return Math.max(WINGS_FROM - top, Math.min(furthest, exitY[exitY.length - 1] - aircraft.wingExitY));
}

/** Rows in each class → seats, exits, and how far the wings and the tail move to fit them. */
export function layoutSeatMap(
  aircraft: SeatMapAircraft,
  rowCounts: Record<SeatClass, number>,
  marks: Partial<SeatMapMarks> = {},
  openings: SeatMapOpenings = {},
): SeatMapLayout {
  const planned = planRows(aircraft, rowCounts);
  const isIn = (list: keyof SeatMapMarks, id: string) => marks[list]?.has(id) ?? false;
  const placed = placeRows(aircraft, planned, openings);

  const rows: SeatMapRow[] = planned.map(({ seatClass, number }, i) => {
    const { letters, x } = aircraft.cabins[seatClass];
    const y = round(placed.rowY[i]);
    return {
      number,
      y,
      seats: letters.flatMap((letter, at) => {
        const id = `${number}${letter}`;
        if (isIn('removed', id)) return [];
        const booked = isIn('booked', id);
        let status: SeatStatus = booked ? 'booked' : 'available';
        if (isIn('selected', id)) status = 'selected';
        // someone sits there after all
        if (isIn('keptEmpty', id) && !booked) status = 'keptEmpty';
        if (isIn('restricted', id)) status = 'restricted';
        return [{ id, seatClass, status, booked, accessible: isIn('accessible', id), x: x[at], y }];
      }),
    };
  });

  const letters: SeatMapLetter[] = [];
  planned.forEach(({ seatClass }, i) => {
    if (i > 0 && planned[i - 1].seatClass === seatClass) return;
    const cabin = aircraft.cabins[seatClass];
    cabin.letters.forEach((text, at) =>
      letters.push({ text, x: round(cabin.x[at] + SEAT_WIDTH / 2), y: round(placed.rowY[i] - LETTER_GAP) }),
    );
  });

  // A room fits beside a last row that has no seats on its side; behind seats it needs space of its own.
  const lastSeats = rows[rows.length - 1].seats;
  const behindSeats = aircraft.rooms.beforeRearDoors.some(
    (room, side) => room && lastSeats.some((seat) => (seat.x < aircraft.centerX ? 0 : 1) === side),
  );
  const rearDoorY = placed.end + (behindSeats ? REAR_ROOM : 0);
  const tailShift = round(rearDoorY - aircraft.design.rearDoorY);
  // Without overwing exits the wings stay where the usual ones would have them.
  const wingsBy = placed.exitY.length ? placed.exitY : placeRows(aircraft, planned, {}).exitY;
  const wingShift = round(shiftWings(aircraft, wingsBy, tailShift));
  return {
    rows,
    letters,
    divider: placed.dividerY === null ? null : round(placed.dividerY - 1.2),
    exits: placed.exitY.map(round),
    doors: placed.doorY.map(round),
    wingShift,
    tailShift,
    wingBottom: round(aircraft.wingBottom + wingShift),
    height: round(DESIGN_HEIGHT + tailShift),
  };
}

/**
 * Moves the points of an absolute path (M, L, H, V, C, Z) up or down: `mapY` gives each height its new place. The
 * planes' sides are straight between the parts that move, so the fuselage gets longer or shorter without bending.
 */
export function mapPath(d: string, mapY: (y: number) => number): string {
  return d.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (_, command: string, args: string) => {
    const numbers = (args.match(/-?[\d.]+/g) ?? []).map(Number);
    const isY = (i: number) => command === 'V' || (command !== 'H' && i % 2 === 1);
    return command + numbers.map((n, i) => round(isY(i) ? mapY(n) : n)).join(' ');
  });
}

/**
 * Where the layout puts each part of the design's drawing. Only the fuselage changes length: wings, engines and tail keep
 * their size, as on the real short and long versions of a plane (an A318 has the wingspan of an A320).
 */
export function placeParts(aircraft: SeatMapAircraft, layout: SeatMapLayout) {
  const { split } = aircraft;
  const { wingShift, tailShift } = layout;
  const wingY = (y: number) => y + wingShift;
  const tailY = (y: number) => y + tailShift;
  const fuselageY = (y: number) => (y >= split.tail ? tailY(y) : y >= split.wing ? wingY(y) : y);
  const floorY = (y: number) => (y >= 500 ? tailY(y) : y);
  return {
    wings: (d: string) => mapPath(d, wingY),
    tail: (d: string) => mapPath(d, tailY),
    fuselage: (d: string) => mapPath(d, fuselageY),
    floor: (d: string) => mapPath(d, floorY),
  };
}
