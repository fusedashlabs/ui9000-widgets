import type { SeatMapPayload } from '../../../../src/components/seat-map/index.js';
import { normalizeSeatMap } from '../../../../src/components/seat-map/lib/index.js';

export const boeing: SeatMapPayload = {
  chartType: 'seatMap',
  aircraft: '737-max-10',
  businessRows: 4,
  economyRows: 27,
  booked: ['4C', '7A', '7B', '7C', '8F', '10D', '10E', '10F'],
};

export const airbus: SeatMapPayload = {
  chartType: 'seatMap',
  aircraft: 'a320',
  businessRows: 4,
  economyRows: 25,
  booked: ['4C', '12A', '12B', '12C', '13F'],
  // the design this plane is drawn from has no seats at the back left
  removed: ['34A', '34B', '34C'],
};

export const leftOut: SeatMapPayload = {
  ...airbus,
  unavailable: ['10A', '10B', '10C', '34F'],
  removed: ['14A', '14F', '16A', '16F', '34A', '34B', '34C'],
};

export const fewerRows: SeatMapPayload = {
  chartType: 'seatMap',
  aircraft: 'a320',
  businessRows: 2,
  economyRows: 15,
  booked: ['2C', '11D'],
  removed: ['24A', '24B', '24C'],
};

const lastRow = (data: SeatMapPayload) => normalizeSeatMap(data).layout.rows.at(-1)!.number;

/** A sample for the rows picked in the settings: seats it removes from its last row stay in the last row. */
export function withRows(data: SeatMapPayload, businessRows: number, economyRows: number): SeatMapPayload {
  if (!data.removed) return data;
  const from = lastRow(data);
  const to = lastRow({ ...data, businessRows, economyRows });
  return { ...data, removed: data.removed.map((id) => (Number.parseInt(id, 10) === from ? id.replace(/^\d+/, String(to)) : id)) };
}
