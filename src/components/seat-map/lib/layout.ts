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

/**
 * The tail shrinks half as much as the wings: on a short plane it sits closer to them, so a real one needs a larger
 * tail for its size to stay stable.
 */
const TAIL_SHRINK = 0.5;

const round = (n: number) => Math.round(n * 100) / 100;

interface PlannedRow {
  seatClass: SeatClass;
  number: number;
  /** Seat indexes in the row, in letter order. */
  filled: number[];
}

/** Rows from nose to tail. A cabin with a short last row keeps it at the back, whatever its length. */
function planRows(aircraft: SeatMapAircraft, rowCounts: Record<SeatClass, number>): PlannedRow[] {
  const rows: PlannedRow[] = [];
  let next = 1;
  for (const seatClass of ['business', 'economy'] as const) {
    const { letters, firstRow = 0, lastRow = letters } = aircraft.cabins[seatClass];
    const count = rowCounts[seatClass];
    if (rows.length) next = Math.max(next, firstRow);
    for (let i = 1; i <= count; i += 1) {
      const filled = (i === count ? lastRow : letters).map((letter) => letters.indexOf(letter));
      rows.push({ seatClass, number: next++, filled });
    }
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
  const isIn = (list: keyof SeatMapMarks, id: string) => marks[list]?.has(id) ?? false;
  const planned = planRows(aircraft, rowCounts);
  const placed = placeRows(aircraft, planned);

  const rows: SeatMapRow[] = planned.map(({ seatClass, number, filled }, i) => {
    const { letters, x } = aircraft.cabins[seatClass];
    const y = round(placed.rowY[i]);
    return {
      number,
      y,
      seats: filled.flatMap((at) => {
        const id = `${number}${letters[at]}`;
        if (isIn('removed', id)) return [];
        const booked = isIn('booked', id);
        let status: SeatStatus = booked ? 'booked' : 'available';
        if (isIn('selected', id)) status = 'selected';
        if (isIn('unavailable', id)) status = 'unavailable';
        return [{ id, seatClass, status, booked, x: x[at], y }];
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
  // A shorter plane has smaller wings, by as much as it is shorter. A longer one keeps the design's.
  const scale = Math.min(1, (DESIGN_HEIGHT + tailShift) / DESIGN_HEIGHT);
  const tailScale = 1 - (1 - scale) * TAIL_SHRINK;
  const wingAnchor = design.exitY + aircraft.exits.center;
  return {
    rows,
    letters,
    divider: placed.dividerY === null ? null : round(placed.dividerY - 1.2),
    exits: placed.exitY.map((y) => round(y + aircraft.exits.center)),
    wingShift,
    tailShift,
    scale,
    tailScale,
    wingAnchor,
    wingBottom: round(wingAnchor + (aircraft.wingBottom - wingAnchor) * scale + wingShift),
    height: round(aircraft.tailStart + tailShift + (DESIGN_HEIGHT - aircraft.tailStart) * tailScale),
  };
}

/**
 * Moves the points of an absolute path (M, L, H, V, C, Z): `mapX` and `mapY` give each coordinate its new place. The
 * planes' sides are straight between the parts that move, so the fuselage gets longer or shorter without bending.
 */
export function mapPath(d: string, mapX: (x: number) => number, mapY: (y: number) => number): string {
  return d.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (_, command: string, args: string) => {
    const numbers = (args.match(/-?[\d.]+/g) ?? []).map(Number);
    const isY = (i: number) => command === 'V' || (command !== 'H' && i % 2 === 1);
    return command + numbers.map((n, i) => round(isY(i) ? mapY(n) : mapX(n))).join(' ');
  });
}

type Axis = (n: number) => number;

/** Where the layout puts each part of the design's drawing. */
export function placeParts(aircraft: SeatMapAircraft, layout: SeatMapLayout) {
  const { centerX, split, tailStart, wingRoots } = aircraft;
  const { scale, tailScale, wingAnchor, wingShift, tailShift } = layout;
  const same: Axis = (n) => n;
  const wingY: Axis = (y) => wingAnchor + (y - wingAnchor) * scale + wingShift;
  const tailY: Axis = (y) => (y <= tailStart ? y : tailStart + (y - tailStart) * tailScale) + tailShift;
  /** Each wing shrinks towards its own side of the fuselage, so it never leaves it or runs into it. */
  const wingX: Axis = (x) => {
    const [left, right] = wingRoots;
    if (x < left) return left + (x - left) * scale;
    return x > right ? right + (x - right) * scale : x;
  };
  const tailX: Axis = (x) => centerX + (x - centerX) * tailScale;
  const fuselageY: Axis = (y) => (y >= split.tail ? tailY(y) : y >= split.wing ? wingY(y) : y);
  const floorY: Axis = (y) => (y >= 500 ? y + tailShift : y);
  return {
    wings: (d: string) => mapPath(d, wingX, wingY),
    tail: (d: string) => mapPath(d, tailX, tailY),
    fuselage: (d: string) => mapPath(d, same, fuselageY),
    floor: (d: string) => mapPath(d, same, floorY),
  };
}
