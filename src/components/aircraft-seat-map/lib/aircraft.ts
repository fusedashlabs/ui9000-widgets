import { AIRBUS_A320_ART, BOEING_737_MAX_10_ART } from './artwork.js';
import type { SeatMapAircraft, AircraftId } from './types.js';

/** Usual business letters: they skip B and E, so the window seats are A and F in every row. */
const BUSINESS = ['A', 'C', 'D', 'F'];
const ECONOMY = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Seat pitch is the distance from one row to the next. This is 36 inches, Airbus's typical one in front. The design has
 * the rows closer, on the Boeing as close as in economy: six seats a row then look like economy too.
 */
const BUSINESS_SEAT_PITCH = 27.8;

/**
 * Boeing's own two-class layout: 16 seats in business and 188 in economy (airport planning document D6-38A004, 2.4.5).
 * Measured from the design, as the A320 is: with its 27 and 25 economy rows, exits and rooms, the layout lands on it.
 * Except the seats, which the design has about 2 to the left: here they are centred on `centerX`, as the row numbers are.
 * And the wings, which go where the real planes have them (Boeing's D6-38A004 and Airbus's AC A320, sections 2.2 and 2.7).
 * And the business rows, which are as far apart as Airbus has them (section 2.4).
 */
const BOEING_737_MAX_10: SeatMapAircraft = {
  id: '737-max-10',
  label: 'Boeing 737 MAX 10',
  art: BOEING_737_MAX_10_ART,
  centerX: 600,
  floorX: [545.81, 653.4],
  firstRowY: 186.66,
  cabinGap: 22.04,
  cabins: {
    business: { rows: 4, letters: BUSINESS, x: [552.52, 578.44, 609.56, 635.48], pitch: BUSINESS_SEAT_PITCH },
    economy: { rows: 32, letters: ECONOMY, x: [552.52, 565.48, 578.45, 609.55, 622.52, 635.48], pitch: 20.741 },
  },
  exits: { x: [550.35, 635.25], size: 14.26, gap: 16.85, center: 4.38, usual: { rows: 36, ahead: 16 } },
  rooms: { front: ['lavatory', 'galley'], beforeRearDoors: ['lavatory', 'galley'], back: ['lavatory', 'lavatory', 'galley'] },
  // no window seats beside the exit doors behind the wing
  usualCabin: { overwingExits: [17, 18], exitDoors: [28], removed: ['27A', '27F', '28A', '28F'] },
  design: { rearDoorY: 905.97 },
  wingRoot: [441.5, 640],
  wingExitY: 534,
  split: { wing: 500, tail: 500 },
  wingBottom: 769,
  tailStart: 950,
};

/** Delta's layout: 16 seats in business and 141 in economy, rows 10 to 33. */
const AIRBUS_A320: SeatMapAircraft = {
  id: 'a320',
  label: 'Airbus A320',
  art: AIRBUS_A320_ART,
  centerX: 600.5,
  floorX: [542.27, 658.73],
  firstRowY: 186.78,
  cabinGap: 19.23,
  cabins: {
    business: { rows: 4, letters: BUSINESS, x: [549.73, 577.71, 611.29, 639.27], pitch: BUSINESS_SEAT_PITCH },
    economy: {
      rows: 24,
      letters: ECONOMY,
      x: [549.73, 563.72, 577.71, 611.29, 625.28, 639.27],
      pitch: 20.229,
      firstRow: 10,
    },
  },
  exits: { x: [546.7, 639.74], size: 13.92, gap: 11.38, center: 1.94, usual: { rows: 29, ahead: 9 } },
  rooms: { front: ['lavatory', 'galley'], beforeRearDoors: [], back: ['galley', 'lavatory', 'lavatory'] },
  // no seats at the back left
  usualCabin: { overwingExits: [15, 16], exitDoors: [], removed: ['33A', '33B', '33C'] },
  design: { rearDoorY: 830.58 },
  wingRoot: [340, 562],
  wingExitY: 456,
  split: { wing: 248, tail: 690 },
  wingBottom: 657.35,
  tailStart: 885,
};

/** The A320's shortest version, in Airbus's own two-class layout: 8 seats in front and 99 in economy (AC A318, 2-4-1). */
const AIRBUS_A318: SeatMapAircraft = {
  ...AIRBUS_A320,
  id: 'a318',
  label: 'Airbus A318',
  cabins: {
    business: { ...AIRBUS_A320.cabins.business, rows: 2 },
    economy: { ...AIRBUS_A320.cabins.economy, rows: 17 },
  },
  // a lavatory takes the place of half the last row
  rooms: { front: ['lavatory', 'galley'], beforeRearDoors: [null, 'lavatory'], back: ['lavatory', 'galley'] },
  usualCabin: { overwingExits: [15], exitDoors: [], removed: ['26D', '26E', '26F'] },
};

export const SEAT_MAP_AIRCRAFT: Record<AircraftId, SeatMapAircraft> = {
  '737-max-10': BOEING_737_MAX_10,
  a320: AIRBUS_A320,
  a318: AIRBUS_A318,
};

export const DEFAULT_AIRCRAFT: AircraftId = '737-max-10';

/** `a320`, "Airbus A320-200", "Boeing 737 MAX 10" → the plane. Anything else draws the 737 MAX 10. */
export function resolveAircraft(value: unknown): SeatMapAircraft {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).toLowerCase() : '';
  const airbus = /a\s*-?(318|320)/.exec(text);
  return SEAT_MAP_AIRCRAFT[airbus ? (`a${airbus[1]}` as AircraftId) : DEFAULT_AIRCRAFT];
}
