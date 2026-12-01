import { storyData } from '../shared.js';
import type { ChartConfig } from '../types.js';

const story = (name: string) => storyData(() => import('../../../../src/stories/LossIndicator.stories.js'), name);

const lossIndicator: ChartConfig = {
  id: 'loss-indicator',
  title: 'Loss indicator',
  category: 'headline',
  description: 'Shows one metric on a threshold scale: its value and trend, and coloured ticks up to a marker on the value.',
  tag: 'ui9000-loss-indicator',
  keywords: ['threshold', 'scale', 'loss', 'meter'],
  stageWidth: 446,
  stageHeight: 240,
  load: async () => {
    await import('../../../../src/components/loss-indicator/element/ui9000-loss-indicator.js');
  },
  presets: [
    {
      id: 'electrical-loss',
      label: 'Electrical loss',
      icon: 'loss',
      data: () => import('../../../../src/stories/fixtures/loss-indicator.mock.json').then((m) => m.default),
    },
    { id: 'no-trend', label: 'No trend', icon: 'loss-flat', data: story('NoTrend') },
    { id: 'signal-degradation', label: 'Signal degradation', icon: 'loss-low', data: story('SignalDegradation') },
  ],
  // The card has no options: no header (it turns its own off), and the scale comes from the data.
  controls: [],
  dataFields: {
    name: 'Title on the card.',
    yAxe: 'Field of the row with the value.',
    data: 'One row: the value, its trend and the ticks of the scale.',
    axisDetails: 'Label and unit of the value.',
    limitsDomains: 'The scale’s bottom and top.',
    domainsLimits: 'The coloured bands along the scale, each with its range and colour.',
  },
  dataShape: {
    summary: 'A FuseDash widget payload: one row with the value, and the scale’s range and coloured bands beside it.',
    list: 'data',
    listTitle: 'The row in data',
    item: {
      electricalLoss: 'The value, in the field named in yAxe.',
      signalDegradation: 'The value, in the field named in yAxe.',
      trend: 'up or down: the arrow beside the value. Absent: no arrow.',
      ticks: 'Values labelled under the scale.',
    },
  },
  whenToUse: {
    useFor: ['One reading against its limits, where the band it falls in matters.', 'A loss or error rate with known thresholds.'],
    avoid: ['A health score out of 100: the status gauge fits.', 'Several readings: a bar chart with reference bands.'],
  },
};

export default lossIndicator;
