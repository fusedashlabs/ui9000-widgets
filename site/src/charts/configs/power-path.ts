import { CARD_TITLE, storyData } from '../shared.js';
import type { ChartConfig } from '../types.js';

const story = (name: string) => storyData(() => import('../../../../src/stories/PowerPathCard.stories.js'), name);

const powerPath: ChartConfig = {
  id: 'power-path',
  title: 'Power path',
  category: 'assets-and-incidents',
  description: 'Sums up a power path or a piece of equipment: its health score and line, an active fault, and its metrics.',
  tag: 'ui9000-power-path-card',
  keywords: ['power', 'equipment', 'health score', 'fault'],
  stageWidth: 391,
  stageHeight: 'auto',
  load: async () => {
    await import('../../../../src/components/power-path-card/element/ui9000-power-path-card.js');
  },
  presets: [
    { id: 'fault', label: 'Fault', icon: 'power-fault', data: story('Fault') },
    { id: 'no-fault', label: 'No active fault', icon: 'power-ok', data: story('NoFault') },
    { id: 'no-points', label: 'Score without points', icon: 'power-score', data: story('NoPoints') },
    { id: 'thresholds', label: 'Thresholds, no score', icon: 'power-rows', data: story('Thresholds') },
  ],
  controls: [CARD_TITLE],
  dataFields: {
    name: 'Card title: the power path or sector.',
    badge: 'Related asset, location or equipment, in the badge.',
    health: 'The health score, and its recent points for the line. Absent: no score.',
    fault: 'An active fault, shown as a banner. Absent or null: no banner.',
    data: 'The metrics: label, value, unit, and a level, status or thresholds for the row’s status.',
  },
  dataShape: {
    summary: 'One power path as an object: its title and badge, an optional health score and fault, and its metric rows in data.',
    list: 'data',
    listTitle: 'Each metric in data',
    item: {
      label: 'Name of the metric.',
      value: 'Its value.',
      unit: 'Its unit.',
      level: 'ok, warning or critical: the row’s status.',
      status: 'Status word for the row.',
      thresholds: 'Warning and critical limits, and which way is worse: the status, worked out from the value.',
    },
  },
  whenToUse: {
    useFor: ['The state of one power path or unit: its score, a fault, its readings.', 'A detail panel beside a network map.'],
    avoid: ['One headline metric: the component asset card fits.', 'Many units: a table.'],
  },
};

export default powerPath;
