import type { AircraftSeatMapPayload } from '../../../../src/components/aircraft-seat-map/index.js';
import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const sample = (name: 'boeing' | 'airbus' | 'leftOut' | 'fewerRows') => () => import('../data/aircraft-seat-map.js').then((m) => m[name]);

/** The map draws this many rows, both cabins together, so each cabin's limits depend on the other's rows. */
const MIN_ROWS = 15;
const MAX_ROWS = 50;

function rowNotice(business: number, economy: number): string {
  if (business + economy >= MAX_ROWS) return 'Row limit reached';
  return business + economy <= MIN_ROWS ? 'Minimum rows reached' : '';
}

const aircraftSeatMap: ChartConfig = {
  id: 'aircraft-seat-map',
  title: 'Aircraft seat map',
  category: 'aviation',
  description: 'A plane’s cabin from above, laid out from its rows, with each seat available, booked or selected.',
  tag: 'ui9000-aircraft-seat-map',
  keywords: ['airplane', 'aircraft', 'plane', 'cabin', 'flight', 'boeing', 'airbus', 'seating'],
  stageHeight: 'auto',
  load: async () => {
    const [{ registerAircraftSeatMap }, { withRows }] = await Promise.all([
      import('../../../../src/components/aircraft-seat-map/element/ui9000-aircraft-seat-map.js'),
      import('../data/aircraft-seat-map.js'),
    ]);
    registerAircraftSeatMap();
    return {
      sampleData: (data, { businessRows, economyRows }) => withRows(data as AircraftSeatMapPayload, Number(businessRows), Number(economyRows)),
    };
  },
  presets: [
    { id: '737-max-10', label: 'Boeing 737 MAX 10', icon: 'aircraft-seat-map-boeing', data: sample('boeing') },
    { id: 'a320', label: 'Airbus A320', icon: 'aircraft-seat-map-airbus', data: sample('airbus'), values: { economyRows: 25 } },
    {
      id: 'left-out',
      label: 'Unavailable, removed',
      icon: 'aircraft-seat-map-gaps',
      data: sample('leftOut'),
      values: { economyRows: 25 },
    },
    {
      id: 'fewer',
      label: 'Fewer rows',
      icon: 'aircraft-seat-map-short',
      data: sample('fewerRows'),
      values: { businessRows: 2, economyRows: 15, maxSelected: 3 },
    },
  ],
  groupNotice: {
    Cabin: ({ businessRows, economyRows }) => rowNotice(Number(businessRows), Number(economyRows)),
  },
  controls: [
    {
      property: 'businessRows',
      target: 'data.businessRows',
      type: 'number',
      default: 4,
      min: 0,
      max: MAX_ROWS,
      minFor: (values) => Math.max(0, MIN_ROWS - Number(values.economyRows)),
      maxFor: (values) => Math.max(0, MAX_ROWS - Number(values.economyRows)),
      group: 'Cabin',
      description: 'Rows in business, 4 seats each. 0 leaves the business cabin out. Both cabins together have 15 to 50.',
    },
    {
      property: 'economyRows',
      target: 'data.economyRows',
      type: 'number',
      default: 27,
      min: 0,
      max: MAX_ROWS,
      minFor: (values) => Math.max(0, MIN_ROWS - Number(values.businessRows)),
      maxFor: (values) => Math.max(0, MAX_ROWS - Number(values.businessRows)),
      group: 'Cabin',
      description: 'Rows in economy, 6 seats each. 0 leaves the economy cabin out. Both cabins together have 15 to 50. The plane gets longer or shorter to fit them, with smaller wings and tail when it is shorter.',
    },
    { property: 'selectable', type: 'boolean', default: true, group: 'Display', description: 'Clicking a free seat selects it, clicking it again lets it go. Each click sends a ui9000-select event with the seat and all selected seats.', falseAttribute: true },
    {
      property: 'maxSelected',
      target: 'data.maxSelected',
      type: 'number',
      default: 1,
      min: 0,
      label: 'Selection limit',
      group: 'Display',
      description: 'The most seats that can be selected at once, such as the number of passengers. With 1, picking another seat moves the selection to it. 0: no limit.',
      inertWhen: ({ values }) => values.selectable === false,
    },
    { property: 'showLegend', type: 'boolean', default: true, group: 'Display', description: 'What the marks and seat colours mean.', falseAttribute: true },
    { property: 'showTooltip', type: 'boolean', default: true, group: 'Display', description: 'The seat, its class and its status when hovering it.', falseAttribute: true },
    { property: 'showZoom', type: 'boolean', default: true, group: 'Display', description: 'Buttons to zoom in, out and back. Zoomed in, drag to pan or scroll to move along the plane; Ctrl or Cmd with the wheel, a pinch and a double click zoom too.', falseAttribute: true },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set. Neither: the aircraft’s name.',
    aircraft: '737-max-10 or a320.',
    businessRows: 'Rows in business, 4 seats each. Absent: 4.',
    economyRows: 'Rows in economy, 6 seats each; 15 to 50 with business. Absent: the aircraft’s usual 27 or 25.',
    booked: 'Booked seats by number, such as 7A.',
    selected: 'Seats selected to begin with, by number. The viewer can change them unless selectable is off.',
    maxSelected: 'The most seats that can be selected at once. Absent: 1. 0: no limit. When selected lists more seats than this, the limit is that many. With 1, picking another seat moves the selection to it; with more, once reached, one has to be let go before another can be picked.',
    unavailable: 'Seats never for sale, such as crew seats: grey with a cross, in the total but not booked.',
    removed: 'Seats the plane does not have: a gap, left out of every count. The Airbus A320 samples list A, B and C of the last row, because the layout they are drawn from has no seats at the back left; take them out of the list to add those seats.',
  },
  dataShape: {
    summary: 'One cabin as an object: the aircraft, how many rows each class has, and which seats are booked or selected.',
  },
  whenToUse: {
    useFor: ['Which seats on a flight are free, booked or picked.', 'How long a plane is with more or fewer rows.'],
    avoid: ['Twin-aisle planes: only the two single-aisle ones are drawn.', 'Load factor across flights: a bar chart.'],
  },
};

export default aircraftSeatMap;
