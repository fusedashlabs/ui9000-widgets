/**
 * Arc diagram fixtures: imports between the modules of a made-up web application, from the design kit's preview
 * (fusedash-design-kit `ArcDiagram.preview.tsx`). Generated from a seed rather than stored, so the 2,400 and
 * 4,000-import sets cost a few lines instead of megabytes of JSON; the same seed gives the same rows every time.
 */

type Row = { from: string; to: string; fromLayer: string; toLayer: string; imports: number };

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

/** Layers of the app, top (UI) to bottom (infra), with their modules. */
const LAYERS: Array<[string, string[]]> = [
  [
    'UI',
    [
      'app-shell',
      'dashboard',
      'charts',
      'tables',
      'forms',
      'modals',
      'nav',
      'settings-page',
      'onboarding',
      'search-bar',
      'notifications-ui',
      'theme',
    ],
  ],
  ['State', ['store', 'selectors', 'auth-slice', 'widgets-slice', 'pages-slice', 'filters', 'undo', 'cache']],
  ['API', ['http-client', 'auth-api', 'widgets-api', 'pages-api', 'export-api', 'ws-client', 'graphql', 'uploads']],
  [
    'Services',
    [
      'auth',
      'billing',
      'permissions',
      'query-engine',
      'ai-assist',
      'scheduler',
      'exporter',
      'mailer',
      'audit',
      'search',
      'feature-flags',
    ],
  ],
  ['Data', ['models', 'migrations', 'repositories', 'warehouse', 'events', 'metrics', 'storage', 'geo']],
  ['Infra', ['config', 'logger', 'tracing', 'queue', 'crypto', 'i18n', 'utils', 'dates']],
];

function build(layers: Array<[string, string[]]>, count: number, seed: number): Row[] {
  const random = seeded(seed);
  const flat = layers.flatMap(([g, mods], li) => mods.map((m) => ({ m, g, li })));
  const out: Row[] = [];
  // every module appears once, in order, so the line keeps the code's order
  flat.forEach((a, i) => {
    const b = flat[(i + 1) % flat.length]!;
    out.push({ from: a.m, to: b.m, fromLayer: a.g, toLayer: b.g, imports: 1 });
  });
  for (let k = 0; k < count; k += 1) {
    const a = flat[Math.floor(random() * flat.length)]!;
    // most imports go to the same layer or the one below; some cross the stack
    const r = random();
    const dl = r < 0.45 ? 0 : r < 0.8 ? 1 : 1 + Math.floor(random() * 4);
    const li = Math.min(layers.length - 1, a.li + dl);
    // utilities are imported from everywhere; now and then a lower layer reaches back up the stack
    const hub = random() < 0.1;
    const back = !hub && a.li > 0 && random() < 0.025;
    const upLi = back ? Math.floor(random() * a.li) : li;
    const mods = layers[upLi]![1];
    const t = hub
      ? (flat.find((x) => x.m === 'utils') ?? flat[0]!)
      : { m: mods[Math.floor(random() * mods.length)]!, g: layers[upLi]![0], li: upLi };
    if (t.m === a.m) continue;
    out.push({ from: a.m, to: t.m, fromLayer: a.g, toLayer: t.g, imports: 1 + Math.floor(random() ** 3 * 12) });
  }
  return out;
}

/** A FuseDash widget payload: source, target, source layer and target layer on x, imports on y. */
const widget = (name: string, rows: Row[]) => ({
  chartType: 'arcDiagramChart',
  name,
  xAxe: ['from', 'to', 'fromLayer', 'toLayer'],
  yAxe: ['imports'],
  axisDetails: {
    from: { label: 'Modules', type: 'categorical', subtype: 'text' },
    to: { label: 'Imported module', type: 'categorical', subtype: 'text' },
    fromLayer: { label: 'Layer', type: 'categorical', subtype: 'text' },
    toLayer: { label: 'Imported layer', type: 'categorical', subtype: 'text' },
    imports: { label: 'Imports', type: 'numerical' },
  },
  data: rows,
});

/** 55 modules in six layers, about 2,400 imports. */
export const arcDiagramDefault = widget('Module dependencies — web app', build(LAYERS, 2400, 5));

/** Two layers of five modules, 40 imports. */
export const arcDiagramFew = widget(
  'Two layers',
  build(
    LAYERS.slice(0, 2).map(([g, m]) => [g, m.slice(0, 5)]),
    40,
    3,
  ),
);

/** 110 modules (every module twice over), about 4,000 imports. */
export const arcDiagramMany = widget(
  'Monorepo (6 × 2 modules)',
  build(
    LAYERS.map(([g, m]) => [g, [...m, ...m.map((x) => `${x}-v2`)]]),
    4000,
    7,
  ),
);
