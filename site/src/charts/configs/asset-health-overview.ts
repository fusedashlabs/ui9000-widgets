import { GOAL_HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';
import { AGENT_GRAPH_SWITCHES, FLAT } from '../agent-graphs.js';

/**
 * The story module, through import.meta.glob rather than import(): tsc does not follow a glob, and this story's render
 * function does not pass the site's typecheck (tsconfig.json leaves the stories out). Only this one file is matched.
 */
const STORY = import.meta.glob('../../../../src/stories/AssetHealthOverview.stories.ts');
const story = (name: string) => async () => {
  const mod = (await Object.values(STORY)[0]()) as Record<string, { args?: { data?: unknown } }>;
  return mod[name].args?.data;
};

const assetHealthOverview: ChartConfig = {
  id: 'asset-health-overview',
  title: 'Asset health overview',
  category: 'graph',
  description:
    'Opens one goal as an arena: its agents seated by the asset category they work with, the held ones at its gate, and the category’s assets and last 24 hours behind.',
  tag: 'ui9000-asset-health-overview',
  keywords: ['asset health', 'goal rings', 'arena', 'agents'],
  stageHeight: 640,
  load: async () => {
    await import('../../../../src/components/asset-health-overview/element/ui9000-asset-health-overview.js');
  },
  presets: [
    {
      id: 'goal-rings',
      label: 'Goal rings',
      icon: 'arena',
      data: () => import('../../../../src/stories/fixtures/asset-health.goal-rings.json').then((m) => m.default),
    },
    { id: 'all-flowing', label: 'All flowing', icon: 'arena-calm', data: story('AllFlowing') },
    { id: 'widget-item', label: 'WidgetItem rows', icon: 'arena-rows', data: story('WidgetItemRows') },
  ],
  controls: [FLAT, ...AGENT_GRAPH_SWITCHES, ...GOAL_HEADER_CONTROLS],
  dataFields: {
    title: 'Title in the header when chart-title is not set.',
    name: 'Title, when the data has no title.',
    goal: 'The goal: its agents by state, progress and burn. Counts are drawn as given. Alias: agents.',
    categories: 'One arena section per asset category, up to 12. Alias: data (WidgetItem rows).',
    data: 'WidgetItem rows: the categories, with the goal’s agent counts on a row.',
  },
  dataShape: {
    summary: 'One goal with the asset categories its agents work with, each with its assets, problems and last 24 hours.',
    list: ['categories', 'data'],
    listTitle: 'Each category',
    item: {
      id: 'Unique id.',
      name: 'Name on the label beside the section.',
      category: 'Category name (WidgetItem rows).',
      unit: 'What one asset is called, plural.',
      unitOne: 'What one asset is called, singular.',
      total: 'Number of assets in the category: one cell each.',
      healthy: 'Assets healthy.',
      degraded: 'Assets degraded.',
      failing: 'Assets failing.',
      hold: 'What holds the category’s agents up: awaiting, blocked or failed.',
      calls: 'Calls a minute.',
      traffic: 'Share of the calls flowing, awaiting, blocked or failed: the gate’s colour.',
      rules: 'Rules that hold the calls up.',
      items: 'The category’s assets, by name.',
      problems: 'Assets in trouble, lit with a beam: what, where, why, how many agents for how long.',
      day: 'The last 24 hours, one bin an hour: the wall behind the section.',
      agents: 'Agents working with the category (WidgetItem rows).',
    },
  },
  whenToUse: {
    useFor: ['Where one goal’s agents are held, and which assets hold them.', 'A health check of a goal’s asset categories over the last day.'],
    avoid: ['A small card: under about 1,080px wide the labels shrink to their heads.', 'Comparing goals: Goals perimeter shows them together.'],
  },
};

export default assetHealthOverview;
