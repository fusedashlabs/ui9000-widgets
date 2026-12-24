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

interface Placed {
  rowY: number[];
  /** Where each overwing exit's room starts. */
  exitY: number[];
  dividerY: number | null;
  end: number;
}

/**
 * Walks down the cabin from the nose: a row at a time, the room between cabins, and the two overwing exits once their
 * share of the rows is in front of them.
 */
function placeRows(aircraft: SeatMapAircraft, rows: PlannedRow[]): Placed {
  const { exits, cabins, cabinGap } = aircraft;
  const boundary = rows.findIndex((row, i) => i > 0 && row.seatClass !== rows[i - 1].seatClass);
  const placed: Placed = { rowY: [], exitY: [], dividerY: null, end: 0 };
  let nextExit = Math.max(1, Math.round(exits.share * rows.length));
  let y = aircraft.firstRowY;

  const placeExit = () => {
    placed.exitY.push(y);
    y += exits.gap;
  };

  rows.forEach((row, i) => {
    // An exit never shares the room between two cabins: it waits for the next row.
    if (placed.exitY.length < 2 && i >= nextExit && i !== boundary) {
      placeExit();
      nextExit = i + exits.between;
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

const designs = new Map<string, { exitY: number; end: number }>();

/** Where the design's own rows put the exits and the end of the cabin: wings and tail move from there. */
function designOf(aircraft: SeatMapAircraft): { exitY: number; end: number } {
  let design = designs.get(aircraft.id);
  if (!design) {
    const { business, economy } = aircraft.cabins;
    const placed = placeRows(aircraft, planRows(aircraft, { business: business.rows, economy: economy.rows }));
    design = { exitY: placed.exitY[0], end: placed.end };
    designs.set(aircraft.id, design);
  }
  return design;
}

/** Rows in each class → seats, exits, and how far the wings and the tail move to fit them. */
export function layoutSeatMap(
  aircraft: SeatMapAircraft,
  rowCounts: Record<SeatClass, number>,
  marks: Partial<SeatMapMarks> = {},
): SeatMapLayout {
  const design = designOf(aircraft);
  const planned = planRows(aircraft, rowCounts);
  const isIn = (list: keyof SeatMapMarks, id: string) => marks[list]?.has(id) ?? false;
  const placed = placeRows(aircraft, planned);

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
        if (isIn('keptEmpty', id)) status = 'keptEmpty';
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

  const wingShift = round(placed.exitY[0] - design.exitY);
  const tailShift = round(placed.end - design.end);
  return {
    rows,
    letters,
    divider: placed.dividerY === null ? null : round(placed.dividerY - 1.2),
    exits: placed.exitY.map((y) => round(y + aircraft.exits.center)),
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
