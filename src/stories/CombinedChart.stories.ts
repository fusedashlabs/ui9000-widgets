import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/combined-chart/index.js';
import {
  areaAndBars,
  boxesAndLine,
  bubblesAndLines,
  linesAndBars,
  scatterAndArea,
  scatterAndHistogram,
  scatterAndLines,
} from './fixtures/combined.js';

type CombinedChartArgs = {
  data: unknown;
  showLines: boolean;
  showAreas: boolean;
  showBars: boolean;
  showBoxes: boolean;
  showScatter: boolean;
  showBubbles: boolean;
  showHistogram: boolean;
  showValues: boolean;
  showGrid: boolean;
  showLegend: boolean;
  showTooltip: boolean;
};

const meta: Meta<CombinedChartArgs> = {
  title: 'Combined/Combined chart',
  component: 'ui9000-combined-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Several plots over one horizontal axis. The data lists the layers; the `show-…` switches pick which ones overlap. ' +
          'Bars and boxes stand on categories, scatter, bubbles and histogram on numbers, lines and areas on either.',
      },
    },
  },
  argTypes: { data: { control: false, table: { disable: true } } },
  args: {
    data: linesAndBars,
    showLines: true,
    showAreas: true,
    showBars: true,
    showBoxes: true,
    showScatter: true,
    showBubbles: true,
    showHistogram: true,
    showValues: false,
    showGrid: true,
    showLegend: true,
    showTooltip: true,
  },
  render: (args) => html`
    <div style="width:100%;height:420px;background:#fff;">
      <ui9000-combined-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        show-lines=${String(args.showLines)}
        show-areas=${String(args.showAreas)}
        show-bars=${String(args.showBars)}
        show-boxes=${String(args.showBoxes)}
        show-scatter=${String(args.showScatter)}
        show-bubbles=${String(args.showBubbles)}
        show-histogram=${String(args.showHistogram)}
        show-values=${String(args.showValues)}
        show-grid=${String(args.showGrid)}
        show-legend=${String(args.showLegend)}
        show-tooltip=${String(args.showTooltip)}
      ></ui9000-combined-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<CombinedChartArgs>;

export const LinesAndBars: Story = {
  name: 'Lines and bars',
  args: { data: linesAndBars, showAreas: false, showBoxes: false, showValues: true },
};

export const AreaAndGroupedBars: Story = {
  name: 'Area and grouped bars',
  args: { data: areaAndBars, showLines: false, showBoxes: false, showValues: true },
};

export const BoxPlotAndLine: Story = {
  name: 'Box plot and line',
  args: { data: boxesAndLine, showBars: false, showAreas: false, showValues: true },
};

export const ScatterAndLines: Story = {
  name: 'Scatter and lines',
  args: { data: scatterAndLines, showHistogram: false, showAreas: false, showBubbles: false },
};

export const BubblesAndLines: Story = {
  name: 'Bubbles and lines',
  args: { data: bubblesAndLines, showHistogram: false, showAreas: false, showScatter: false, showValues: true },
};

export const ScatterAndHistogram: Story = {
  name: 'Scatter and histogram',
  args: { data: scatterAndHistogram, showLines: false, showAreas: false, showBubbles: false },
};

export const ScatterAndArea: Story = {
  name: 'Scatter and area',
  args: { data: scatterAndArea, showLines: false, showHistogram: false, showBubbles: false },
};

export const EveryLayer: Story = {
  name: 'Every layer',
  args: { data: linesAndBars },
};
