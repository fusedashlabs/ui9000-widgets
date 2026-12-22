import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const advancedSankey: ChartConfig = {
  id: 'advanced-sankey',
  title: 'Advanced sankey',
  category: 'flow',
  description: 'Columns of nodes, each with its own dimension and filter, joined by flows.',
  tag: 'ui9000-advanced-sankey-chart',
  keywords: ['columns', 'dimensions', 'funnel'],
  load: async () => {
    await import('../../../../src/components/advanced-sankey-chart/element/ui9000-advanced-sankey-chart.js');
  },
  presets: [
    {
      id: 'columns',
      label: 'Columns',
      icon: 'flow',
      data: () => import('../../../../src/stories/fixtures/advanced-sankey.figma.json').then((m) => m.default),
      values: {},
    },
  ],
  // `editable` turns off only with the value "false", like the show-* toggles.
  controls: [
    { property: 'editable', type: 'boolean', default: true, falseAttribute: true, description: 'Dimension pickers, add and remove column buttons.' },
    { property: 'showTooltip', type: 'boolean', default: true, falseAttribute: true, description: 'The flow and its value in a tooltip when hovering.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    columns: 'The columns, in order: dimension and header label.',
    dimensions: 'The dimensions each header picker offers.',
    nodes: 'The nodes, each in a column, optionally muted (drawn grey).',
    links: 'The flows between nodes: source, target and value.',
    valueLabel: 'Name of the value, for the tooltip.',
  },
  whenToUse: {
    useFor: ['How a quantity splits across several dimensions the viewer can swap.', 'Funnels where some outcomes (lost, other) should stand apart.'],
    avoid: ['Two levels only: a plain sankey is simpler.', 'Flows that loop back: columns need an order.'],
  },
};

export default advancedSankey;
