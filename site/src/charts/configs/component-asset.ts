import { CARD_TITLE, storyData } from '../shared.js';
import type { ChartConfig } from '../types.js';

const story = (name: string) => storyData(() => import('../../../../src/stories/ComponentAssetCard.stories.js'), name);

const componentAsset: ChartConfig = {
  id: 'component-asset',
  title: 'Component asset',
  category: 'assets-and-incidents',
  description: 'Sums up one piece of equipment: its picture, name and id, one metric with its change, and a short trend.',
  tag: 'ui9000-component-asset-card',
  keywords: ['asset', 'equipment', 'component', 'device'],
  stageWidth: 364,
  stageHeight: 'auto',
  load: async () => {
    await import('../../../../src/components/component-asset-card/element/ui9000-component-asset-card.js');
  },
  presets: [
    // The story's data, for the picture's address.
    { id: 'image-delta-trend', label: 'Image, delta and trend', icon: 'asset', data: story('ImageDeltaTrend') },
    { id: 'no-history', label: 'No history', icon: 'asset-flat', data: story('NoHistory') },
    { id: 'other-component', label: 'Other component', icon: 'asset-other', data: story('OtherComponent') },
    { id: 'bare', label: 'Name and metric only', icon: 'asset-bare', data: story('Bare') },
  ],
  controls: [CARD_TITLE],
  dataFields: {
    name: 'Asset or component name: the title.',
    assetId: 'Asset id or equipment reference, in the badge.',
    image: 'Picture of the asset: its address and alternative text.',
    metric: 'The metric: label, value, unit, and a level or thresholds for the status mark.',
    delta: 'Change against a reference point, and which way is better.',
    trend: 'Recent values: the short line. Absent or null: no line.',
  },
  dataShape: { summary: 'One asset as an object: its name and id, an optional picture, one metric with an optional change, and its history.' },
  whenToUse: {
    useFor: ['One component’s headline reading, beside a map or a list.', 'The same card for every asset of a kind: swap the picture, the id and the metric.'],
    avoid: ['Several metrics of one asset: the power path card lists them.', 'Comparing assets: a table or a bar chart.'],
  },
};

export default componentAsset;
