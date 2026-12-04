import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const dotStrip: ChartConfig = {
  id: 'dot-strip',
  title: 'Dot strip',
  category: 'change',
  description: 'Winners and losers: a square per category in each period, stacked up when it rose and down when it fell.',
  tag: 'ui9000-dot-strip-chart',
  keywords: ['winners and losers', 'gainers', 'decliners', 'breadth', 'advance decline'],
  stageHeight: 480,
  load: async () => {
    await import('../../../../src/components/dot-strip-chart/element/ui9000-dot-strip-chart.js');
  },
  presets: [
    {
      id: 'monthly',
      label: '100 months',
      icon: 'dot-strip',
      data: () => import('../../../../src/stories/fixtures/dot-strip.default.json').then((m) => m.default),
    },
    {
      id: 'few',
      label: 'Few categories',
      icon: 'dot-strip-few',
      data: () => import('../../../../src/stories/fixtures/dot-strip.few.json').then((m) => m.default),
    },
  ],
  controls: [
    { property: 'showLegend', type: 'boolean', default: true, description: 'The colour key, in the header under the title at the right.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The category and its change in a tooltip when hovering a square.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The period field (a date, or a label kept in data order), then the category field.',
    yAxe: 'The change field, in percent points: 0.16 is +0.16%, 0 is unchanged.',
    groupBy: 'The category field, when xAxe names only the period.',
    axisDetails: 'Labels for the tooltip and the screen reader.',
    data: 'The rows: one per category per period.',
  },
  whenToUse: {
    useFor: [
      'How many categories rose or fell each period, and by how much.',
      'Following one category through good and bad periods.',
    ],
    avoid: [
      'The level of each category: a line shows it.',
      'Hundreds of categories: a column only holds as many squares as the height allows.',
    ],
  },
};

export default dotStrip;
