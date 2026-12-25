/**
 * Site map: the sidebar and the Introduction cards read from here.
 * Three sections list the elements: Charts (drawn data), Cards (a few headline values in a card: KPIs, gauges, the
 * asset and incident cards) and Industry (visuals that make sense in one field only, a category per field). Categories and types follow the Storybook sidebar order and naming
 * (.storybook/preview.ts storySort), except that Storybook's Headline and Widgets groups make up Cards.
 */
import { asStoryModule, type StoryModule } from './lib/stories.js';

export interface ChartTypeEntry {
  id: string;
  label: string;
  /** Other words people use for this chart, for search: "column" finds Bar. */
  keywords: string[];
}

export interface CategoryPreview {
  /** Chart type shown on the Introduction card. */
  typeId: string;
  /** The Storybook story whose element and fixture data the card renders. */
  load: () => Promise<StoryModule>;
  story: string;
}

/** The sidebar section a category is listed in, and the first segment of its pages' routes (`#/cards/kpis`). */
export type SectionId = 'charts' | 'cards' | 'industry';

export interface SectionEntry {
  id: SectionId;
  label: string;
  /** Under the section's heading on the Introduction page. */
  lead: string;
  categories: CategoryEntry[];
}

export interface CategoryEntry {
  id: string;
  section: SectionId;
  label: string;
  description: string;
  types: ChartTypeEntry[];
  preview: CategoryPreview;
}

export interface FoundationEntry {
  id: string;
  label: string;
}

const type = (label: string, keywords: string[] = []): ChartTypeEntry => ({
  id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  label,
  keywords,
});

// Color and Typography come later: they describe tokens this repo's charts don't have yet. The charts do move
// now, but Motion has no page yet; docs/motion-spec.md describes it.

export const FOUNDATIONS: FoundationEntry[] = ['Spacing'].map((label) => ({
  id: label.toLowerCase(),
  label,
}));

