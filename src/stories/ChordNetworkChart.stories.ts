import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/chord-network-chart/index.js';
import defaultFixture from './fixtures/chord-network.default.json';
import noCategoryFixture from './fixtures/chord-network.nocategory.json';

type ChordNetworkArgs = {
  data: unknown;
  chartTitle: string;
  showLegend: boolean;
  showTooltip: boolean;
  sourceLabel: string;
  targetLabel: string;
};

const meta: Meta<ChordNetworkArgs> = {
  title: 'Flow/Chord network',
  component: 'ui9000-chord-network-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `chordNetworkChart` — version 2 of the chord flow: equal slots, thin lines and radial bars, for tens to hundreds of names. Hover a node to isolate its lines; click holds it, click again releases it.',
      },
    },
  },
  argTypes: { data: { control: false, table: { disable: true } } },
  args: {
    data: defaultFixture,
    chartTitle: '',
    showLegend: true,
    showTooltip: true,
    sourceLabel: '',
    targetLabel: '',
  },
  render: (args) => html`
    <div style="width:100%;height:560px;background:#fff;">
      <ui9000-chord-network-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
        source-label=${args.sourceLabel}
        target-label=${args.targetLabel}
      ></ui9000-chord-network-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<ChordNetworkArgs>;

export const Default: Story = {};

/** No category field: one colour, no legend. */
export const NoCategories: Story = { args: { data: noCategoryFixture } };

/** A few names are all labelled. */
export const FewNames: Story = {
  args: {
    data: [
      { source: 'Rule evaluation', target: 'Closed with signed evidence', value: 4 },
      { source: 'Identity', target: 'Closed with signed evidence', value: 2 },
      { source: 'Anomaly', target: 'Closed with signed evidence', value: 1 },
      { source: 'Anomaly', target: 'Waiting on a person', value: 2 },
      { source: 'File analysis', target: 'Waiting on a person', value: 1 },
    ],
  },
};
