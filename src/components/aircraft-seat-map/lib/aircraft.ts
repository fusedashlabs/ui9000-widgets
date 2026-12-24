import { AIRBUS_A320_ART, BOEING_737_MAX_10_ART } from './artwork.js';
import type { SeatMapAircraft, SeatMapRooms, AircraftId } from './types.js';

/** Usual business letters: they skip B and E, so the window seats are A and F in every row. */
const BUSINESS = ['A', 'C', 'D', 'F'];
const ECONOMY = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Seat pitch is the distance from one row to the next. This is 36 inches, Airbus's typical one in front. The design has
 * the rows closer, on the Boeing as close as in economy: six seats a row then look like economy too.
 */
const BUSINESS_SEAT_PITCH = 27.8;

/** The most common rooms, whichever the plane: Boeing draws its 737-800 this way, and Airbus its typical A320. */
const ROOMS: SeatMapRooms = { front: ['lavatory', 'galley'], beforeRearDoors: ['lavatory', 'lavatory'], back: ['galley'] };

/**
 * The two planes, measured from the design: with these rows, and its exits and rooms, the layout lands exactly on it.
 * Except the seats, which the design has about 2 to the left: here they are centred on `centerX`, as the row numbers are.
 * And the wings, which go where the real planes have them (Boeing's D6-38A004 and Airbus's AC A320, sections 2.2 and 2.7).
 * And the business rows, which are as far apart as Airbus has them (section 2.4).
 */
export const SEAT_MAP_AIRCRAFT: Record<AircraftId, SeatMapAircraft> = {
  '737-max-10': {
    id: '737-max-10',
    label: 'Boeing 737 MAX 10',
    art: BOEING_737_MAX_10_ART,
    centerX: 600,
    floorX: [545.81, 653.4],
    firstRowY: 186.66,
    cabinGap: 22.04,
    cabins: {
      business: { rows: 4, letters: BUSINESS, x: [552.52, 578.44, 609.56, 635.48], pitch: BUSINESS_SEAT_PITCH },
      economy: { rows: 27, letters: ECONOMY, x: [552.52, 565.48, 578.45, 609.55, 622.52, 635.48], pitch: 20.741 },
    },
    exits: { x: [550.35, 635.25], size: 14.26, gap: 16.85, center: 4.38, usual: { rows: 36, ahead: 16 } },
    rooms: ROOMS,
    design: { rearDoorY: 905.97 },
    wingRoot: [441.5, 640],
    wingExitY: 534,
    split: { wing: 500, tail: 500 },
    wingBottom: 769,
    tailStart: 950,
  },
  a320: {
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
        rows: 25,
        letters: ECONOMY,
        x: [549.73, 563.72, 577.71, 611.29, 625.28, 639.27],
        pitch: 20.229,
        firstRow: 10,
      },
    },
    exits: { x: [546.7, 639.74], size: 13.92, gap: 11.38, center: 1.94, usual: { rows: 29, ahead: 9 } },
    rooms: ROOMS,
    design: { rearDoorY: 830.58 },
    wingRoot: [340, 562],
    wingExitY: 456,
    split: { wing: 248, tail: 690 },
    wingBottom: 657.35,
    tailStart: 885,
  },
};

export const DEFAULT_AIRCRAFT: AircraftId = '737-max-10';

/** `a320`, "Airbus A320-200", "Boeing 737 MAX 10" → the preset. Anything else draws the 737 MAX 10. */
export function resolveAircraft(value: unknown): SeatMapAircraft {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).toLowerCase() : '';
  return SEAT_MAP_AIRCRAFT[/a\s*-?320/.test(text) ? 'a320' : DEFAULT_AIRCRAFT];
}
