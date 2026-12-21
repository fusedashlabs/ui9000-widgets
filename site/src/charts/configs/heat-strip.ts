import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const heatStrip: ChartConfig = {
  id: 'heat-strip',
  title: 'Heat strip',
  category: 'distribution',
  description: 'A distribution per category: a row of cells along the value axis, each shaded by how many fall there.',
  tag: 'ui9000-heat-strip-chart',
  keywords: ['range heatmap', 'distribution by category', 'latency'],
  stageHeight: 520,
  load: async () => {
    await import('../../../../src/components/heat-strip-chart/element/ui9000-heat-strip-chart.js');
  },
  presets: [
    {
      id: 'services',
      label: '24 services',
      icon: 'heat-strip',
      data: () => import('../../../../src/stories/fixtures/heat-strip.default.json').then((m) => m.default),
    },
    {
      id: 'few',
      label: 'Five services',
      icon: 'heat-strip-few',
      data: () => import('../../../../src/stories/fixtures/heat-strip.few.json').then((m) => m.default),
    },
  ],
  controls: [
    { property: 'showLegend', type: 'boolean', default: true, description: 'The colour key above the rows.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The value and its count in a tooltip when hovering a cell.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The category field (a row each, in data order), then the numeric value field.',
    yAxe: 'The count field. Left out, every row of data counts once.',
    axisDetails: 'Labels for the axis, the key, the tooltip and the screen reader.',
    data: 'The rows: one per category per value (duplicates are summed), or raw records without a count.',
  },
  whenToUse: {
    useFor: [
      'Comparing the shape of a distribution across many categories: which are tight, which have a long tail.',
      'When the count at each value matters, not only the quartiles.',
    ],
    avoid: [
      'One distribution: a histogram shows it.',
      'Continuous values with no common step: bin them first, or use a box plot or violin.',
    ],
  },
};

export default heatStrip;
