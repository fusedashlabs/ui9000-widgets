import type { AircraftSeatMapPayload } from '../../../../src/components/aircraft-seat-map/index.js';
import { normalizeAircraftSeatMap } from '../../../../src/components/aircraft-seat-map/lib/index.js';

/** Boeing's own two-class layout: 16 seats in business and 188 in economy (airport planning document D6-38A004, 2.4.5). */
export const boeing: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: '737-max-10',
  businessRows: 4,
  economyRows: 32,
  booked: ['4C', '7A', '7B', '7C', '8F', '10D', '10E', '10F'],
  maxSelected: 1,
  // no window seats beside the exit doors behind the wing
  removed: ['27A', '27F', '28A', '28F'],
};

/** Delta's layout: 16 seats in business and 141 in economy, rows 10 to 33. */
export const airbus: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: 'a320',
  businessRows: 4,
  economyRows: 24,
  booked: ['4C', '12A', '12B', '12C', '13F'],
  maxSelected: 1,
  // no seats at the back left
  removed: ['33A', '33B', '33C'],
};

export const seatTypes: AircraftSeatMapPayload = {
  ...airbus,
  restricted: ['10A', '10B', '10C', '33F'],
  keptEmpty: ['10E', '11B', '11E'],
  accessible: ['10C', '10D'],
  removed: ['14A', '14F', '16A', '16F', '33A', '33B', '33C'],
};

export const airbusA318: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  // the A320's shortest version, in its usual two classes: 8 seats in front and 99 in economy, half a row at the back
  name: 'Airbus A318',
  aircraft: 'a320',
  businessRows: 2,
  economyRows: 17,
  booked: ['2C', '11D'],
  maxSelected: 3,
  removed: ['26A', '26B', '26C'],
};

const lastRow = (data: AircraftSeatMapPayload) => normalizeAircraftSeatMap(data).layout.rows.at(-1)!.number;

/** A sample for the rows picked in the settings: seats it removes from its last row stay in the last row. */
export function withRows(data: AircraftSeatMapPayload, businessRows: number, economyRows: number): AircraftSeatMapPayload {
  if (!data.removed) return data;
  const from = lastRow(data);
  const to = lastRow({ ...data, businessRows, economyRows });
  return { ...data, removed: data.removed.map((id) => (Number.parseInt(id, 10) === from ? id.replace(/^\d+/, String(to)) : id)) };
}

/** A sample for the business letters picked in the settings: its booked business seats stay the same seats. */
export function withLetters(data: AircraftSeatMapPayload, businessRows: number, letters: string): AircraftSeatMapPayload {
  if (letters.length !== 4 || !data.booked) return data;
  const rename = (id: string) =>
    Number.parseInt(id, 10) <= businessRows ? id.replace(/[ACDF]$/, (letter) => letters['ACDF'.indexOf(letter)]) : id;
  return { ...data, booked: data.booked.map(rename) };
}
