import type { AircraftSeatMapPayload } from '../../../../src/components/aircraft-seat-map/index.js';
import { headerControls } from '../shared.js';
import type { ChartConfig } from '../types.js';

const sample = (name: 'boeing' | 'airbus' | 'seatTypes' | 'airbusA318') => () => import('../data/aircraft-seat-map.js').then((m) => m[name]);

/** The map draws this many rows, both cabins together, so each cabin's limits depend on the other's rows. */
const MIN_ROWS = 15;
const MAX_ROWS = 50;

function rowNotice(business: number, economy: number): string {
  if (business + economy >= MAX_ROWS) return 'Row limit reached';
  return business + economy <= MIN_ROWS ? 'Minimum rows reached' : '';
}

function limitNotice(limit: number, seats: number): string {
  if (limit === seats) return `Only ${seats} seats available`;
  return limit < 1 ? 'No selection limit' : '';
}

/** There is always a title to hide: without a name in the data, the aircraft's. */
const [titleControl, showHeaderControl] = headerControls(() => 'aircraft', 'Empty: the name in the data, or else the aircraft’s.');

const aircraftSeatMap: ChartConfig = {
  id: 'aircraft-seat-map',
  title: 'Aircraft seat map',
  category: 'aviation',
  description: 'A plane’s cabin from above, laid out from its rows, with each seat available, booked or selected.',
  tag: 'ui9000-aircraft-seat-map',
  keywords: ['airplane', 'aircraft', 'plane', 'cabin', 'flight', 'boeing', 'airbus', 'seating'],
  stageHeight: 'fit',
  load: async () => {
    const [{ registerAircraftSeatMap }, { seatsToPick, withLetters, withRows }] = await Promise.all([
      import('../../../../src/components/aircraft-seat-map/element/ui9000-aircraft-seat-map.js'),
      import('../data/aircraft-seat-map.js'),
    ]);
    registerAircraftSeatMap();
    return {
      sampleData: (data, { businessRows, economyRows, businessLetters }) =>
        withLetters(
          withRows(data as AircraftSeatMapPayload, Number(businessRows), Number(economyRows)),
          Number(businessRows),
          String(businessLetters),
        ),
      dataMax: { maxSelected: (data) => seatsToPick(data as AircraftSeatMapPayload) },
    };
  },
  presets: [
    { id: '737-max-10', label: 'Boeing 737 MAX 10', icon: 'aircraft-seat-map-boeing', data: sample('boeing') },
    { id: 'a320', label: 'Airbus A320', icon: 'aircraft-seat-map-airbus', data: sample('airbus'), values: { economyRows: 24 } },
    {
      id: 'seat-types',
      label: 'Seat types',
      icon: 'aircraft-seat-map-seats',
      data: sample('seatTypes'),
      values: { businessLetters: 'ABCDEF', economyRows: 24 },
    },
    {
      id: 'a318',
      label: 'Airbus A318',
      icon: 'aircraft-seat-map-short',
      data: sample('airbusA318'),
      values: { businessRows: 2, economyRows: 17, maxSelected: 3 },
    },
  ],
  groupNotice: {
    Cabin: ({ businessRows, economyRows }) => rowNotice(Number(businessRows), Number(economyRows)),
    Display: ({ selectable, maxSelected }, maxima) => (selectable ? limitNotice(Number(maxSelected), maxima.maxSelected) : ''),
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
      description: 'Rows in business. 0 leaves the business cabin out. Both cabins together have 15 to 50.',
    },
    {
      property: 'businessLetters',
      target: 'data.businessLetters',
      type: 'enum',
      options: ['ACDF', 'ABEF', 'ABCD', 'ABCDEF'],
      optionLabels: { ACDF: 'A C – D F', ABEF: 'A B – E F', ABCD: 'A B – C D', ABCDEF: 'A B C – D E F' },
      dataValues: { ACDF: [...'ACDF'], ABEF: [...'ABEF'], ABCD: [...'ABCD'], ABCDEF: [...'ABCDEF'] },
      default: 'ACDF',
      label: 'Business seats',
      group: 'Cabin',
      description: 'The seat letters in business, left to right. Four name the same seats differently; six draw six seats a row, as in economy.',
      inertWhen: ({ values }) => Number(values.businessRows) === 0,
    },
    {
      property: 'blockMiddleBusinessSeats',
      target: 'data.blockMiddleBusinessSeats',
      type: 'boolean',
      // On is the chart's own default, so only off goes into the data.
      dataValues: { false: false },
      default: true,
      group: 'Cabin',
      description: 'With six business seats a row, the middle ones are kept empty, as airlines do: drawn as an outline, and never selected.',
      inertWhen: ({ values }) => Number(values.businessRows) === 0 || values.businessLetters !== 'ABCDEF',
    },
    {
      property: 'economyRows',
      target: 'data.economyRows',
      type: 'number',
      default: 32,
      min: 0,
      max: MAX_ROWS,
      minFor: (values) => Math.max(0, MIN_ROWS - Number(values.businessRows)),
      maxFor: (values) => Math.max(0, MAX_ROWS - Number(values.businessRows)),
      group: 'Cabin',
      description: 'Rows in economy, 6 seats each. 0 leaves the economy cabin out. Both cabins together have 15 to 50. The plane gets longer or shorter to fit them.',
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
      description: 'The most seats that can be selected at once, such as the number of passengers. Never more than there are seats to pick. With 1, picking another seat moves the selection to it. 0: no limit.',
      inertWhen: ({ values }) => values.selectable === false,
    },
    { property: 'showLegend', type: 'boolean', default: true, group: 'Display', description: 'What the marks and seat colours mean.', falseAttribute: true },
    { property: 'showTooltip', type: 'boolean', default: true, group: 'Display', description: 'The seat, its class and its status when hovering it.', falseAttribute: true },
    { property: 'showZoom', type: 'boolean', default: true, group: 'Display', description: 'Buttons to zoom in, out and back. Zoomed in, drag to pan or scroll to move along the plane; Ctrl or Cmd with the wheel, a pinch and a double click zoom too.', falseAttribute: true },
    titleControl,
    {
      property: 'chartSubtitle',
      type: 'string',
      default: '',
      group: 'Header',
      description: 'Text under the title, before the counts, such as the plane or the route. Empty: the subtitle in the data, if it has one.',
    },
    showHeaderControl,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set. Neither: the aircraft’s name, so give one to a plane of your own, such as Airbus A319.',
    subtitle: 'Text at the start of the line under the title, before the counts, when chart-subtitle is not set. Absent: only the counts.',
    aircraft: 'The plane to draw: 737-max-10, a320 or a318. If not set, 737-max-10. It comes with the real plane’s rows, exits, lavatories, galleys and missing seats, and any other field here replaces that part. If you change the number of rows, the overwing exits move to fit, and the exit doors and missing seats are left out.',
    businessRows: 'Rows in business, 4 seats each, or 6 with six businessLetters. Absent: 4, or 2 on the A318.',
    businessLetters: 'The seat letters in business, left to right, used in the lists of seats too. Four, such as A, B, E, F, rename the usual seats; six draw six seats a row, as in economy. Absent: A, C, D, F.',
    blockMiddleBusinessSeats: 'With six businessLetters, the middle seats in business are kept empty: an outline, apart from the restricted and booked ones. Absent: true. false opens them for sale.',
    economyRows: 'Rows in economy, 6 seats each; 15 to 50 with business. Absent: the aircraft’s own: 32, 24 on the A320 or 17 on the A318.',
    booked: 'Booked seats by number, such as 7A.',
    selected: 'Seats selected to begin with, by number. The viewer can change them unless selectable is off.',
    maxSelected: 'The most seats that can be selected at once. Absent: 1. 0: no limit. When selected lists more seats than this, or fewer can be picked, the limit is that many. With 1, picking another seat moves the selection to it; with more, once reached, one has to be let go before another can be picked.',
    restricted: 'Seats only some people can have, such as crew, passengers with a disability or frequent flyers, so the viewer can’t pick them: grey with a dash, in the total but not booked.',
    keptEmpty: 'Seats nobody will sit in, such as a middle seat sold as extra room or a broken one: an outline, in the total. One that is in booked as well shows as booked.',
    accessible: 'Seats suited to passengers with reduced mobility, marked with a wheelchair symbol. They can be free or booked; list them in restricted as well when only those passengers may have them.',
    removed: 'Seats the plane does not have: a gap, left out of every count. Absent: the aircraft’s own, half of the last row on the Airbuses and the window seats beside the exit doors behind the wing on the Boeing. An empty list adds those seats.',
    overwingExits: 'Rows with an overwing exit in front of them, such as 15 and 16. The wings follow them. Absent: the aircraft’s own, or as many placed by the number of rows. An empty list: none.',
    exitDoors: 'Rows with a full exit door in front of them, as long planes have behind the wing. Absent: the aircraft’s own, which only the Boeing has. An empty list: none. List the window seats beside a door in removed.',
    front: 'The rooms ahead of the front doors, left and right: lavatory, galley, or null for nothing. Absent: the aircraft’s own.',
    beforeRearDoors: 'The rooms between the last row and the rear doors, left and right of the aisle. A room goes beside the last row when the seats on its side are removed. An empty list: none. Absent: the aircraft’s own.',
    back: 'The rooms behind the rear doors, left to right, up to 4. An empty list: none. Absent: the aircraft’s own.',
  },
  dataShape: {
    summary: 'One cabin as an object: the aircraft, how many rows each class has, and which seats are booked or selected.',
  },
  whenToUse: {
    useFor: ['Which seats on a flight are free, booked or picked.', 'How long a plane is with more or fewer rows.'],
    avoid: ['Twin-aisle planes: only single-aisle ones are drawn.', 'Load factor across flights: a bar chart.'],
  },
};

export default aircraftSeatMap;
