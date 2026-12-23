import type { AircraftSeatMapPayload } from '../../../../src/components/aircraft-seat-map/index.js';
import { normalizeAircraftSeatMap } from '../../../../src/components/aircraft-seat-map/lib/index.js';

export const boeing: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: '737-max-10',
  businessRows: 4,
  economyRows: 27,
  booked: ['4C', '7A', '7B', '7C', '8F', '10D', '10E', '10F'],
  maxSelected: 1,
};

export const airbus: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: 'a320',
  businessRows: 4,
  economyRows: 25,
  booked: ['4C', '12A', '12B', '12C', '13F'],
  maxSelected: 1,
  // the design this plane is drawn from has no seats at the back left
  removed: ['34A', '34B', '34C'],
};

export const seatTypes: AircraftSeatMapPayload = {
  ...airbus,
  restricted: ['10A', '10B', '10C', '34F'],
  keptEmpty: ['10E', '11B', '11E'],
  accessible: ['10C', '10D'],
  removed: ['14A', '14F', '16A', '16F', '34A', '34B', '34C'],
};

export const fewerRows: AircraftSeatMapPayload = {
  chartType: 'aircraftSeatMap',
  aircraft: 'a320',
  businessRows: 2,
  economyRows: 15,
  booked: ['2C', '11D'],
  maxSelected: 3,
  removed: ['24A', '24B', '24C'],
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
