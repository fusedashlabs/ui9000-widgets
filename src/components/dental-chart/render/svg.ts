import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';

import type { DentalToothDatum } from '../lib/types.js';
import type { ArchLayout, FrontLayout, FrontTooth } from './layout.js';
import { crownPath, fissurePath, implantPaths, occlusalPath, rootPath } from './shapes.js';

/** Tooth paint. The teeth keep their own colours in both themes, as in the Figma light and dark previews. */
export const DENTAL_COLORS = {
  enamel: '#F7F1E6',
  enamelShade: '#E6D9BF',
  root: '#F1E2C5',
  rootShade: '#DCC7A1',
  outline: '#C4AE87',
  metal: '#9AA0A8',
  metalShade: '#6E747C',
  ceramic: '#FFFFFF',
  ceramicShade: '#C9D3DE',
  implant: '#B4BAC2',
  implantShade: '#7D838B',
  gingivalMargin: '#E5484D',
  probingDepth: '#3D63F5',
  pocket: '#7B61FF',
} as const;

export interface DentalSvgHandlers {
  selected: number | null;
  onEnter: (tooth: DentalToothDatum, event: MouseEvent) => void;
  onLeave: () => void;
  onSelect: (tooth: DentalToothDatum) => void;
}

/** Gradient ids are per chart, so two charts on one page do not share them. */
function defs(uid: string): SVGTemplateResult {
  const across = (id: string, edge: string, middle: string) => svg`
    <linearGradient id=${`${uid}-${id}`} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color=${edge}></stop>
      <stop offset="0.45" stop-color=${middle}></stop>
      <stop offset="1" stop-color=${edge}></stop>
    </linearGradient>`;
  return svg`<defs>
    ${across('enamel', DENTAL_COLORS.enamelShade, DENTAL_COLORS.enamel)}
    ${across('root', DENTAL_COLORS.rootShade, DENTAL_COLORS.root)}
    ${across('metal', DENTAL_COLORS.metalShade, DENTAL_COLORS.metal)}
    ${across('ceramic', DENTAL_COLORS.ceramicShade, DENTAL_COLORS.ceramic)}
    ${across('implant', DENTAL_COLORS.implantShade, DENTAL_COLORS.implant)}
  </defs>`;
}

/** Crown fill: a crown restoration first, then the status colour, else enamel. */
function crownFill(tooth: DentalToothDatum, uid: string): string {
  if (tooth.restoration === 'metal-crown') return `url(#${uid}-metal)`;
  if (tooth.restoration === 'ceramic-crown') return `url(#${uid}-ceramic)`;
  if (tooth.status) return tooth.status.color;
  return `url(#${uid}-enamel)`;
}

