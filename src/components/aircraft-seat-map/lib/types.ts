export type AircraftId = '737-max-10' | 'a320' | 'a318';
export type SeatClass = 'business' | 'economy';
/** `restricted`: only some people can have it, so it can't be picked. `keptEmpty`: nobody will sit there. */
export type SeatStatus = 'available' | 'booked' | 'selected' | 'restricted' | 'keptEmpty';

/**
 * What the element takes in `data`. Everything is optional: a bare aircraft draws its real cabin, and each field replaces
 * that part of it.
 */
export interface AircraftSeatMapPayload {
  chartType?: string;
  /** Title in the header. */
  name?: string;
  /** Text at the start of the line under the title, before the counts, such as the plane or the route. */
  subtitle?: string;
  /**
   * `737-max-10` (default), `a320` or `a318`; names such as "Airbus A320" work too. With another number of rows, its exit
   * rows and missing seats would be out of place: the overwing exits then go by the number of rows, the others go.
   */
  aircraft?: string;
  /** Rows in business, 4 seats each (6 with six `businessLetters`). Left out: the aircraft's usual 4, or 2 on the A318. 0: no business cabin. */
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
   * the place of the last. Left out: 1. 0: no limit. Never fewer than `selected` lists, so a seat let go can be replaced,
   * and never more than there are seats to pick.
   */
  maxSelected?: number;
  /**
   * Seats only some people can have, such as crew, passengers with a disability or frequent flyers: the viewer can't
   * pick them. They win over the other lists but `removed`.
   */
  restricted?: string[];
  /**
   * Seats nobody will sit in, such as a middle seat sold as extra room or a broken one: drawn as an outline. One that is
   * in `booked` as well shows as booked.
   */
  keptEmpty?: string[];
  /**
   * Seats suited to passengers with reduced mobility, marked with a wheelchair symbol. A mark, not a status: they can be
   * free, booked or, when only those passengers may have them, in `restricted` as well.
   */
  accessible?: string[];
  /** Seats the plane does not have: a gap, left out of every count. The other seats keep their numbers. */
  removed?: string[];
  /**
   * Row numbers with an overwing exit in front of them, e.g. `[15, 16]`; the wings follow. Left out: the aircraft's, or as
   * many placed by the number of rows. `[]`: none.
   */
  overwingExits?: number[];
  /** Row numbers with a full exit door in front of them, as long planes have behind the wing. Left out: the aircraft's. */
  exitDoors?: number[];
  /** The rooms ahead of the front doors, left and right. `null` leaves a side empty. Left out: the aircraft's. */
  front?: Array<SeatMapRoom | null>;
  /** The rooms between the last row and the rear doors, left and right of the aisle. Left out: the aircraft's. `[]`: none. */
  beforeRearDoors?: Array<SeatMapRoom | null>;
  /** The rooms behind the rear doors, left to right, up to 4. Left out: the aircraft's. */
  back?: Array<SeatMapRoom | null>;
}

export type SeatMapRoom = 'lavatory' | 'galley';

/** What is in each place for rooms, left to right. */
export type SeatMapRooms = Record<'front' | 'beforeRearDoors' | 'back', Array<SeatMapRoom | null>>;

/** Seat numbers in each of the payload's lists, and the seats kept empty. */
export type SeatMapMarks = Record<'booked' | 'selected' | 'restricted' | 'keptEmpty' | 'accessible' | 'removed', ReadonlySet<string>>;

export interface SeatMapShape {
  className: string;
  d: string;
}

export interface SeatMapDoor {
  d: string;
  arrow: string;
}

/** A place for a room: its outline, and the middle and size its symbol goes by. */
export interface SeatMapRoomSlot {
  d: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SeatMapArtwork {
  tail: SeatMapShape[];
  engines: SeatMapShape[];
  wings: SeatMapShape[];
  fuselage: string;
  cockpit: SeatMapShape[];
  fin: SeatMapShape[];
  floor: string;
  /** The ends of the cabin hold no seats: their doors are drawn as in the design and only move as a whole. */
  frontDoors: SeatMapDoor[];
  rearDoors: SeatMapDoor[];
  /** Left and right, ahead of the front doors. */
  front: SeatMapRoomSlot[];
  /** Left and right, between the last row and the rear doors. */
  beforeRearDoors: SeatMapRoomSlot[];
  /** The space behind the rear doors, which its rooms share. Each side: x at the top and at the bottom. */
  back: { left: [number, number]; right: [number, number]; top: number; bottom: number };
}

export interface SeatMapCabinPreset {
  /** Rows the real plane has. */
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
    /** Unless the data lists the exits: how many rows are ahead of the first one, on the real plane with this many. */
    usual: { rows: number; ahead: number };
  };
  /** The rooms it has when the data does not say. */
  rooms: SeatMapRooms;
  /** What goes with the rows in `cabins`, unless the data says otherwise. With other rows it would be out of place. */
  usualCabin: { overwingExits: number[]; exitDoors: number[]; removed: string[] };
  /** Where the design has its rear doors: the tail moves from there. */
  design: { rearDoorY: number };
  /** Where the wings join the fuselage, front to back. */
  wingRoot: [number, number];
  /** Where the real plane has its rear overwing exit along the wings as drawn: they move to bring it to the cabin's. */
  wingExitY: number;
  /** Where the fuselage outline starts to move with the wings, and with the tail. */
  split: { wing: number; tail: number };
  /** Lowest point of the wings, for the room left beside the tail. */
  wingBottom: number;
  /** Where the cabin floor ends and the tail cone begins. */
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
  /** Centres of the overwing exits, and of the exit doors between rows. */
  exits: number[];
  doors: number[];
  /** How far the wings and the tail move from where the design has them. */
  wingShift: number;
  tailShift: number;
  wingBottom: number;
  height: number;
}

export interface AircraftSeatMapModel {
  empty: boolean;
  title: string;
  subtitle: string;
  aircraft: SeatMapAircraft;
  layout: SeatMapLayout;
  /** Seats in each class, and by status. */
  counts: Record<SeatClass, number> & { total: number; booked: number; selected: number; restricted: number; keptEmpty: number; accessible: number };
  /** The most seats that can be selected at once; 0: no limit, or no seat to pick. */
  maxSelected: number;
  /** Rows asked for; more than the layout has when the map leaves some out. */
  requestedRows: number;
  /** Fewer economy rows were asked for than the map draws. */
  raised: boolean;
}
