export type AircraftId = '737-max-10' | 'a320';
export type SeatClass = 'business' | 'economy';
export type SeatStatus = 'available' | 'booked' | 'selected' | 'unavailable';

/** What the element takes in `data`. Everything is optional: a bare aircraft draws its usual cabin. */
export interface AircraftSeatMapPayload {
  chartType?: string;
  /** Title in the header. */
  name?: string;
  /** `737-max-10` (default) or `a320`; names such as "Airbus A320" work too. */
  aircraft?: string;
  /** Rows in business, 4 seats each. Left out: the aircraft's usual 4. 0: no business cabin. */
  businessRows?: number | string;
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
  /** Seats that are there but never for sale, such as crew seats. They win over the other lists. */
  unavailable?: string[];
  /** Seats the plane does not have: a gap, left out of every count. The other seats keep their numbers. */
  removed?: string[];
}

/** Seat numbers in each of the payload's lists. */
export type SeatMapMarks = Record<'booked' | 'selected' | 'unavailable' | 'removed', ReadonlySet<string>>;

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
  counts: Record<SeatClass, number> & { total: number; booked: number; selected: number; unavailable: number };
  /** The most seats that can be selected at once; 0: no limit. */
  maxSelected: number;
  /** Rows asked for; more than the layout has when the map leaves some out. */
  requestedRows: number;
  /** Fewer economy rows were asked for than the map draws. */
  raised: boolean;
}