const CHART_CATEGORIES: Omit<CategoryEntry, 'section'>[] = [
  {
    id: 'comparison',
    label: 'Comparison',
    description: 'Compare values across categories with bars, lines, areas and radial forms.',
    types: [
      type('Bar', ['column', 'horizontal bar', 'grouped', 'stacked', 'ranking']),
      type('Lollipop', ['dot plot', 'stem']),
      type('Line', ['trend', 'time series']),
      type('Area', ['filled line', 'volume']),
      type('Area and bars', ['combo', 'mixed']),
      type('Radial bar', ['circular bar', 'ring']),
      type('Polar area', ['rose', 'nightingale', 'coxcomb']),
    ],
    preview: { typeId: 'bar', load: () => asStoryModule(import('../../src/stories/BarChart.stories.js')), story: 'Default' },
  },
  {
    id: 'part-of-a-whole',
    label: 'Part of a whole',
    description: 'Show how the parts add up to a total.',
    types: [
      type('Pie', ['share', 'percentage', 'proportion']),
      type('Donut', ['doughnut', 'ring']),
      type('Treemap', ['hierarchy', 'nested']),
      type('Band utilization', ['capacity', 'usage']),
    ],
    preview: { typeId: 'pie', load: () => asStoryModule(import('../../src/stories/PieChart.stories.js')), story: 'Default' },
  },
  {
    id: 'ordered-series',
    label: 'Ordered series',
    description: 'Follow a value along an ordered axis, from KS and ROC curves to sparklines.',
    types: [
      type('Step line', ['ks plot', 'roc curve', 'cdf', 'staircase']),
      type('Spark line', ['sparkline', 'mini chart']),
      type('Spark area', ['sparkline', 'mini area']),
      type('Scatter sparkline', ['sparkline', 'dots']),
    ],
    preview: { typeId: 'step-line', load: () => asStoryModule(import('../../src/stories/StepLineChart.stories.js')), story: 'KsPlot' },
  },
  {
    id: 'distribution',
    label: 'Distribution',
    description: 'Represent how numerical data spreads: frequency in bins, quartiles and density.',
    types: [
      type('Histogram', ['bins', 'frequency']),
      type('Box plot', ['box and whisker', 'quartiles']),
      type('Violin', ['density', 'kde']),
      type('Heat strip', ['range heatmap', 'distribution by category', 'latency']),
    ],
    preview: { typeId: 'histogram', load: () => asStoryModule(import('../../src/stories/HistogramChart.stories.js')), story: 'Single' },
  },
  {
    id: 'two-measures',
    label: 'Two measures',
    description: 'Show the relationship between two numerical variables; bubble size adds a third.',
    types: [type('Scatter', ['correlation', 'xy', 'dots']), type('Bubble', ['size', 'third measure'])],
    preview: { typeId: 'scatter', load: () => asStoryModule(import('../../src/stories/ScatterPlot.stories.js')), story: 'Default' },
  },
  {
    id: 'two-way-magnitude',
    label: 'Two-way magnitude',
    description: 'Read a value where two categories cross, by colour or size.',
    types: [type('Matrix', ['heatmap', 'heat map', 'grid']), type('Punchcard', ['dot matrix', 'calendar'])],
    // Matrix's default fixture is a 94 × 50 grid, unreadable at card size; the punchcard reads at a glance.
    preview: {
      typeId: 'punchcard',
      load: () => asStoryModule(import('../../src/stories/PunchcardChart.stories.js')),
      story: 'Grouped',
    },
  },
  {
    id: 'many-metrics',
    label: 'Many metrics',
    description: 'Compare items across three or more quantitative variables at once.',
    types: [type('Radar', ['spider', 'web', 'star']), type('Parallel coordinates', ['multivariate', 'parallel axes'])],
    preview: { typeId: 'radar', load: () => asStoryModule(import('../../src/stories/RadarChart.stories.js')), story: 'Single' },
  },
  {
    id: 'flow',
    label: 'Flow',
    description: 'Visualize flow and quantities between categories or stages.',
    types: [
      type('Flow sankey', ['stages', 'funnel']),
      type('Advanced sankey', ['columns', 'dimensions', 'funnel']),
      type('Sankey', ['alluvial', 'flow diagram']),
      type('Chord flow', ['chord', 'circular flow', 'ribbons']),
      type('Chord network', ['chord', 'circular', 'many names']),
    ],
    // The multi-stage Flow sankey needs more room than a card; the plain Sankey reads at card size.
    preview: { typeId: 'sankey', load: () => asStoryModule(import('../../src/stories/SankeyChart.stories.js')), story: 'Default' },
  },
  {
    id: 'contribution',
    label: 'Contribution',
    description: 'Show how an initial value is affected by a series of positive or negative changes.',
    types: [type('Waterfall', ['bridge', 'cascade', 'variance'])],
    preview: { typeId: 'waterfall', load: () => asStoryModule(import('../../src/stories/WaterfallChart.stories.js')), story: 'Horizontal' },
  },
  {
    id: 'change',
    label: 'Change',
    description: 'Count what rose and what fell in each period, and by how much.',
    types: [type('Dot strip', ['winners and losers', 'gainers', 'decliners', 'breadth', 'advance decline'])],
    preview: { typeId: 'dot-strip', load: () => asStoryModule(import('../../src/stories/DotStripChart.stories.js')), story: 'Few' },
  },
  {
    id: 'schedule',
    label: 'Schedule',
    description: 'Plan work over time: tasks in phases, how long each takes and what waits for what.',
    types: [type('Gantt', ['timeline', 'plan', 'project', 'milestones'])],
    preview: { typeId: 'gantt', load: () => asStoryModule(import('../../src/stories/GanttChart.stories.js')), story: 'Default' },
  },
  {
    id: 'spatial',
    label: 'Spatial',
    description: 'Place values on a world map, as filled countries, bubbles, spikes or markers.',
    types: [type('Map', ['geo', 'choropleth', 'countries', 'world'])],
    preview: { typeId: 'map', load: () => asStoryModule(import('../../src/stories/MapChart.stories.js')), story: 'Bubbles' },
  },
  {
    id: 'anatomy',
    label: 'Anatomy',
    description: 'Place findings on the body: the status, restorations and gum measurements of every tooth.',
    types: [type('Dental chart', ['teeth', 'tooth map', 'odontogram', 'periodontal', 'dentistry'])],
    preview: { typeId: 'dental-chart', load: () => asStoryModule(import('../../src/stories/DentalChart.stories.js')), story: 'Default' },
  },
  {
    id: 'graph',
    label: 'Graph',
    description: 'Show how things connect: networks, and the goals, agents and resources of agent operations.',
    types: [
      type('Arc diagram', ['arcs', 'dependencies', 'linear network', 'order']),
      type('Bipartite', ['two-sided', 'goals', 'resources', 'ribbons']),
      type('Goal burst', ['radial', 'calls', 'latency', 'agents']),
      type('Goals & insights', ['evidence', 'claims', 'column']),
      type('Goals dependencies', ['tree', 'dependency graph', 'resources']),
      type('Goals perimeter', ['agents', 'clouds', 'orbit']),
      type('Network', ['node link', 'force', 'relationships']),
      type('Reasoning orchestration', ['reasoning', 'paths', 'models', 'tree search']),
      // Storybook lists it under Widgets; it is the goal rings of the same Agent operations design as Goal burst.
      type('Asset health overview', ['asset health', 'goal rings', 'arena', 'agents']),
    ],
    preview: { typeId: 'network', load: () => asStoryModule(import('../../src/stories/NetworkGraph.stories.js')), story: 'ChatGraph' },
  },
  {
    id: 'model-dependence',
    label: 'Model dependence',
    description: 'Show how a model’s prediction changes with one feature.',
    types: [type('Partial dependence', ['pdp', 'ice', 'feature effect'])],
    preview: {
      typeId: 'partial-dependence',
      load: () => asStoryModule(import('../../src/stories/PartialDependenceChart.stories.js')),
      story: 'Default',
    },
  },
  {
    id: 'model-error',
    label: 'Model error',
    description: 'Show how a model’s error splits into bias and variance as it grows more complex.',
    types: [type('Bias and variance', ['tradeoff', 'complexity', 'overfitting', 'underfitting'])],
    preview: {
      typeId: 'bias-and-variance',
      load: () => asStoryModule(import('../../src/stories/BiasVarianceTradeoffChart.stories.js')),
      story: 'Default',
    },
  },
  {
    id: 'model-impurity',
    label: 'Model impurity',
    description: 'Compare the impurity measures a decision tree splits on.',
    types: [type('Gini and entropy', ['impurity', 'decision tree', 'misclassification'])],
    preview: {
      typeId: 'gini-and-entropy',
      load: () => asStoryModule(import('../../src/stories/GiniImpurityEntropyChart.stories.js')),
      story: 'Default',
    },
  },
];

