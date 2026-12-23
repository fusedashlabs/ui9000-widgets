export type AircraftId = '737-max-10' | 'a320';
export type SeatClass = 'business' | 'economy';
/** `restricted`: only some people can have it, so it can't be picked. `keptEmpty`: nobody will sit there. */
export type SeatStatus = 'available' | 'booked' | 'selected' | 'restricted' | 'keptEmpty';

/** What the element takes in `data`. Everything is optional: a bare aircraft draws its usual cabin. */
export interface AircraftSeatMapPayload {
  chartType?: string;
  /** Title in the header. */
  name?: string;
  /** `737-max-10` (default) or `a320`; names such as "Airbus A320" work too. */
  aircraft?: string;
  /** Rows in business, 4 seats each (6 with six `businessLetters`). Left out: the aircraft's usual 4. 0: no business cabin. */
  businessRows?: number | string;
  /**
   * The seat letters in business, left to right. Four name the usual seats, e.g. `["A", "B", "E", "F"]`; six draw
   * economy's six seats a row. Left out: A, C, D, F.
   */
  businessLetters?: string[];
  /** With six `businessLetters`: the middle seats are kept empty, with a look of their own. `false` opens them for sale. */
  blockMiddleBusinessSeats?: boolean;
  /** Rows in economy, 6 seats each; at least 15 with business. Left out: the aircraft's usual number. */
  economyRows?: number | string;
  /** Booked seats by number, e.g. `["4C", "7A"]`. */
  booked?: string[];
  /** Selected seats by number. A seat in both lists shows as selected. */
  selected?: string[];
  /**
   * The most seats the viewer can have selected at once, such as the number of passengers. With 1, the next seat takes
   * the place of the last. Left out: 1. 0: no limit. Never fewer than `selected` lists, so a seat let go can be replaced.
   */
  maxSelected?: number;
  /**
   * Seats only some people can have, such as crew, passengers with a disability or frequent flyers: the viewer can't
   * pick them. They win over the other lists but `removed`.
   */
  restricted?: string[];
  /** Seats nobody will sit in, such as a middle seat sold as extra room or a broken one: drawn as an outline. */
  keptEmpty?: string[];
  /**
   * Seats suited to passengers with reduced mobility, marked with a wheelchair symbol. A mark, not a status: they can be
   * free, booked or, when only those passengers may have them, in `restricted` as well.
   */
  accessible?: string[];
  /** Seats the plane does not have: a gap, left out of every count. The other seats keep their numbers. */
  removed?: string[];
}

/** Seat numbers in each of the payload's lists, and the seats kept empty. */
export type SeatMapMarks = Record<'booked' | 'selected' | 'restricted' | 'keptEmpty' | 'accessible' | 'removed', ReadonlySet<string>>;

export interface SeatMapShape {
  className: string;
  d: string;
}

/** The ends of the cabin hold no seats, so they are drawn as in the design and only move as a whole. */
export interface SeatMapCabinEnd {
  doors: Array<{ d: string; arrow: string }>;
  rooms: Array<{ kind: 'galley' | 'lavatory'; d: string }>;
}

export interface SeatMapArtwork {
  tail: SeatMapShape[];
  engines: SeatMapShape[];
  wings: SeatMapShape[];
  fuselage: string;
  cockpit: SeatMapShape[];
  fin: SeatMapShape[];
  floor: string;
  front: SeatMapCabinEnd;
  aft: SeatMapCabinEnd;
}

export interface SeatMapCabinPreset {
  /** Rows the aircraft has in the design. */
  rows: number;
  letters: string[];
  /** Left edge of each seat, in letter order. */
  x: number[];
  /** Distance from one row to the next. */
  pitch: number;
  /** Row number the cabin starts at, when it skips some. Otherwise it follows the cabin in front. */
  firstRow?: number;
}

export interface SeatMapAircraft {
  id: AircraftId;
  label: string;
  art: SeatMapArtwork;
  centerX: number;
  /** Left and right edge of the cabin floor. */
  floorX: [number, number];
  firstRowY: number;
  /** Room between two cabins, for the divider and the seat letters. */
  cabinGap: number;
  cabins: Record<SeatClass, SeatMapCabinPreset>;
  exits: {
    x: [number, number];
    size: number;
    /** Room an exit row takes, and how far into it the exit's centre sits. */
    gap: number;
    center: number;
    /** Share of all rows in front of the first overwing exit, and the rows between the two. */
    share: number;
    between: number;
  };
  /** Where the fuselage outline starts to move with the wings, and with the tail. */
  split: { wing: number; tail: number };
  /** Left and right side of the fuselage where the wings join it: they shrink towards these. */
  wingRoots: [number, number];
  /** Lowest point of the wings, for the room left beside the tail. */
  wingBottom: number;
  /** Where the cabin floor ends and the tail cone, which shrinks, begins. */
  tailStart: number;
}

export interface SeatMapSeat {
  id: string;
  seatClass: SeatClass;
  status: SeatStatus;
  /** In the booked list: what the seat goes back to when a selection from the data is taken off it. */
  booked: boolean;
  accessible: boolean;
  x: number;
  y: number;
}

export interface SeatMapRow {
  number: number;
  y: number;
  seats: SeatMapSeat[];
}

export interface SeatMapLetter {
  text: string;
  x: number;
  y: number;
}

export interface SeatMapLayout {
  rows: SeatMapRow[];
  letters: SeatMapLetter[];
  /** Top of the divider between the cabins, if there are two. */
  divider: number | null;
  /** Centres of the overwing exits. */
  exits: number[];
  /** How far the wings and the tail move from where the design has them. */
  wingShift: number;
  tailShift: number;
  /** Size of the wings and engines: 1 as in the design, less on a shorter plane. */
  scale: number;
  /** Size of the tail, which shrinks less. */
  tailScale: number;
  /** Height the wings shrink towards: the first overwing exit, as the design has it. */
  wingAnchor: number;
  wingBottom: number;
  height: number;
}

export interface AircraftSeatMapModel {
  empty: boolean;
  title: string;
  aircraft: SeatMapAircraft;
  layout: SeatMapLayout;
  /** Seats in each class, and by status. */
  counts: Record<SeatClass, number> & { total: number; booked: number; selected: number; restricted: number; keptEmpty: number; accessible: number };
  /** The most seats that can be selected at once; 0: no limit. */
  maxSelected: number;
  /** Rows asked for; more than the layout has when the map leaves some out. */
  requestedRows: number;
  /** Fewer economy rows were asked for than the map draws. */
  raised: boolean;
}
