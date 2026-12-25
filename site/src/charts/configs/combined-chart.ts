import type { DataContext } from '../../lib/chart-state.js';
import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig, ControlConfig } from '../types.js';

const fixtures = () => import('../../../../src/stories/fixtures/combined.js');

/** hiddenWhen for a layer's switch: the preset's data has no layer of that type. */
const without = (type: string) => ({ data }: DataContext) => {
  const layers = data && typeof data === 'object' ? (data as { layers?: Array<{ type?: string }> }).layers : undefined;
  return !layers?.some((layer) => layer.type === type);
};

const layer = (type: string, property: string, label: string, description: string): ControlConfig => ({
  property,
  type: 'boolean',
  default: true,
  falseAttribute: true,
  label,
  group: 'Layers',
  description,
  hiddenWhen: without(type),
});

const combinedChart: ChartConfig = {
  id: 'combined-chart',
  title: 'Combined chart',
  category: 'combined',
  description: 'Lays the plots you choose over one horizontal axis. Turn layers on and off to pick which ones overlap.',
  tag: 'ui9000-combined-chart',
  keywords: ['combo', 'mixed', 'overlay', 'layers', 'dual axis', 'line and bars', 'box plot and line', 'scatter and histogram', 'bubbles and lines'],
  load: async () => {
    await import('../../../../src/components/combined-chart/element/ui9000-combined-chart.js');
  },
  // Every preset's data has all the layers its axis can hold; the values turn off the ones that start hidden.
  presets: [
    {
      id: 'lines-and-bars',
      label: 'Lines and bars',
      icon: 'lines-bars',
      data: () => fixtures().then((m) => m.linesAndBars),
      values: { showAreas: false, showBoxes: false, showValues: true },
    },
    {
      id: 'area-and-bars',
      label: 'Area and grouped bars',
      icon: 'area-bars',
      data: () => fixtures().then((m) => m.areaAndBars),
      values: { showLines: false, showBoxes: false, showValues: true },
    },
    {
      id: 'boxes-and-line',
      label: 'Box plot and line',
      icon: 'boxes-line',
      data: () => fixtures().then((m) => m.boxesAndLine),
      values: { showBars: false, showAreas: false, showValues: true },
    },
    {
      id: 'scatter-and-lines',
      label: 'Scatter and lines',
      icon: 'dots-line',
      data: () => fixtures().then((m) => m.scatterAndLines),
      values: { showHistogram: false, showAreas: false, showBubbles: false },
    },
    {
      id: 'bubbles-and-lines',
      label: 'Bubbles and lines',
      icon: 'bubbles-line',
      data: () => fixtures().then((m) => m.bubblesAndLines),
      values: { showHistogram: false, showAreas: false, showScatter: false, showValues: true },
    },
    {
      id: 'scatter-and-histogram',
      label: 'Scatter and histogram',
      icon: 'dots-bins',
      data: () => fixtures().then((m) => m.scatterAndHistogram),
      values: { showLines: false, showAreas: false, showBubbles: false },
    },
    {
      id: 'scatter-and-area',
      label: 'Scatter and area',
      icon: 'dots-area',
      data: () => fixtures().then((m) => m.scatterAndArea),
      values: { showLines: false, showHistogram: false, showBubbles: false },
    },
  ],
  controls: [
    layer('line', 'showLines', 'Lines', 'The line layers.'),
    layer('area', 'showAreas', 'Areas', 'The area layers: a line filled down to zero, behind everything else.'),
    layer('bar', 'showBars', 'Bars', 'The bar layers, side by side in each category.'),
    layer('box', 'showBoxes', 'Box plots', 'The box layers: the middle half of the values, the median and the whiskers.'),
    layer('scatter', 'showScatter', 'Scatter', 'The scatter layers: one dot per row.'),
    layer('bubble', 'showBubbles', 'Bubbles', 'The bubble layers: one circle per row, its area following a second value.'),
    layer('histogram', 'showHistogram', 'Histogram', 'The histogram: how many rows fall in each bin, read on the right axis.'),
    {
      property: 'showValues',
      type: 'boolean',
      default: false,
      group: 'Display',
      description: 'The values of lines, areas and bars on the plot. Those with no room are left out.',
      // Only these three carry values; a dense curve without markers has none either.
      inertWhen: ({ values, data }) =>
        (values.showLines !== true || without('line')({ data, seriesCount: 0 })) &&
        (values.showAreas !== true || without('area')({ data, seriesCount: 0 })) &&
        (values.showBars !== true || without('bar')({ data, seriesCount: 0 })),
    },
    { property: 'showGrid', type: 'boolean', default: true, falseAttribute: true, group: 'Display', description: 'Grid lines behind the plot, for the left axis.' },
    { property: 'showLegend', type: 'boolean', default: true, falseAttribute: true, group: 'Display', description: 'Legend above the plot, one entry per series shown.' },
    {
      property: 'showTooltip',
      type: 'boolean',
      default: true,
      falseAttribute: true,
      group: 'Display',
      description: 'Values in a tooltip: one dot’s or bubble’s, or every layer’s at that position.',
    },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    xAxe: 'Field of a row with the horizontal position.',
    xType: 'The horizontal axis: category or number. Without it, the first layer that needs one kind decides.',
    layers: 'The plots, in legend order. Without it, the first yAxe field is an area and the others are bars.',
    formatting: 'Colour per group or value field: key, and the step in the palette (1-based).',
    markers: 'Marker shape per group or value field.',
    uniqueValues: 'Order of the categories and of the groups, per field.',
    axisDetails: 'Label and unit per field, for the legend and the tooltips.',
    data: 'The rows every layer reads, unless it has its own.',
  },
  dataShape: {
    summary: 'A FuseDash widget payload with a list of layers: each names the field it draws and how.',
    list: 'layers',
    listTitle: 'Each layer',
    item: {
      type: 'line, area, bar or box over categories; scatter, bubble, histogram, line or area over numbers.',
      field: 'Field of a row with the value. A histogram counts this field. A box works its quartiles out from it, or reads q1, median, q3 and the whisker ends when the rows have them.',
      x: 'Field with the horizontal position, when it is not xAxe.',
      size: 'Bubble: field with the size, which its area follows. Without it, the value itself.',
      groupBy: 'Field that splits the layer into one series per value.',
      axis: 'left or right value axis. A histogram is on the right by default.',
      label: 'Name in the legend and the tooltip.',
      color: 'Step in the palette (1-based) or a CSS colour.',
      aggregate: 'sum or mean, for rows that share a position. Bars add up, lines and areas average.',
      bins: 'Histogram: how many bins.',
      data: 'The layer’s own rows, when they are not the payload’s.',
    },
  },
  whenToUse: {
    useFor: [
      'A measure next to its context: bars with a trend line, dots over how often each value occurs.',
      'A summary with what it sums up: box plots with their average.',
    ],
    avoid: [
      'Plots that do not share a horizontal axis: put them side by side.',
      'Two value axes to suggest a link: their scales are unrelated, so where the lines cross means nothing.',
      'More than three layers at once: they hide each other.',
    ],
  },
};

export default combinedChart;
