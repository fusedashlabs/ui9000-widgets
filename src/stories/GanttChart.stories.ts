import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components';

import '../components/gantt-chart/index.js';
import defaultFixture from './fixtures/gantt.default.json';
import manyFixture from './fixtures/gantt.many.json';
import minimalFixture from './fixtures/gantt.minimal.json';

type GanttArgs = {
  data: unknown;
  chartTitle: string;
  showLegend: boolean;
  showTooltip: boolean;
  today: string;
  width: string;
};

const meta: Meta<GanttArgs> = {
  title: 'Schedule/Gantt',
  component: 'ui9000-gantt-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FuseDash `ganttChart` — a table of the tasks beside a timeline of bars, grouped by phase, with milestones, progress and dependencies. Click a phase to collapse it; click a bar to trace its dependency chain (click again or empty space to release). The table appears from 600px, with every column from 1000px.',
      },
    },
  },
  argTypes: { data: { control: false, table: { disable: true } } },
  args: {
    data: defaultFixture,
    chartTitle: '',
    showLegend: true,
    showTooltip: true,
    today: '2026-11-30',
    width: '100%',
  },
  render: (args) => html`
    <div style="width:${args.width};height:520px;background:#fff;">
      <ui9000-gantt-chart
        style="display:block;width:100%;height:100%;"
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        today=${args.today}
        .showLegend=${args.showLegend}
        .showTooltip=${args.showTooltip}
      ></ui9000-gantt-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<GanttArgs>;

export const Default: Story = {};

/** Under 600px the table goes and the names stand beside the bars. */
export const Narrow: Story = { args: { width: '480px' } };

/** Only a task, a start and an end: no phases, no table columns beyond those. */
export const Minimal: Story = { args: { data: minimalFixture } };

/** Sixty tasks in six phases, with long names. */
export const Many: Story = { args: { data: manyFixture } };

/** A list of tasks needs no field names. */
export const TasksOnly: Story = {
  args: {
    data: [
      { name: 'Draft', start: '2026-11-30', end: '2026-12-04', group: 'Write', progress: 60 },
      { name: 'Review', start: '2026-12-05', end: '2026-12-08', group: 'Write', dependsOn: ['Draft'] },
      { name: 'Publish', start: '2026-12-09', group: 'Ship', dependsOn: 'Review' },
    ],
  },
};
