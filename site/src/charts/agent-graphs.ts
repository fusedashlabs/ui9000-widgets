import type { ControlConfig } from './types.js';

/** Controls the agent operations graphs share (Bipartite, Goal burst, Goals & insights, Goals dependencies, Goals perimeter). */
export const AGENT_GRAPH_SWITCHES: ControlConfig[] = [
  {
    property: 'problemsOnly',
    attribute: 'problems-only',
    type: 'boolean',
    default: false,
    description: 'Only what is held stands out; what flows steps back.',
  },
  { property: 'showLegend', type: 'boolean', default: true, description: 'The button, bottom left, that opens the key to the agent states.' },
  { property: 'showTooltip', type: 'boolean', default: true, description: 'A mark’s detail in a tooltip when hovering.' },
];

/** Goal burst and Goals & insights: seen from straight overhead, without turning. */
export const FLAT: ControlConfig = {
  property: 'flat',
  attribute: 'flat',
  type: 'boolean',
  default: false,
  description: 'Seen from straight overhead, without turning.',
};

/** A goal in `goals` (Bipartite, Goals perimeter, Goals dependencies), for the Data format section. */
export const GOAL_ITEM: Record<string, string> = {
  id: 'Unique id; agents and links name the goal by it.',
  code: 'Short code in the callout, such as G-014.',
  name: 'Name in the callout.',
  status: 'On track, at risk, off track or blocked. Absent: from the progress and the thresholds.',
  agents: 'Agent counts by state (total, healthy, idle, awaiting, blocked, failed, degraded).',
  health: 'Progress from 0 to 1, on the goal’s ring.',
  progress: 'Progress from 0 to 1, on the goal’s ring.',
  multiplier: 'Burn rate, under BURN in the readings.',
  exceptions: 'Agents held, by state, with the reason; their sum reads as HELD.',
  resourceGroups: 'The resource groups the goal draws on: kind, state, calls a minute, agents held and why.',
  position: 'Where the goal stands on the board. Absent: the chart lays the goals out.',
};

/** A resource group in Goal burst's `categories`, for the Data format section. */
export const CATEGORY_ITEM: Record<string, string> = {
  id: 'Unique id.',
  name: 'Name on the label beside the sector.',
  kind: 'What the group is (system, model, tool…), for the label and the latency scale.',
  latency: 'Answer times, p50 and p95, in seconds.',
  unit: 'What one asset is called, plural.',
  unitOne: 'What one asset is called, singular.',
  total: 'Number of assets in the group: a tick each on the band.',
  healthy: 'Assets healthy.',
  degraded: 'Assets degraded.',
  failing: 'Assets failing.',
  hold: 'What holds the group’s agents up: awaiting, blocked or failed.',
  calls: 'Calls a minute: the sector’s width.',
  traffic: 'Share of the calls flowing, awaiting, blocked or failed.',
  rules: 'Rules that hold the calls up.',
  items: 'The group’s assets, by name.',
  problems: 'Assets in trouble, ringed on the band: what, where, why, how many agents for how long.',
  sharedWith: 'Other goals that draw on the group.',
  bytes: 'Data moved, in the label.',
};
