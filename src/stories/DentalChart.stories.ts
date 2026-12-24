import { html } from 'lit';
import type { Meta, StoryContext, StoryObj } from '@storybook/web-components';

import '../components/dental-chart/index.js';
import figmaFixture from './fixtures/dental-chart.figma.json';

type DentalArgs = {
  data: unknown;
  chartTitle: string;
  view: 'front' | 'arch';
  numbering: string;
  selectedTooth: string;
  showTooltip: boolean;
  showLegend: boolean;
  showToolbar: boolean;
  width: string;
  height: string;
};

const appearanceOf = (context: StoryContext): 'light' | 'dark' => (context.globals.theme === 'dark' ? 'dark' : 'light');

const meta: Meta<DentalArgs> = {
  title: 'Anatomy/Dental chart',
  component: 'ui9000-dental-chart',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Tooth map. The front view draws the 32 permanent teeth with their roots and biting surfaces, grouped ' +
          'Molar / Premolar / Canine / Incisors; the arch view draws both arches from above. A status colours the crown, ' +
          'crowns and implants draw in their material, a missing tooth is a dashed outline. Probing depth (blue) and ' +
          'gingival margin (red) draw across the teeth with the pockets between them filled. Clicking a tooth emits ' +
          '`tooth-select`; the Front / Arch switch emits `view-change`. Figma 4236:48531.',
      },
    },
  },
  argTypes: {
    view: { control: 'inline-radio', options: ['front', 'arch'] },
    numbering: { control: 'select', options: ['', 'fdi', 'universal', 'palmer'] },
    selectedTooth: { control: 'text' },
    showTooltip: { control: 'boolean' },
    showLegend: { control: 'boolean' },
    showToolbar: { control: 'boolean' },
  },
  args: {
    data: figmaFixture,
    chartTitle: 'Dental Tooth Chart',
    view: 'front',
    numbering: '',
    selectedTooth: '',
    showTooltip: true,
    showLegend: true,
    showToolbar: true,
    width: '1100px',
    height: '560px',
  },
  render: (args, context) => html`
    <div style=${`width:${args.width};height:${args.height};padding:12px;box-sizing:border-box;background:${appearanceOf(context) === 'dark' ? '#000' : '#fff'}`}>
      <ui9000-dental-chart
        style="display:block;width:100%;height:100%;"
        theme=${appearanceOf(context)}
        data=${JSON.stringify(args.data)}
        chart-title=${args.chartTitle}
        view=${args.view}
        numbering=${args.numbering}
        selected-tooth=${args.selectedTooth}
        show-tooltip=${String(args.showTooltip)}
        show-legend=${String(args.showLegend)}
        show-toolbar=${String(args.showToolbar)}
      ></ui9000-dental-chart>
    </div>
  `,
};

export default meta;
type Story = StoryObj<DentalArgs>;

export const Default: Story = {};

export const Arch: Story = { args: { view: 'arch', width: '520px', height: '640px' } };

export const Universal: Story = { args: { numbering: 'universal', selectedTooth: '16' } };

export const StatusOnly: Story = {
  args: {
    chartTitle: 'Treatment plan',
    data: [
      { tooth: 3, status: 'Caries' },
      { tooth: 14, status: 'Caries' },
      { tooth: 19, restoration: 'implant' },
      { tooth: 30, restoration: 'metal crown' },
      { tooth: 8, restoration: 'ceramic crown' },
      { tooth: 1, missing: true },
      { tooth: 32, missing: true },
    ],
    height: '480px',
  },
};

export const FromRows: Story = {
  args: {
    chartTitle: 'Periodontal chart',
    data: {
      arrangeBy: ['tooth_number'],
      data: [
        { tooth_number: 16, pd: '3,5,6', gm: '0,1,1', status: 'Bleeding' },
        { tooth_number: 15, pd: '2,2,3', gm: 0 },
        { tooth_number: 14, pd: '2,3,2', gm: 0 },
        { tooth_number: 13, pd: '3,4,5', gm: '1,2,1', status: 'Bleeding' },
        { tooth_number: 12, pd: 2, gm: 0 },
        { tooth_number: 11, pd: 2, gm: 0 },
      ],
    },
    height: '480px',
  },
};
