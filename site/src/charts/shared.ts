import type { DataContext } from '../lib/chart-state.js';
import { storyArgs, type StoryModule } from '../lib/stories.js';
import type { ControlConfig, HiddenControl } from './types.js';

/**
 * A preset's data from a Storybook story: its args merged over the story file's own, as Storybook does. For a story
 * that keeps its data in the file's args (the asset card's image, whose address Vite works out).
 */
export const storyData = (load: () => Promise<unknown>, story: string) => () =>
  load().then((mod) => storyArgs(mod as StoryModule, story).data);

/** Title on a card that reads chart-title over the title in its data, and draws no header of its own. */
export const CARD_TITLE: ControlConfig = {
  property: 'chartTitle',
  attribute: 'chart-title',
  type: 'string',
  default: '',
  label: 'Title',
  description: 'Title on the card. Empty: the title in the data.',
};

/** hiddenWhen for a control that does something only with two or more series (Layout, Show legend). */
export const oneSeries = ({ seriesCount }: DataContext) => seriesCount < 2;

/** hiddenWhen for a control that does something only with one series (Bar's cumulative line). */
export const severalSeries = ({ seriesCount }: DataContext) => seriesCount > 1;

/**
 * hiddenWhen for a legend that lists groups: the payload has no `groupBy` field to split it (Histogram, Box plot,
 * Bubble, Radar). The generic series count misses Histogram's groups, so these pages read the field itself.
 */
export const noGroupBy = ({ data }: DataContext) => {
  const group = data && typeof data === 'object' ? (data as { groupBy?: unknown }).groupBy : undefined;
  const first = Array.isArray(group) ? group[0] : group;
  return typeof first !== 'string' || !first;
};

/** A FuseDash payload's own title (`name`), shown when chart-title is empty. */
function payloadName(data: unknown): string {
  const name = data && typeof data === 'object' ? (data as { name?: unknown }).name : undefined;
  return typeof name === 'string' ? name.trim() : '';
}

/**
 * The title a chart falls back to when chart-title is empty, for payloads that carry a `title`: the payload's `title`,
 * then `name`, then its goal's name (Goal burst, Goals & insights, Asset health overview, Reasoning orchestration).
 */
export function goalTitle(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const d = data as { title?: unknown; name?: unknown; goal?: unknown };
  const goal = d.goal && typeof d.goal === 'object' ? (d.goal as { name?: unknown }).name : d.goal;
  for (const value of [d.title, d.name, goal]) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

/**
 * The "Header" group every chart page ends with (base class `Ui9000ChartElement`). `header-variant` is left
 * out: `dash` only matters with host handlers, which a docs page has none of. `titleOf` reads the title the payload
 * gives, if any: with none and no chart-title, the header has nothing to show and Show header is left out.
 */
export function headerControls(
  titleOf: (data: unknown) => string = payloadName,
  titleText = 'Empty: the name in the data, if it has one.',
): ControlConfig[] {
  return [
    {
      property: 'chartTitle',
      attribute: 'chart-title',
      type: 'string',
      default: '',
      group: 'Header',
      description: `Title in the header. ${titleText}`,
    },
    {
      property: 'showHeader',
      attribute: 'show-header',
      type: 'boolean',
      default: true,
      falseAttribute: true,
      group: 'Header',
      description: 'The header: title and download menu. show-header="false" turns it off.',
      inertWhen: ({ values, data }) => !String(values.chartTitle ?? '').trim() && !titleOf(data),
    },
  ];
}

/** The Header group, for a chart whose payload title is its `name`. */
export const HEADER_CONTROLS: ControlConfig[] = headerControls();

/** The Header group of a chart titled by its payload's `title` or its goal (see goalTitle). */
export const GOAL_HEADER_CONTROLS: ControlConfig[] = headerControls(
  goalTitle,
  'Empty: the title in the data, then its name, then the goal’s name.',
);

/** `scale` on a chart that never reads it: the plot and its gutter are the same at all three values (rendered). */
export const SCALE_INERT: HiddenControl = {
  property: 'scale',
  attribute: 'scale',
  reason: 'The chart never reads it: compact, default and comfortable render the same chart (rendered).',
};
