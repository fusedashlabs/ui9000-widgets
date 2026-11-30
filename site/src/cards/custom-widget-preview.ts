/**
 * The Custom widget's card on the Introduction page, in the shape of a story module (lib/stories.ts).
 * Its Storybook story can't be loaded here: it drives the panes through Storybook's own args (`useArgs`). This renders
 * the same element with the same payload builder (src/stories/custom-widget-compose.ts) and the story's default panes.
 */
import { html } from 'lit';
import '../../../src/components/custom-widget/element/ui9000-custom-widget.js';
import { composeCustomWidgetData, DEFAULT_SLOTS } from '../../../src/stories/custom-widget-compose.js';
import type { StoryLike, StoryMetaLike } from '../lib/stories.js';

const meta: StoryMetaLike = {
  title: 'Composed/Custom widget',
  component: 'ui9000-custom-widget',
  render: () =>
    html`<ui9000-custom-widget
      direction="horizontal"
      data=${JSON.stringify(composeCustomWidgetData(DEFAULT_SLOTS, 'horizontal'))}
    ></ui9000-custom-widget>`,
};

export default meta;
export const Default: StoryLike = {};
