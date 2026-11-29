import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const chordFlow: ChartConfig = {
  id: 'chord-flow',
  title: 'Chord flow',
  category: 'flow',
  description: 'Shows how quantities flow from sources to outcomes, as ribbons across one disc.',
  tag: 'ui9000-chord-flow-chart',
  keywords: ['chord', 'circular flow', 'ribbons'],
  load: async () => {
    await import('../../../../src/components/chord-flow-chart/element/ui9000-chord-flow-chart.js');
  },
  presets: [
    {
      id: 'outcomes',
      label: 'Outcomes',
      icon: 'chord',
      data: () => import('../../../../src/stories/fixtures/chord-flow.default.json').then((m) => m.default),
    },
    {
      id: 'triage',
      label: 'Many sources',
      icon: 'sankey',
      data: () => import('../../../../src/stories/fixtures/chord-flow.triage.json').then((m) => m.default),
    },
  ],
  controls: [
    { property: 'showLegend', type: 'boolean', default: true, description: 'Legend of the outcome colours.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The flow and its value in a tooltip when hovering a ribbon.' },
    { property: 'sourceLabel', type: 'string', default: '', description: 'Title over the left half.' },
    { property: 'targetLabel', type: 'string', default: '', description: 'Title over the right half.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The source field.',
    groupBy: 'The target field, one colour each.',
    yAxe: 'The value field; without it each row counts once.',
    axisDetails: 'Labels and units for the headers and the tooltip.',
    data: 'The rows: one flow each, with its value.',
  },
  whenToUse: {
    useFor: ['Where each source ends up, and how much goes to each outcome.', 'A few sources against a few outcomes, read at a glance.'],
    avoid: ['More than one step: a flow sankey shows stages.', 'Dozens of sources: the smallest fold into Other.'],
  },
};

export default chordFlow;
