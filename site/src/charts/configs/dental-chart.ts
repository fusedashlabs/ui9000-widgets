import { HEADER_CONTROLS } from '../shared.js';
import type { ChartConfig } from '../types.js';

const dentalChart: ChartConfig = {
  id: 'dental-chart',
  title: 'Dental chart',
  category: 'anatomy',
  description: 'The 32 teeth from the front or from above, each with its status, restoration and gum measurements.',
  tag: 'ui9000-dental-chart',
  keywords: ['teeth', 'tooth map', 'odontogram', 'periodontal', 'dentistry'],
  load: async () => {
    await import('../../../../src/components/dental-chart/element/ui9000-dental-chart.js');
  },
  presets: [
    {
      id: 'front',
      label: 'Front',
      icon: 'bars',
      data: () => import('../../../../src/stories/fixtures/dental-chart.figma.json').then((m) => m.default),
      values: { view: 'front' },
    },
    {
      id: 'arch',
      label: 'Arch',
      icon: 'donut',
      data: () => import('../../../../src/stories/fixtures/dental-chart.figma.json').then((m) => m.default),
      values: { view: 'arch' },
    },
  ],
  controls: [
    { property: 'view', type: 'enum', options: ['front', 'arch'], default: 'front', description: 'Teeth from the front, or both arches from above.' },
    {
      property: 'numbering',
      type: 'enum',
      options: ['', 'fdi', 'universal', 'palmer'],
      optionLabels: { '': 'From data', fdi: 'FDI', universal: 'Universal', palmer: 'Palmer' },
      default: '',
      description: 'Tooth numbers: FDI (11–48), Universal (1–32) or Palmer (UR6). Empty follows the data.',
    },
    { property: 'showToolbar', type: 'boolean', default: true, falseAttribute: true, description: 'The Front / Arch switch.' },
    { property: 'showLegend', type: 'boolean', default: true, falseAttribute: true, description: 'Lines, statuses and restorations in use.' },
    { property: 'showTooltip', type: 'boolean', default: true, falseAttribute: true, description: 'The tooth, its status and measurements when hovering.' },
    ...HEADER_CONTROLS,
  ],
  dataFields: {
    teeth: 'One record per tooth: tooth (FDI, Universal or Palmer number), status, restoration, missing, probingDepth, gingivalMargin, note.',
    numbering: 'fdi, universal or palmer; detected from the numbers when left out.',
    statuses: 'Optional: id, label and colour of each status the teeth use.',
    probingDepth: 'Pocket depth in mm at the distal, mid and mesial buccal sites, or one value for all three.',
    gingivalMargin: 'Gingival margin from the CEJ in mm, per site; positive is recession.',
  },
  whenToUse: {
    useFor: ['A patient’s teeth: what is decayed, crowned, implanted or missing.', 'Periodontal charting: pocket depths and recession tooth by tooth.'],
    avoid: ['Anything that is not teeth.', 'Comparing many patients: summarise them in a bar or table instead.'],
  },
};

export default dentalChart;
