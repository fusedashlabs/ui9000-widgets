import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const fixture = (name: 'arcDiagramDefault' | 'arcDiagramFew' | 'arcDiagramMany') => () =>
  import('../../../../src/stories/fixtures/arc-diagram.js').then((m) => m[name]);

const arcDiagram: ChartConfig = {
  id: 'arc-diagram',
  title: 'Arc diagram',
  category: 'graph',
  description: 'Shows links between nodes kept in order on a line, each as a half circle: near links small, far ones big.',
  tag: 'ui9000-arc-diagram-chart',
  keywords: ['arcs', 'dependencies', 'linear network', 'order'],
  stageHeight: 520,
  load: async () => {
    await import('../../../../src/components/arc-diagram-chart/element/ui9000-arc-diagram-chart.js');
  },
  presets: [
    { id: 'modules', label: 'Module dependencies', icon: 'arc', data: fixture('arcDiagramDefault') },
    { id: 'few', label: 'Two layers', icon: 'arc-few', data: fixture('arcDiagramFew') },
    { id: 'many', label: 'Monorepo', icon: 'arc-dense', data: fixture('arcDiagramMany') },
  ],
  controls: [
    {
      property: 'view',
      type: 'enum',
      options: ['horizontal', 'vertical'],
      default: 'horizontal',
      description: 'Arcs above a horizontal line, or right of a vertical one with the names beside it. The switch in the card sets it too.',
    },
    { property: 'showLegend', type: 'boolean', default: true, description: 'Legend of the groups.' },
    { property: 'showTooltip', type: 'boolean', default: true, description: 'The arc or node and its values in a tooltip when hovering.' },
    {
      property: 'showControls',
      type: 'boolean',
      default: true,
      description: 'The line under the header: what is in focus, the span filter and the view switch.',
    },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'The source field and the target field, then an optional group field for the source (colour and order) and one for the target.',
    yAxe: 'An optional weight field: the arc’s width. Without it every row counts once.',
    axisDetails: 'Labels for the headline, the readout and the tooltip.',
    palette: 'customColors: one colour per group, in order.',
    data: 'The rows: one link each, in the order the line should follow.',
  },
  whenToUse: {
    useFor: [
      'Links between things that have an order, such as layers of code or steps of a process: near links against far ones.',
      'Links that go against the order, which stand out in the warning colour.',
    ],
    avoid: ['Nodes with no natural order: a network lays them out by their links.', 'Flows with amounts between stages: a sankey reads them better.'],
  },
};

export default arcDiagram;
