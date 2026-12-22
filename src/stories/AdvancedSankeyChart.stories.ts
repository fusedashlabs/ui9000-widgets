import { html } from 'lit';
import type { Meta, StoryContext, StoryObj } from '@storybook/web-components';

import '../components/advanced-sankey-chart/index.js';
import figmaFixture from './fixtures/advanced-sankey.figma.json';

type AdvancedSankeyArgs = {
  data: unknown;
  chartTitle: string;
  showTooltip: boolean;
  editable: boolean;
  selectedNode: string;
  width: string;
  height: string;
};

const appearanceOf = (context: StoryContext): 'light' | 'dark' => (context.globals.theme === 'dark' ? 'dark' : 'light');

const meta: Meta<AdvancedSankeyArgs> = {
  title: 'Flow/Advanced sankey',
  component: 'ui9000-advanced-sankey-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Column Sankey. Each column is headed by a dimension picker and an All filter; ribbons join the nodes, ' +
          'muted nodes draw grey. With `editable` the header emits `column-change`, `column-filter`, `column-add` and ' +
          '`column-remove` for the host to act on. Figma 15606:52881.',
      },
    },
  },
  argTypes: {
    showTooltip: { control: 'boolean' },
    editable: { control: 'boolean' },
    selectedNode: { control: 'text' },
  },
  args: {
    data: figmaFixture,
    chartTitle: '',
    showTooltip: true,
    editable: true,
    selectedNode: '',
    width: '1100px',
    height: '640px',
  },
  render: (args, context) => html`
    <div style=${`width:${args.width};height:${args.height};padding:12px;box-sizing:border-box;background:${appearanceOf(context) === 'dark' ? '#000' : '#fff'}`}>
      <ui9000-advanced-sankey-chart
        style="display:block;width:100%;height:100%;"
        theme=${appearanceOf(context)}
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        .showTooltip=${args.showTooltip}
        .editable=${args.editable}
        selected-node=${args.selectedNode}
      ></ui9000-advanced-sankey-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<AdvancedSankeyArgs>;

export const Default: Story = {};

export const ReadOnly: Story = { args: { editable: false } };

export const FromRows: Story = {
  args: {
    data: {
      arrangeBy: ['channel', 'plan', 'outcome'],
      display: ['accounts'],
      mutedValues: ['Lost'],
      axisDetails: { channel: { label: 'Channel' }, plan: { label: 'Plan' }, outcome: { label: 'Outcome' }, accounts: { label: 'Accounts' } },
      data: [
        { channel: 'Web', plan: 'Pro', outcome: 'Renewed', accounts: 120 },
        { channel: 'Web', plan: 'Pro', outcome: 'Lost', accounts: 30 },
        { channel: 'Web', plan: 'Team', outcome: 'Renewed', accounts: 60 },
        { channel: 'Partner', plan: 'Team', outcome: 'Renewed', accounts: 45 },
        { channel: 'Partner', plan: 'Team', outcome: 'Lost', accounts: 25 },
        { channel: 'Partner', plan: 'Pro', outcome: 'Renewed', accounts: 40 },
      ],
    },
    height: '420px',
  },
};
