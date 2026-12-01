import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const chordNetwork: ChartConfig = {
  id: 'chord-network',
  title: 'Chord network',
  category: 'flow',
  description: 'Shows which of many sources connect to which of many targets, as thin lines across one circle.',
  tag: 'ui9000-chord-network-chart',
  keywords: ['chord', 'circular', 'many names'],
  load: async () => {
    await import('../../../../src/components/chord-network-chart/element/ui9000-chord-network-chart.js');
  },
  presets: [
    {
      id: 'regions',
      label: 'By region',
      icon: 'chord-network',
      data: () => import('../../../../src/stories/fixtures/chord-network.default.json').then((m) => m.default),
    },
    {
      id: 'plain',
      label: 'No categories',
      icon: 'chord',
      data: () => import('../../../../src/stories/fixtures/chord-network.nocategory.json').then((m) => m.default),
    },
  ],
  controls: [
    { property: 'showLegend', type: 'boolean', default: true, description: 'Legend of the categories.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The node or connection and its values in a tooltip when hovering.' },
    { property: 'sourceLabel', type: 'string', default: '', description: 'Name of the left half in the centre.' },
    { property: 'targetLabel', type: 'string', default: '', description: 'Name of the right half in the centre.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The source field, then an optional category field that colours the sources.',
    groupBy: 'The target field.',
    yAxe: 'The value field, then an optional measure for the source bars and one for the target bars.',
    axisDetails: 'Labels and units for the centre and the tooltip.',
    data: 'The rows: one connection each.',
  },
  whenToUse: {
    useFor: ['Tens to hundreds of sources and targets, where a ribbon chart would turn to noise.', 'Which names connect, with a measure for each name.'],
    avoid: ['A few names: the chord flow reads their amounts better.', 'More than one step: a flow sankey shows stages.'],
  },
};

export default chordNetwork;
