import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/chord-flow-chart/index.js';
import defaultFixture from './fixtures/chord-flow.default.json';
import triageFixture from './fixtures/chord-flow.triage.json';

type ChordFlowArgs = {
  data: unknown;
  chartTitle: string;
  showLegend: boolean;
  showTooltip: boolean;
  sourceLabel: string;
  targetLabel: string;
};

const meta: Meta<ChordFlowArgs> = {
  title: 'Flow/Chord flow',
  component: 'ui9000-chord-flow-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `chordFlowChart` — sources fill the left half of a disc, targets the right, and a ribbon as wide as the flow joins each pair. Hover a ribbon or a name to follow it; click to hold the highlight, click again (or empty space) to release it.',
      },
    },
  },
  argTypes: {
    data: { control: false, table: { disable: true } },
  },
  args: {
    data: defaultFixture,
    chartTitle: '',
    showLegend: true,
    showTooltip: true,
    sourceLabel: '',
    targetLabel: '',
  },
  render: (args) => html`
    <div style="width:100%;height:460px;background:#fff;">
      <ui9000-chord-flow-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
        source-label=${args.sourceLabel}
        target-label=${args.targetLabel}
      ></ui9000-chord-flow-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<ChordFlowArgs>;

export const Default: Story = {};

/** Ten sources into four outcomes — the smallest outcomes stay readable. */
export const Triage: Story = {
  args: { data: triageFixture },
};

/** A plain list of links needs no field names. */
export const LinksOnly: Story = {
  args: {
    data: [
      { source: 'Paris', target: 'Berlin', value: 12 },
      { source: 'Paris', target: 'Rome', value: 5 },
      { source: 'Madrid', target: 'Berlin', value: 7 },
      { source: 'Madrid', target: 'Rome', value: 9 },
    ],
  },
};
