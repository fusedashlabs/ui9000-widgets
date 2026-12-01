import type { ChartConfig } from '../types.js';

const statusGauge: ChartConfig = {
  id: 'status-gauge',
  title: 'Status gauge',
  category: 'headline',
  description: 'Shows one health score on a dial, with a card for each metric behind it, its value on a ticked range.',
  tag: 'ui9000-status-gauge-widget',
  keywords: ['gauge', 'dial', 'health', 'meter'],
  // Storybook's frame: the card is drawn for a narrow column.
  stageWidth: 380,
  stageHeight: 640,
  load: async () => {
    await import('../../../../src/components/status-gauge-widget/element/ui9000-status-gauge-widget.js');
  },
  presets: [
    {
      id: 'antenna',
      label: 'Antenna',
      icon: 'gauge',
      data: () => import('../../../../src/stories/fixtures/status-gauge.mock.json').then((m) => m.default),
    },
    {
      id: 'six-cards',
      label: 'Six cards',
      icon: 'gauge-many',
      data: () => import('../../../../src/stories/fixtures/status-gauge-many.mock.json').then((m) => m.default),
    },
  ],
  // The card has no options: no header (it turns its own off), and the dial is a fixed health spectrum.
  controls: [],
  dataFields: {
    name: 'Title on the card.',
    description: 'Line under the title.',
    xAxe: 'Field of a row with the metric’s key.',
    yAxe: 'Field of a row with the value.',
    data: 'The rows: the one with role gauge is the dial, every other row a card.',
    axisDetails: 'Label and unit of each metric, by its key.',
  },
  dataShape: {
    summary: 'A FuseDash widget payload: one row per metric, the gauge row for the dial, and the labels in axisDetails.',
    list: 'data',
    listTitle: 'Each row in data',
    item: {
      key: 'The metric’s key, as named in xAxe; its label comes from axisDetails.',
      role: 'gauge: this row is the dial. metric, or none: a card.',
      value: 'The value, as named in yAxe.',
      status: 'Status word under the dial.',
      level: 'ok, warning or critical: the card’s colour.',
      min: 'Bottom of the range.',
      max: 'Top of the range.',
      ratio: 'How far along the range the bar reaches, 0 to 1. Absent: from the value.',
    },
  },
  whenToUse: {
    useFor: ['The health of one unit at a glance, with the readings behind it.', 'A side panel beside a map or a list of assets.'],
    avoid: ['Comparing units: put their scores in a bar chart.', 'A value with no healthy range: a KPI fits.'],
  },
};

export default statusGauge;
