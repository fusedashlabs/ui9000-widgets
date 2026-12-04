import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/dot-strip-chart/index.js';
import defaultFixture from './fixtures/dot-strip.default.json';
import fewFixture from './fixtures/dot-strip.few.json';

type DotStripArgs = {
  data: unknown;
  chartTitle: string;
  showLegend: boolean;
  showTooltip: boolean;
  width: string;
};

const meta: Meta<DotStripArgs> = {
  title: 'Change/Dot Strip',
  component: 'ui9000-dot-strip-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `dotStripChart` — winners and losers: one column per period, one square per category, stacked up when it rose and down when it fell, shaded by how much. A line follows rising minus falling; stretches where more fell than rose are shaded. Hover a square to mark its category in every column, hover a column to read it above, click a square to pin its category (click again, ×, or empty space to release).',
      },
    },
  },
  argTypes: { data: { control: false, table: { disable: true } } },
  args: {
    data: defaultFixture,
    chartTitle: '',
    showLegend: true,
    showTooltip: true,
    width: '100%',
  },
  render: (args) => html`
    <div style="width:${args.width};height:480px;background:#fff;">
      <ui9000-dot-strip-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
      ></ui9000-dot-strip-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<DotStripArgs>;

/** Twenty products over 100 months: steady, a slump, then a slow recovery. */
export const Default: Story = {};

/** Six products over two years: big squares, no smoothing on the balance line. */
export const Few: Story = { args: { data: fewFixture } };

/** Narrow: the oldest months give way so a column stays 4px wide. */
export const Narrow: Story = { args: { width: '380px' } };

/** A list of changes needs no field names; plain labels keep the order they come in. */
export const Quarters: Story = {
  args: {
    data: {
      changes: ['Q1', 'Q2', 'Q3', 'Q4'].flatMap((period, q) =>
        ['North', 'South', 'East', 'West', 'Central'].map((category, i) => ({
          period,
          category,
          change: Math.round(Math.sin(q * 1.7 + i) * 400) / 100,
        })),
      ),
      labels: { category: 'Region', change: 'Revenue change' },
    },
  },
};
