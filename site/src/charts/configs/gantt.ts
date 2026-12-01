import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const gantt: ChartConfig = {
  id: 'gantt',
  title: 'Gantt',
  category: 'schedule',
  description: 'Lays tasks along a timeline, in phases, with milestones, progress and what waits for what.',
  tag: 'ui9000-gantt-chart',
  keywords: ['timeline', 'plan', 'project', 'milestones'],
  load: async () => {
    await import('../../../../src/components/gantt-chart/element/ui9000-gantt-chart.js');
  },
  presets: [
    {
      id: 'phases',
      label: 'In phases',
      icon: 'gantt',
      data: () => import('../../../../src/stories/fixtures/gantt.default.json').then((m) => m.default),
      values: { today: '2026-11-30' },
    },
    {
      id: 'minimal',
      label: 'Tasks only',
      icon: 'waterfall',
      data: () => import('../../../../src/stories/fixtures/gantt.minimal.json').then((m) => m.default),
      values: { today: '2026-11-30' },
    },
  ],
  controls: [
    { property: 'showLegend', type: 'boolean', default: true, description: 'Legend of the phase colours.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The task and its dates in a tooltip when hovering a bar.' },
    { property: 'today', type: 'string', default: '', description: 'The day the Today marker stands on (2026-11-30). Empty is the clock.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The task, start, end, dependsOn and assignee fields, in that order; the last three are optional.',
    yAxe: 'The progress field, then the effort field in hours; both optional.',
    groupBy: 'The phase field: one colour and one collapsible row each.',
    axisDetails: 'Labels for the table columns and the tooltip.',
    data: 'The rows: one task each. A row with no end is a milestone.',
  },
  whenToUse: {
    useFor: ['A plan in phases, with what waits for what.', 'When each task starts and ends, and how far it has got.'],
    avoid: ['Values over time: a line or an area shows them.', 'Hundreds of tasks: the chart keeps the first 500.'],
  },
};

export default gantt;