function toothClass(tooth: DentalToothDatum, selected: number | null): string {
  return [
    'tooth',
    tooth.missing ? 'missing' : '',
    tooth.status ? 'has-status' : '',
    tooth.id === selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function a11y(tooth: DentalToothDatum): string {
  const parts = [`${tooth.name}, tooth ${tooth.label}`];
  if (tooth.missing) parts.push('missing');
  if (tooth.status) parts.push(tooth.status.label);
  return parts.join(', ');
}

/** Hover, click and keyboard on one tooth's group. */
function interactive(tooth: DentalToothDatum, h: DentalSvgHandlers) {
  return {
    enter: (event: MouseEvent) => h.onEnter(tooth, event),
    leave: () => h.onLeave(),
    click: () => h.onSelect(tooth),
    key: (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        h.onSelect(tooth);
      }
    },
  };
}

/** The number under a tooth; a status tints its badge, the selected tooth fills it. */
function numberBadge(tooth: DentalToothDatum, x: number, y: number, selected: boolean): SVGTemplateResult {
  const width = Math.max(tooth.label.length * 6.6 + 10, 22);
  const badge = selected || tooth.status;
  return svg`
    ${badge
      ? svg`<rect class="badge" x=${x - width / 2} y=${y - 9} width=${width} height="18" rx="9"
          fill=${selected ? 'var(--ui9000-color-primary, #5448ff)' : tooth.status!.color}
          fill-opacity=${selected ? 1 : 0.22}></rect>`
      : nothing}
    <text class="num ${selected ? 'on' : badge ? 'tinted' : ''}" x=${x} y=${y} text-anchor="middle" dominant-baseline="central">${tooth.label}</text>`;
}

function frontTooth(t: FrontTooth, uid: string, h: DentalSvgHandlers): SVGTemplateResult {
  const { tooth } = t;
  const on = interactive(tooth, h);
  const selected = tooth.id === h.selected;
  const implant = tooth.restoration === 'implant' ? implantPaths(t.width, t.root * 0.92) : null;
  const fissure = fissurePath(tooth.type, t.occlusal.width, t.occlusal.depth);
  return svg`
    <g class=${toothClass(tooth, h.selected)} data-tooth=${tooth.id} role="button" tabindex="0"
      aria-label=${a11y(tooth)} aria-pressed=${selected ? 'true' : 'false'}
      @mouseenter=${on.enter} @mouseleave=${on.leave} @click=${on.click} @keydown=${on.key}>
      <rect class="hit" x=${t.x - t.slot / 2} y=${t.dir === 1 ? t.cej - t.root : t.cej - t.crown}
        width=${t.slot} height=${t.root + t.crown} fill="transparent"></rect>
      <g transform=${`translate(${t.x},${t.cej}) scale(1,${t.dir})`}>
        ${implant
          ? svg`<path class="implant" d=${implant.body} fill=${`url(#${uid}-implant)`}></path>
              <path class="threads" d=${implant.threads}></path>`
          : svg`<path class="root" d=${rootPath(tooth.type, t.width, t.root)} fill=${`url(#${uid}-root)`}></path>`}
        <path class="crown" d=${crownPath(tooth.type, t.width, t.crown)} fill=${crownFill(tooth, uid)}></path>
      </g>
      <g class="occlusal" transform=${`translate(${t.x},${t.occlusal.y})`}>
        <path class="crown" d=${occlusalPath(tooth.type, t.occlusal.width, t.occlusal.depth)} fill=${crownFill(tooth, uid)}></path>
        ${fissure ? svg`<path class="fissure" d=${fissure}></path>` : nothing}
      </g>
      ${numberBadge(tooth, t.x, t.labelY, selected)}
    </g>`;
}

export function renderFrontSvg(layout: FrontLayout, uid: string, h: DentalSvgHandlers): TemplateResult {
  return html`
    <svg class="dental front" viewBox=${`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMidYMid meet"
      role="group" aria-label="Teeth, front view">
      ${defs(uid)}
      ${svg`<g class="teeth">${layout.teeth.map((t) => frontTooth(t, uid, h))}</g>`}
      ${layout.groups.map((g) =>
        g.label.length * 6.4 <= g.width - 4
          ? svg`<text class="group" x=${g.x} y=${g.y} text-anchor="middle" dominant-baseline="central">${g.label}</text>`
          : nothing,
      )}
      ${svg`<g class="perio" aria-hidden="true">
        ${layout.pockets ? svg`<path class="pocket" d=${layout.pockets}></path>` : nothing}
        ${layout.gingivalMargin ? svg`<path class="gm" d=${layout.gingivalMargin}></path>` : nothing}
        ${layout.probingDepth ? svg`<path class="pd" d=${layout.probingDepth}></path>` : nothing}
      </g>`}
    </svg>`;
}

export function renderArchSvg(layout: ArchLayout, uid: string, h: DentalSvgHandlers): TemplateResult {
  return html`
    <svg class="dental arch" viewBox=${`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMidYMid meet"
      role="group" aria-label="Teeth, occlusal view">
      ${defs(uid)}
      ${layout.teeth.map((t) => {
        const { tooth } = t;
        const on = interactive(tooth, h);
        const selected = tooth.id === h.selected;
        const fissure = fissurePath(tooth.type, t.width, t.depth);
        return svg`
          <g class=${toothClass(tooth, h.selected)} data-tooth=${tooth.id} role="button" tabindex="0"
            aria-label=${a11y(tooth)} aria-pressed=${selected ? 'true' : 'false'}
            @mouseenter=${on.enter} @mouseleave=${on.leave} @click=${on.click} @keydown=${on.key}>
            <g class="occlusal" transform=${`translate(${t.x},${t.y}) rotate(${t.angle})`}>
              <path class="crown" d=${occlusalPath(tooth.type, t.width, t.depth)} fill=${crownFill(tooth, uid)}></path>
              ${tooth.restoration === 'implant'
                ? svg`<circle class="implant-head" r=${Math.max(t.width * 0.16, 2)} fill=${`url(#${uid}-implant)`}></circle>`
                : fissure
                  ? svg`<path class="fissure" d=${fissure}></path>`
                  : nothing}
            </g>
            ${numberBadge(tooth, t.labelX, t.labelY, selected)}
          </g>`;
      })}
    </svg>`;
}
