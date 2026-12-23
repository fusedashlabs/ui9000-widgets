import type { SeatMapPayload } from '../../../../src/components/seat-map/index.js';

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
};

export const leftOut: SeatMapPayload = {
  ...airbus,
  unavailable: ['10A', '10B', '10C', '34F'],
  removed: ['14A', '14F', '16A', '16F'],
};

export const fewerRows: SeatMapPayload = {
  chartType: 'seatMap',
  aircraft: 'a320',
  businessRows: 2,
  economyRows: 15,
  booked: ['2C', '11D'],
};
