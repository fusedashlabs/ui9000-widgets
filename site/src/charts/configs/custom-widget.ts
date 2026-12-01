import type { DataContext } from '../../lib/chart-state.js';
import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

/** What the payload arranges: its panes (chartWidget, tableWidget…) and whether there is a KPI band. */
function arranging(data: unknown): { panes: string[]; kpi: boolean } {
  const a = (data as { arranging?: { widgets?: unknown; hasKpi?: unknown } } | null)?.arranging;
  return { panes: Array.isArray(a?.widgets) ? (a.widgets as string[]) : [], kpi: a?.hasKpi === true };
}

/** One pane: nothing to put side by side or stack (rendered: the same card). */
const onePane = ({ data }: DataContext) => arranging(data).panes.length < 2;
/** No chart pane: the chart's switches have nothing to change (rendered). */
const noChart = ({ data }: DataContext) => !arranging(data).panes.includes('chartWidget');
/** No chart, table or KPI band: scale has nothing to resize (rendered: text and image stay the same). */
const nothingScaled = ({ data }: DataContext) => {
  const { panes, kpi } = arranging(data);
  return !kpi && !panes.includes('chartWidget') && !panes.includes('tableWidget');
};

/** A payload with the panes the story's switches give (src/stories/custom-widget-compose.ts), side by side. */
const compose = (slots: { kpi?: boolean; chart?: boolean; table?: boolean; text?: boolean; image?: boolean }) => () =>
  import('../../../../src/stories/custom-widget-compose.js').then((m) =>
    m.composeCustomWidgetData({ kpi: false, chart: false, table: false, text: false, image: false, ...slots }, 'vertical'),
  );

const customWidget: ChartConfig = {
  id: 'custom-widget',
  title: 'Custom widget',
  category: 'composed',
  description: 'Puts a title, an optional band of KPIs and up to two panes (a chart, a table, text or an image) together in one card.',
  tag: 'ui9000-custom-widget',
  keywords: ['custom', 'layout', 'panes', 'dashboard tile', 'composite'],
  stageHeight: 520,
  load: async () => {
    await import('../../../../src/components/custom-widget/element/ui9000-custom-widget.js');
  },
  presets: [
    { id: 'chart-and-table', label: 'Chart and table', icon: 'widget-chart-table', data: compose({ chart: true, table: true }) },
    { id: 'kpis-chart-text', label: 'KPIs, chart and text', icon: 'widget-kpi-chart-text', data: compose({ kpi: true, chart: true, text: true }) },
    { id: 'text-and-image', label: 'Text and image', icon: 'widget-text-image', data: compose({ text: true, image: true }) },
    { id: 'chart-only', label: 'Chart only', icon: 'widget-chart', data: compose({ chart: true }) },
  ],
  // This element turns a toggle off only with the value "false" (show-grid="false"), like show-header.
  controls: [
    {
      property: 'direction',
      type: 'enum',
      options: ['', 'vertical', 'horizontal'],
      // The element's words: vertical lays the panes side by side, horizontal stacks them.
      optionLabels: { '': 'From data', vertical: 'Side by side', horizontal: 'Stacked' },
      default: '',
      description: 'The two panes side by side (vertical) or stacked (horizontal), over data.arranging.direction. Empty: the data says.',
      hiddenWhen: onePane,
    },
    {
      property: 'scale',
      type: 'enum',
      options: ['compact', 'default', 'comfortable'],
      default: 'default',
      description: 'Density of the chart, the table and the KPIs.',
      hiddenWhen: nothingScaled,
    },
    { property: 'showGrid', type: 'boolean', default: true, falseAttribute: true, description: 'Grid lines in the chart pane.', hiddenWhen: noChart },
    { property: 'showLegend', type: 'boolean', default: true, falseAttribute: true, description: 'The chart pane’s legend.', hiddenWhen: noChart },
    { property: 'showTooltip', type: 'boolean', default: true, falseAttribute: true, description: 'Tooltips in the chart pane.', hiddenWhen: noChart },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    name: 'Title in the header when chart-title is not set.',
    arranging: 'The panes, in order (widgets), whether there is a KPI band (hasKpi), and the direction.',
    kpis: 'The KPIs in the band.',
    text: 'The text pane’s content.',
    imageUrl: 'The image pane’s picture.',
    alt: 'The picture’s alternative text.',
    headers: 'The table pane’s columns, each naming the chart field it shows.',
    xAxe: 'The chart pane: field of a row with the category.',
    yAxe: 'The chart pane: field of a row with the value.',
    formatting: 'The chart pane: colours.',
    markers: 'The chart pane: point markers.',
    uniqueValues: 'The chart pane: order of the categories.',
    data: 'The rows, for the chart pane and the table.',
    orientation: 'The chart pane’s orientation.',
    stacked: 'The chart pane: stacked series.',
  },
  dataShape: {
    summary: 'A FuseDash widget payload with an arranging block: which panes, in which order, and the data each pane reads.',
    list: 'kpis',
    listTitle: 'Each KPI in kpis',
    item: {
      id: 'Unique id.',
      type: 'The KPI type.',
      name: 'Label over the number.',
      column: 'The field measured.',
      aggregations: 'How it is summed up.',
      data: 'The row with the value.',
      showPercentage: 'Shows the change as a percentage.',
    },
  },
  whenToUse: {
    useFor: ['A dashboard tile that pairs a chart with its numbers, a table or a note.', 'One answer that needs a picture and a few words.'],
    avoid: ['More than two panes: use separate widgets.', 'A single chart: place the chart itself.'],
  },
};

export default customWidget;
