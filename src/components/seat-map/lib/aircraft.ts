import { AIRBUS_A320_ART, BOEING_737_MAX_10_ART } from './artwork.js';
import type { SeatMapAircraft, SeatMapAircraftId } from './types.js';

/** Business letters skip B and E, so the window seats are A and F in every row. */
const BUSINESS = ['A', 'C', 'D', 'F'];
const ECONOMY = ['A', 'B', 'C', 'D', 'E', 'F'];

/** The two planes, measured from the design: with these rows the layout lands exactly on it. */
export const SEAT_MAP_AIRCRAFT: Record<SeatMapAircraftId, SeatMapAircraft> = {
  '737-max-10': {
    id: '737-max-10',
    label: 'Boeing 737 MAX 10',
    art: BOEING_737_MAX_10_ART,
    centerX: 600,
    floorX: [545.81, 653.4],
    firstRowY: 186.66,
    cabinGap: 22.04,
    cabins: {
      business: { rows: 4, letters: BUSINESS, x: [551, 576.92, 608.03, 633.95], pitch: 20.741 },
      economy: { rows: 27, letters: ECONOMY, x: [550.35, 563.31, 576.28, 607.38, 620.34, 633.3], pitch: 20.741 },
    },
    exits: { x: [550.35, 635.25], size: 14.26, gap: 16.85, center: 4.38, share: 16 / 31, between: 2 },
    split: { wing: 500, tail: 500 },
    wingRoots: [542.78, 657.22],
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
      business: { rows: 4, letters: BUSINESS, x: [547.33, 575.31, 608.9, 636.88], pitch: 24.022 },
      economy: {
        rows: 25,
        letters: ECONOMY,
        x: [547.33, 561.32, 575.31, 608.9, 622.89, 636.88],
        pitch: 20.229,
        firstRow: 10,
        // the rear galley takes the left side
        lastRow: ['D', 'E', 'F'],
      },
    },
    exits: { x: [546.7, 639.74], size: 13.92, gap: 11.38, center: 1.94, share: 9 / 29, between: 1 },
    split: { wing: 248, tail: 690 },
    wingRoots: [540.06, 661.27],
    wingBottom: 657.35,
    tailStart: 885,
  },
};

export const DEFAULT_AIRCRAFT: SeatMapAircraftId = '737-max-10';

/** `a320`, "Airbus A320-200", "Boeing 737 MAX 10" → the preset. Anything else draws the 737 MAX 10. */
export function resolveAircraft(value: unknown): SeatMapAircraft {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).toLowerCase() : '';
  return SEAT_MAP_AIRCRAFT[/a\s*-?320/.test(text) ? 'a320' : DEFAULT_AIRCRAFT];
}
