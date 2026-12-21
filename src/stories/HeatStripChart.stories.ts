import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/heat-strip-chart/index.js';
import defaultFixture from './fixtures/heat-strip.default.json';
import fewFixture from './fixtures/heat-strip.few.json';

type HeatStripArgs = {
  data: unknown;
  chartTitle: string;
  showLegend: boolean;
  showTooltip: boolean;
  width: string;
  height: string;
};

type Row = { service: string; latency: number; requests: number };

const meta: Meta<HeatStripArgs> = {
  title: 'Distribution/Heat Strip',
  component: 'ui9000-heat-strip-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `heatStripChart` — a distribution per category: one row each, the value axis cut into equal steps, each cell shaded by how many fall there (palest = rare). The first and last value sit at the row ends and a thin mark shows the median. Hover a cell for its count, hover a row to bring it forward and read it above, click to hold it (click empty space to release). The rows sort by order, name, median or range: the buttons sit beside the key while it fits on one line next to them, and move under it before the key would wrap.',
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
    height: '520px',
  },
  render: (args) => html`
    <div style="width:${args.width};height:${args.height};background:#fff;">
      <ui9000-heat-strip-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
      ></ui9000-heat-strip-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<HeatStripArgs>;

const defaultRows = (defaultFixture as { data: Row[] }).data;

/** API response times for 24 services over an hour: one cell per 10 ms. */
export const Default: Story = {};

/** Five services: taller rows. */
export const Few: Story = { args: { data: fewFixture } };

/** Small: the rows scroll under the axis, the key wraps, and the sort buttons move under it. */
export const Small: Story = { args: { width: '380px', height: '320px' } };

/** Long category names are cut; hover one for the full name. */
export const LongLabels: Story = {
  args: {
    data: {
      ...defaultFixture,
      name: 'Long names',
      data: defaultRows
        .filter((r) => ['auth-service', 'api-gateway', 'billing-api', 'search', 'checkout'].includes(r.service))
        .map((r) => ({ ...r, service: `${r.service} — eu-west-1 production cluster` })),
    },
  },
};

/** No count field: every record counts once. */
export const RawRecords: Story = {
  args: {
    data: {
      name: 'One row per request (no count field)',
      xAxe: ['service', 'latency'],
      yAxe: [],
      axisDetails: { service: { label: 'By service' }, latency: { label: 'ms' } },
      data: defaultRows
        .filter((r) => ['auth-service', 'api-gateway', 'billing-api', 'search', 'recommendations', 'user-profile'].includes(r.service))
        .flatMap((r) => Array.from({ length: Math.min(20, r.requests / 100) }, () => ({ service: r.service, latency: r.latency }))),
    },
  },
};

/** A list of records needs no field names. */
export const Records: Story = {
  args: {
    data: {
      records: ['Swimming', 'Gymnastics', 'Rowing', 'Equestrian'].flatMap((category, s) =>
        Array.from({ length: 12 + s * 8 }, (_, k) => ({
          category,
          value: 15 + s * 3 + k,
          count: Math.max(1, Math.round(40 * Math.exp(-(((k - 4 - s) / (3 + s)) ** 2)))),
        })),
      ),
      labels: { category: 'Sport', value: 'Age', count: 'Athletes' },
    },
  },
};
