import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/arc-diagram-chart/index.js';
import { arcDiagramDefault, arcDiagramFew, arcDiagramMany } from './fixtures/arc-diagram.js';

type ArcDiagramArgs = {
  data: unknown;
  chartTitle: string;
  view: 'horizontal' | 'vertical';
  showLegend: boolean;
  showTooltip: boolean;
  showControls: boolean;
};

const meta: Meta<ArcDiagramArgs> = {
  title: 'Graph/Arc diagram',
  component: 'ui9000-arc-diagram-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `arcDiagramChart` — nodes on a line, grouped and in order; every link is a half circle between its two nodes, so neighbours get small arcs and far-apart nodes big ones. The arcs build into a density map on one canvas; links that point back up the order stand out in the warning colour. Hover an arc, a bar or a group to light its links; click holds it, click on empty space releases it. Switch Horizontal / Vertical and filter by span at the top right.',
      },
    },
  },
  argTypes: {
    data: { control: false, table: { disable: true } },
    view: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
  },
  args: {
    data: arcDiagramDefault,
    chartTitle: '',
    view: 'horizontal',
    showLegend: true,
    showTooltip: true,
    showControls: true,
  },
  render: (args) => html`
    <div style="width:100%;height:560px;background:#fff;">
      <ui9000-arc-diagram-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        view=${args.view}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
        .showControls=${args.showControls}
      ></ui9000-arc-diagram-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<ArcDiagramArgs>;

/** 55 modules in six layers, about a thousand distinct imports. */
export const Default: Story = {};

/** The same modules on an upright line, names beside the bars. */
export const Vertical: Story = { args: { view: 'vertical' } };

/** Two layers of five modules: every arc reads on its own. */
export const Few: Story = { args: { data: arcDiagramFew } };

/** 110 modules and about 2,500 distinct imports: the canvas keeps it smooth. */
export const Many: Story = { args: { data: arcDiagramMany } };

/** A plain list of links, without groups or weights: one colour, every row counts once. */
export const PlainLinks: Story = {
  args: {
    data: [
      { source: 'Intake', target: 'Triage' },
      { source: 'Triage', target: 'Review' },
      { source: 'Triage', target: 'Escalate' },
      { source: 'Review', target: 'Close' },
      { source: 'Escalate', target: 'Close' },
      { source: 'Intake', target: 'Close' },
      { source: 'Review', target: 'Triage' },
    ],
  },
};
