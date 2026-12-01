import { GOAL_HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';
import { AGENT_GRAPH_SWITCHES, FLAT } from '../agent-graphs.js';

const story = (name: string) => () => import('../../../../src/stories/GoalsInsights.stories.js').then((m) => m[name as 'Alone'].args?.data);

const goalsInsights: ChartConfig = {
  id: 'goals-insights',
  title: 'Goals & insights',
  category: 'graph',
  description: 'Shows the evidence behind one goal as a column: each claim its agents filed, on the ring of the hour it came in.',
  tag: 'ui9000-goals-insights',
  keywords: ['evidence', 'claims', 'column'],
  stageHeight: 760,
  load: async () => {
    await import('../../../../src/components/goals-insights/element/ui9000-goals-insights.js');
  },
  presets: [
    {
      id: 'default',
      label: 'Two connected',
      icon: 'column',
      data: () => import('../../../../src/stories/fixtures/goals-insights.default.json').then((m) => m.default),
    },
    { id: 'one-connected', label: 'One connected', icon: 'column-one', data: story('OneConnected') },
    { id: 'alone', label: 'Alone', icon: 'column-alone', data: story('Alone') },
  ],
  controls: [FLAT, ...AGENT_GRAPH_SWITCHES, ...GOAL_HEADER_CONTROLS],
  dataFields: {
    title: 'Title of the chart.',
    goal: 'The goal: its name, status, confidence and agents by state.',
    connected: 'The goals it shares evidence with, stood either side.',
    claims: 'The claims: the goal each was filed under, its polarity, state, sources and age.',
  },
  dataShape: {
    summary: 'One goal, the goals it shares evidence with, and the claims filed under them.',
    list: 'claims',
    listTitle: 'Each claim',
    item: {
      id: 'Unique id.',
      goal: 'The goal it was filed under.',
      theme: 'Subject: claims on one subject sit together round the column.',
      claim: 'The claim, in its tip.',
      type: 'Observation, inference and so on, in its tip.',
      polarity: 'Confirming or contradicting: an empty diamond or a solid orange one.',
      state: 'Accepted or disputed (a yellow dot).',
      sources: 'Sources: one reads grey; three or more run a line up to the goal.',
      records: 'Evidence records: the more, the larger the diamond.',
      weight: 'How much it moves the goal: the nearer the axis.',
      agent: 'The agent that filed it.',
      age: 'Hours since it was filed: which ring it sits on.',
      asset: 'The asset it is about.',
      also: 'Other goals it bears on.',
    },
  },
  whenToUse: {
    useFor: ['How well a goal’s evidence holds up, and what argues against it.', 'Claims that more than one goal relies on.'],
    avoid: ['A plain list of claims: a table reads faster.', 'Comparing many goals: it shows one at a time.'],
  },
};

export default goalsInsights;
