import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const sample = (name: 'boeing' | 'airbus' | 'leftOut' | 'fewerRows') => () => import('../data/seat-map.js').then((m) => m[name]);

/** The map draws this many rows in all, so each cabin can have what the other leaves. */
const MAX_ROWS = 50;

const seatMap: ChartConfig = {
  id: 'seat-map',
  title: 'Seat map',
  category: 'aviation',
  description: 'A plane’s cabin from above, laid out from its rows, with each seat available, booked or selected.',
  tag: 'ui9000-seat-map',
  keywords: ['airplane', 'aircraft', 'plane', 'cabin', 'flight', 'boeing', 'airbus', 'seating'],
  stageHeight: 'auto',
  load: async () => {
    const { registerSeatMap } = await import('../../../../src/components/seat-map/element/ui9000-seat-map.js');
    registerSeatMap();
  },
  presets: [
    { id: '737-max-10', label: 'Boeing 737 MAX 10', icon: 'seat-map-boeing', data: sample('boeing') },
    { id: 'a320', label: 'Airbus A320', icon: 'seat-map-airbus', data: sample('airbus'), values: { economyRows: 25 } },
    {
      id: 'left-out',
      label: 'Unavailable, removed',
      icon: 'seat-map-gaps',
      data: sample('leftOut'),
      values: { economyRows: 25 },
    },
    {
      id: 'fewer',
      label: 'Fewer rows',
      icon: 'seat-map-short',
      data: sample('fewerRows'),
      values: { businessRows: 2, economyRows: 15 },
    },
  ],
  groupNotice: {
    Cabin: ({ businessRows, economyRows }) => (Number(businessRows) + Number(economyRows) >= MAX_ROWS ? 'Row limit reached' : ''),
  },
  controls: [
    {
      property: 'businessRows',
      target: 'data.businessRows',
      type: 'number',
      default: 4,
      min: 0,
      max: 35,
      maxFor: (values) => Math.max(0, MAX_ROWS - Number(values.economyRows)),
      group: 'Cabin',
      description: 'Rows in business, 4 seats each. 0 leaves the business cabin out. Both cabins together have up to 50.',
    },
    {
      property: 'economyRows',
      target: 'data.economyRows',
      type: 'number',
      default: 27,
      min: 15,
      max: MAX_ROWS,
      maxFor: (values) => Math.max(15, MAX_ROWS - Number(values.businessRows)),
      group: 'Cabin',
      description: 'Rows in economy, 6 seats each, at least 15, and up to 50 with business. The plane gets longer or shorter to fit them, with smaller wings and tail when it is shorter.',
    },
    { property: 'selectable', type: 'boolean', default: true, group: 'Display', description: 'Clicking a free seat selects it, clicking it again lets it go. Each click sends a ui9000-select event with the seat and all selected seats.', falseAttribute: true },
    {
      property: 'maxSelected',
      target: 'data.maxSelected',
      type: 'number',
      default: 0,
      min: 0,
      label: 'Selection limit',
      group: 'Display',
      description: 'The most seats that can be selected at once, such as the number of passengers. 0: no limit.',
      inertWhen: ({ values }) => values.selectable === false,
    },
    { property: 'showLegend', type: 'boolean', default: true, group: 'Display', description: 'What the marks and seat colours mean.', falseAttribute: true },
    { property: 'showTooltip', type: 'boolean', default: true, group: 'Display', description: 'The seat, its class and its status when hovering it.', falseAttribute: true },
    { property: 'showZoom', type: 'boolean', default: true, group: 'Display', description: 'Buttons to zoom in, out and back. Zoomed in, drag to pan; Ctrl or Cmd with the wheel, a pinch and a double click zoom too.', falseAttribute: true },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set. Neither: the aircraft’s name.',
    aircraft: '737-max-10 or a320.',
    businessRows: 'Rows in business, 4 seats each. Absent: 4.',
    economyRows: 'Rows in economy, 6 seats each, at least 15; the A320’s last row has only D, E and F. Absent: the aircraft’s usual 27 or 25.',
    booked: 'Booked seats by number, such as 7A.',
    selected: 'Seats selected to begin with, by number. The viewer can change them unless selectable is off.',
    maxSelected: 'The most seats that can be selected at once. 0 or absent: no limit. Once reached, one has to be let go before another can be picked.',
    unavailable: 'Seats never for sale, such as crew seats: grey with a cross, in the total but not booked.',
    removed: 'Seats the plane does not have: a gap, left out of every count.',
  },
  dataShape: {
    summary: 'One cabin as an object: the aircraft, how many rows each class has, and which seats are booked or selected.',
  },
  whenToUse: {
    useFor: ['Which seats on a flight are free, booked or picked.', 'How long a plane is with more or fewer rows.'],
    avoid: ['Twin-aisle planes: only the two single-aisle ones are drawn.', 'Load factor across flights: a bar chart.'],
  },
};

export default seatMap;
