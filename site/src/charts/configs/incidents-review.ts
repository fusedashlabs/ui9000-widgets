import { CARD_TITLE, storyData } from '../shared.js';
import type { ChartConfig } from '../types.js';

const story = (name: string) => storyData(() => import('../../../../src/stories/IncidentsReviewCard.stories.js'), name);

const incidentsReview: ChartConfig = {
  id: 'incidents-review',
  title: 'Incidents review',
  category: 'assets-and-incidents',
  description: 'Counts incidents by state, with a total and a lifecycle track under the numbers sized by each count.',
  tag: 'ui9000-incidents-review-card',
  keywords: ['incidents', 'tickets', 'lifecycle', 'states'],
  stageWidth: 322,
  stageHeight: 'auto',
  load: async () => {
    await import('../../../../src/components/incidents-review-card/element/ui9000-incidents-review-card.js');
  },
  presets: [
    {
      id: 'two-states',
      label: 'Two states',
      icon: 'incidents',
      data: () => import('../../../../src/stories/fixtures/incidents-review.figma.json').then((m) => m.default),
    },
    // Storybook draws four states at 420px wide.
    { id: 'four-states', label: 'Four states', icon: 'incidents-four', data: story('FourStates'), stageWidth: 420 },
    { id: 'no-filter', label: 'No filter', icon: 'incidents-plain', data: story('NoFilter') },
    { id: 'no-track', label: 'No track', icon: 'incidents-counts', data: story('NoTrack') },
  ],
  controls: [CARD_TITLE],
  dataFields: {
    title: 'Card title.',
    filter: 'Scope of the counts. A distance draws a scale mark; a site, region or time prints as a label.',
    counts: 'Incidents by state: label, value and tone. Headlines: they need not add up to the total.',
    total: 'All incidents.',
    track: 'Draws the lifecycle track under the numbers.',
  },
  dataShape: {
    summary: 'The incident counts by state, with an optional filter, total and lifecycle track.',
    list: 'counts',
    listTitle: 'Each count',
    item: {
      label: 'The state.',
      value: 'How many incidents are in it.',
      tone: 'Colour of its number and its track segment: amber, green, red or blue.',
    },
  },
  whenToUse: {
    useFor: ['How many incidents are open, in each state, at a glance.', 'Two to six states, in the same layout.'],
    avoid: ['Incidents over time: a line or bar chart.', 'One count: a KPI.'],
  },
};

export default incidentsReview;
