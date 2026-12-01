import type { ChartConfig } from '../types.js';

const fixture = (name: string) => () =>
  import(`../../../../src/stories/fixtures/kpi-${name}.fusedash.json`).then((m: { default: unknown }) => m.default);

const kpis: ChartConfig = {
  id: 'kpis',
  title: 'KPIs',
  category: 'headline',
  description: 'Leads with a number: its change, its status, its highest and lowest group, or a chart under it with supporting KPIs.',
  tag: 'ui9000-kpi-widget',
  keywords: ['kpi', 'metric', 'number', 'stat', 'scorecard', 'single value'],
  stageHeight: 180,
  load: async () => {
    const [, metadata] = await Promise.all([
      import('../../../../src/components/kpi-widget/element/ui9000-kpi-widget.js'),
      import('../../../../src/components/kpi-widget/metadata.json'),
    ]);
    return { dataRoles: metadata.dataRoles };
  },
  // One preset per KPI type the FuseDash client sends (Storybook's KPIs stories).
  presets: [
    { id: 'single-value', label: 'Single value', icon: 'kpi-value', data: fixture('single') },
    {
      id: 'single-value-grid',
      label: 'Four KPIs',
      icon: 'kpi-grid',
      data: () => import('../../../../src/stories/fixtures/kpis.fusedash.json').then((m) => m.default),
      stageHeight: 280,
    },
    { id: 'trend', label: 'Trend', icon: 'kpi-trend', data: fixture('trend') },
    { id: 'overall', label: 'Overall', icon: 'kpi-status', data: fixture('overall') },
    { id: 'comparison', label: 'Comparison', icon: 'kpi-compare', data: fixture('comparison') },
    { id: 'high-low', label: 'High and low', icon: 'kpi-high-low', data: fixture('high-low-pair') },
    { id: 'high-low-overall', label: 'High, low and overall', icon: 'kpi-high-low-status', data: fixture('high-low') },
    { id: 'high-low-trend', label: 'High and low trend', icon: 'kpi-high-low-trend', data: fixture('high-low-trend') },
    { id: 'advanced-line', label: 'With a line chart', icon: 'kpi-advanced-line', data: fixture('advanced-line'), stageHeight: 520 },
    { id: 'advanced-bar', label: 'With a bar chart', icon: 'kpi-advanced-bar', data: fixture('advanced-bar'), stageHeight: 520 },
  ],
  controls: [
    {
      property: 'scale',
      type: 'enum',
      options: ['compact', 'default', 'comfortable'],
      default: 'default',
      description: 'Density of the chart under an advanced KPI.',
      hiddenWhen: ({ data }) => !JSON.stringify(data ?? '').includes('"visualisation"'),
    },
  ],
  dataFields: {
    chartType: 'KPI for one KPI, KPIs for several. Picks the element in ui9000-chart-renderer.',
    type: 'The KPI type: single_value, trend, overall, comparison, high/low, high/low_overall or high/low_trend.',
    name: 'Label over the number.',
    column: 'The field measured; with aggregations, names the value in the row (sum_revenue).',
    aggregations: 'How the field is summed up: sum, avg, count…',
    showPercentage: 'Shows the change as a percentage.',
    status: 'Status badge beside the label.',
    groupBy: 'Field the high and low groups come from (high/low types).',
    data: 'The row with the value, and the change, subtitle or groups.',
    count: 'How many KPIs (KPIs).',
    items: 'The KPIs, each a KPI payload (KPIs).',
  },
  dataShape: {
    summary: 'One KPI (chartType KPI) with its value in data, or several (chartType KPIs) in items.',
    list: ['items', 'data'],
    listTitle: 'Each KPI in items (the row in data, for one KPI)',
    item: {
      id: 'Unique id.',
      type: 'The KPI type.',
      variant: 'advanced: a chart under the number, with supporting KPIs.',
      name: 'Label over the number.',
      column: 'The field measured.',
      aggregations: 'How it is summed up.',
      showPercentage: 'Shows the change as a percentage.',
      showVisualisation: 'Draws the chart under an advanced KPI.',
      supportingKpis: 'Lists the other KPIs beside an advanced one.',
      status: 'Status badge.',
      data: 'The row with the value.',
      visualisation: 'The chart under an advanced KPI: a chart payload of its own.',
      value: 'The value, or an object holding it by its aggregated name.',
      percentage: 'The change, in percent.',
      subtitle: 'Line under the number.',
      high: 'The highest group and its value (high/low types).',
      low: 'The lowest group and its value (high/low types).',
    },
  },
  whenToUse: {
    useFor: ['The few numbers a reader should see first, with their change.', 'A headline over a chart that explains it (advanced).'],
    avoid: ['Many numbers to compare: a bar chart or a table reads better.', 'A value without context: give it a change or a status.'],
  },
};

export default kpis;