const CARD_CATEGORIES: Omit<CategoryEntry, 'section'>[] = [
  {
    id: 'headline',
    label: 'Headline',
    description: 'Lead with the numbers that matter: KPIs with their change, a status gauge, a loss on its scale.',
    types: [
      type('KPIs', ['kpi', 'metric', 'number', 'stat', 'scorecard', 'single value']),
      type('Status gauge', ['gauge', 'dial', 'health', 'meter']),
      type('Loss indicator', ['threshold', 'scale', 'loss', 'meter']),
    ],
    preview: { typeId: 'kpis', load: () => asStoryModule(import('../../src/stories/KpiWidget.stories.js')), story: 'Trend' },
  },
  {
    id: 'assets-and-incidents',
    label: 'Assets and incidents',
    description: 'Sum up one piece of equipment, a power path or the incidents on a site in a single card.',
    types: [
      type('Component asset', ['asset', 'equipment', 'component', 'device']),
      type('Power path', ['power', 'equipment', 'health score', 'fault']),
      type('Incidents review', ['incidents', 'tickets', 'lifecycle', 'states']),
    ],
    preview: {
      typeId: 'component-asset',
      load: () => asStoryModule(import('../../src/stories/ComponentAssetCard.stories.js')),
      story: 'ImageDeltaTrend',
    },
  },
  {
    id: 'composed',
    label: 'Composed',
    description: 'Put a title, a band of KPIs and up to two panes (chart, table, text or image) together in one card.',
    types: [type('Custom widget', ['custom', 'layout', 'panes', 'dashboard tile', 'composite'])],
    // The Storybook story drives the panes from Storybook's own args, which the site cannot load.
    preview: { typeId: 'custom-widget', load: () => asStoryModule(import('./cards/custom-widget-preview.js')), story: 'Default' },
  },
];

const INDUSTRY_CATEGORIES: Omit<CategoryEntry, 'section'>[] = [
  {
    id: 'aviation',
    label: 'Aviation',
    description: 'Lay out a plane’s cabin from its rows and show which seats are taken.',
    types: [type('Aircraft seat map', ['airplane', 'plane', 'cabin', 'flight', 'seating'])],
    preview: { typeId: 'aircraft-seat-map', load: () => asStoryModule(import('./cards/aircraft-seat-map-preview.js')), story: 'Default' },
  },
];

const inSection = (section: SectionId, categories: Omit<CategoryEntry, 'section'>[]): CategoryEntry[] =>
  categories.map((category) => ({ ...category, section }));

export const SECTIONS: SectionEntry[] = [
  {
    id: 'charts',
    label: 'Charts',
    lead: 'Charts are grouped by what they show, in the same order as the Storybook. Open a card to set up its chart.',
    categories: inSection('charts', CHART_CATEGORIES),
  },
  {
    id: 'cards',
    label: 'Cards',
    lead: 'Cards lead with a few values, each in a card of its own: KPIs, gauges, and cards about one asset or site.',
    categories: inSection('cards', CARD_CATEGORIES),
  },
  {
    id: 'industry',
    label: 'Industry',
    lead: 'Industry visuals are each built for one field, such as a plane’s cabin for aviation.',
    categories: inSection('industry', INDUSTRY_CATEGORIES),
  },
];

/** Every category, Charts first. */
export const CATEGORIES: CategoryEntry[] = SECTIONS.flatMap((section) => section.categories);

export function findChartType(typeId: string): { category: CategoryEntry; type: ChartTypeEntry } | null {
  for (const category of CATEGORIES) {
    const found = category.types.find((t) => t.id === typeId);
    if (found) return { category, type: found };
  }
  return null;
}

/** A page's route: `/charts/bar`, `/cards/kpis`. */
export function pagePath(typeId: string): string {
  const section = findChartType(typeId)?.category.section ?? 'charts';
  return `/${section}/${typeId}`;
}

export function isSectionId(value: string | undefined): value is SectionId {
  return SECTIONS.some((section) => section.id === value);
}
