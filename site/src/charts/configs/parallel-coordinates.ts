import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const parallelCoordinates: ChartConfig = {
  id: 'parallel-coordinates',
  title: 'Parallel coordinates',
  category: 'many-metrics',
  description: 'Draws each item as a line across parallel axes, one axis per metric.',
  tag: 'ui9000-parallel-coordinates-chart',
  keywords: ['multivariate', 'parallel axes'],
  load: async () => {
    await import('../../../../src/components/parallel-coordinates-chart/element/ui9000-parallel-coordinates-chart.js');
  },
  presets: [
    {
      id: 'by-group',
      label: 'By group',
      icon: 'parallel',
      data: () => import('../../../../src/stories/fixtures/parallel-coordinates.fusedash.json').then((m) => m.default),
    },
    {
      id: 'distribution',
      label: 'With distribution',
      icon: 'parallel-bins',
      data: () => import('../../../../src/stories/fixtures/combined.js').then((m) => m.gridDaysParallel),
      values: { orientation: 'vertical', showDistribution: true },
      stageHeight: 520,
    },
  ],
  controls: [
    {
      property: 'orientation',
      type: 'enum',
      options: ['horizontal', 'vertical'],
      // The element's own default is '' (the payload's orientation, else horizontal): horizontal with this data.
      default: 'horizontal',
      description: 'Axes stacked down the page (horizontal) or side by side across the width (vertical).',
    },
    {
      property: 'showDistribution',
      type: 'boolean',
      default: false,
      description: 'How many items fall where along each axis, as a small histogram behind the lines.',
    },
    { property: 'showLegend', type: 'boolean', default: true, falseAttribute: true, description: 'Colour scale on the right, for the axis that colours the lines (click an axis to change it).' },
    { property: 'showTooltip', type: 'boolean', default: true, falseAttribute: true, description: 'The item’s values in a tooltip when hovering its line.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    orientation: 'Horizontal or vertical axes, when the orientation attribute is not set.',
    xAxe: 'Field of a row with the item id.',
    yAxe: 'The metric fields: one axis each.',
    formatting: 'The two ends of the colour scale, under the keys defaultMin and defaultMax.',
    uniqueValues: 'The axes, in order.',
    data: 'The rows: one line each.',
  },
  whenToUse: {
    useFor: ['Comparing items across four or more metrics at once.', 'Finding groups of items with similar profiles.'],
    avoid: ['Many items: the lines become a tangle.', 'Only two metrics: a scatter plot reads better.'],
  },
};

export default parallelCoordinates;
