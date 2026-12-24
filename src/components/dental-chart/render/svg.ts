import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';

import type { DentalToothDatum } from '../lib/types.js';
import type { ArchJaw, ArchLayout, FrontLayout, FrontTooth } from './layout.js';
import { implantPaths, occlusalPaths, toothPaths } from './shapes.js';

/**
 * Tooth paint, from the Figma tooth component. The teeth keep their own colours in both themes, as
 * in the Figma light and dark previews.
 */
export const DENTAL_COLORS = {
  enamel: '#F3EFE7',
  root: '#F2E1B8',
  rootLight: '#FBF2DA',
  rootShade: '#C8A66C',
  backRoot: '#E9D4A4',
  backRootShade: '#CFB27C',
  outline: '#C9BC9F',
  metal: '#A2A9B2',
  ceramic: '#F8FAFD',
  ceramicShade: '#B8C3CF',
  implantLight: '#E6E9ED',
  implant: '#AEB4BC',
  implantShade: '#646A72',
  groove: '#8F826A',
  gingivalMargin: '#E45869',
  probingDepth: '#5D63F6',
  pocket: '#5D63F6',
  pocketLight: '#DFE0FD',
  gumEdge: '#D9798C',
  gum: '#EE9EAD',
  gumLight: '#FAC9D1',
  palate: '#F3B2BE',
  palateLight: '#FBDCE1',
  palateFold: '#E3899B',
  tongue: '#E68797',
  tongueLight: '#F4B4BF',
  floor: '#F6C4CC',
  shadow: '#5B1F2C',
} as const;

export interface DentalSvgHandlers {
  selected: number | null;
  onEnter: (tooth: DentalToothDatum, event: MouseEvent) => void;
  onLeave: () => void;
  onSelect: (tooth: DentalToothDatum) => void;
}

/** Gradient ids are per chart, so two charts on one page do not share them. */
function defs(uid: string): SVGTemplateResult {
  const id = (name: string) => `${uid}-${name}`;
  return svg`<defs>
    <linearGradient id=${id('root')} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color=${DENTAL_COLORS.rootShade}></stop>
      <stop offset="0.22" stop-color=${DENTAL_COLORS.root}></stop>
      <stop offset="0.5" stop-color=${DENTAL_COLORS.rootLight}></stop>
      <stop offset="0.78" stop-color=${DENTAL_COLORS.root}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.rootShade}></stop>
    </linearGradient>
    <linearGradient id=${id('back-root')} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color=${DENTAL_COLORS.backRootShade}></stop>
      <stop offset="0.5" stop-color=${DENTAL_COLORS.backRoot}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.backRootShade}></stop>
    </linearGradient>
    <linearGradient id=${id('implant')} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color=${DENTAL_COLORS.implantShade}></stop>
      <stop offset="0.35" stop-color=${DENTAL_COLORS.implantLight}></stop>
      <stop offset="0.62" stop-color=${DENTAL_COLORS.implant}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.implantShade}></stop>
    </linearGradient>
    <radialGradient id=${id('shade')} cx="0.5" cy="0.5" r="0.62">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"></stop>
      <stop offset="1" stop-color="#000" stop-opacity="0.26"></stop>
    </radialGradient>
    <radialGradient id=${id('shine')} cx="0.38" cy="0.32" r="0.55">
      <stop offset="0" stop-color="#fff" stop-opacity="0.85"></stop>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0.22"></stop>
      <stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
    </radialGradient>
    <radialGradient id=${id('shine-low')} cx="0.38" cy="0.68" r="0.55">
      <stop offset="0" stop-color="#fff" stop-opacity="0.85"></stop>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0.22"></stop>
      <stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
    </radialGradient>
    <radialGradient id=${id('pit')}>
      <stop offset="0" stop-color=${DENTAL_COLORS.groove} stop-opacity="0.7"></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.groove} stop-opacity="0"></stop>
    </radialGradient>
    <radialGradient id=${id('cusp')}>
      <stop offset="0" stop-color="#fff" stop-opacity="0.95"></stop>
      <stop offset="0.5" stop-color="#fff" stop-opacity="0.35"></stop>
      <stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
    </radialGradient>
    <radialGradient id=${id('palate')} cx="0.5" cy="0.4" r="0.65">
      <stop offset="0" stop-color=${DENTAL_COLORS.palateLight}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.palate}></stop>
    </radialGradient>
    <radialGradient id=${id('floor')} cx="0.5" cy="0.6" r="0.7">
      <stop offset="0" stop-color=${DENTAL_COLORS.palateLight}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.floor}></stop>
    </radialGradient>
    <radialGradient id=${id('tongue')} cx="0.5" cy="0.55" r="0.6">
      <stop offset="0" stop-color=${DENTAL_COLORS.tongueLight}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.tongue}></stop>
    </radialGradient>
    <filter id=${id('soft')} x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.2"></feGaussianBlur>
    </filter>
    <filter id=${id('drop')} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="1.4"></feGaussianBlur>
    </filter>
    <linearGradient id=${id('pocket-upper')} x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color=${DENTAL_COLORS.pocket}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.pocketLight}></stop>
    </linearGradient>
    <linearGradient id=${id('pocket-lower')} x1="0" x2="0" y1="1" y2="0">
      <stop offset="0" stop-color=${DENTAL_COLORS.pocket}></stop>
      <stop offset="1" stop-color=${DENTAL_COLORS.pocketLight}></stop>
    </linearGradient>
  </defs>`;
}

/** Crown base colour: a crown restoration first, then the status colour, else enamel. */
function crownBase(tooth: DentalToothDatum): string {
  if (tooth.restoration === 'metal-crown') return DENTAL_COLORS.metal;
  if (tooth.restoration === 'ceramic-crown') return DENTAL_COLORS.ceramic;
  if (tooth.status) return tooth.status.color;
  return DENTAL_COLORS.enamel;
}

/** A crown or a biting surface in three layers: its base, the shade towards the edges, the highlight. */
function enamel(d: string, tooth: DentalToothDatum, uid: string, shine: 'shine' | 'shine-low' = 'shine'): SVGTemplateResult {
  return svg`
    <path class="crown" d=${d} fill=${crownBase(tooth)}></path>
    <path class="gloss" d=${d} fill=${`url(#${uid}-shade)`}></path>
    <path class="gloss" d=${d} fill=${`url(#${uid}-${shine})`}></path>`;
}

/** The biting surface with its grooves and pits; an implant shows its screw head instead. */
function biting(position: number, width: number, depth: number, tooth: DentalToothDatum, uid: string): SVGTemplateResult {
  const paths = occlusalPaths(position, width, depth);
  const detail =
    tooth.restoration === 'implant'
      ? svg`<circle class="implant-head" r=${Math.max(Math.min(width, depth) * 0.16, 2)} fill=${`url(#${uid}-implant)`}></circle>`
      : svg`
          ${paths.cusps.map((c) => svg`<circle class="cusp" cx=${c.x} cy=${c.y} r=${c.r} fill=${`url(#${uid}-cusp)`}></circle>`)}
          ${paths.pits.map((p) => svg`<circle class="pit" cx=${p.x} cy=${p.y} r=${p.r * 2.2} fill=${`url(#${uid}-pit)`}></circle>`)}
          ${paths.grooves
            ? svg`<path class="fissure-shade" d=${paths.grooves} filter=${`url(#${uid}-drop)`}></path>
                <path class="fissure" d=${paths.grooves}></path>`
            : nothing}`;
  return svg`${enamel(paths.outline, tooth, uid)}${detail}`;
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
  const paths = toothPaths(tooth.jaw, tooth.position, t.width, t.crown, t.root);
  const implant = tooth.restoration === 'implant' ? implantPaths(t.width, t.root * 0.9) : null;
  const sx = t.mirror ? -1 : 1;
  return svg`
    <g class=${toothClass(tooth, h.selected)} data-tooth=${tooth.id} role="button" tabindex="0"
      aria-label=${a11y(tooth)} aria-pressed=${selected ? 'true' : 'false'}
      @mouseenter=${on.enter} @mouseleave=${on.leave} @click=${on.click} @keydown=${on.key}>
      <rect class="hit" x=${t.x - t.slot / 2} y=${t.dir === 1 ? t.cej - t.root : t.cej - t.crown}
        width=${t.slot} height=${t.root + t.crown} fill="transparent"></rect>
      <g transform=${`translate(${t.x},${t.cej}) scale(${sx},${t.dir})`}>
        ${implant
          ? svg`<path class="implant" d=${implant.body} fill=${`url(#${uid}-implant)`}></path>
              <path class="threads" d=${implant.threads}></path>`
          : svg`${paths.backRoot ? svg`<path class="root back" d=${paths.backRoot} fill=${`url(#${uid}-back-root)`}></path>` : nothing}
              <path class="root" d=${paths.root} fill=${`url(#${uid}-root)`}></path>`}
        ${enamel(paths.crown, tooth, uid, t.dir === 1 ? 'shine' : 'shine-low')}
      </g>
      <g class="occlusal" transform=${`translate(${t.x},${t.occlusal.y}) scale(${sx},${t.dir})`}>
        ${biting(tooth.position, t.occlusal.width, t.occlusal.depth, tooth, uid)}
      </g>
      ${numberBadge(tooth, t.x, t.labelY, selected)}
    </g>`;
}

export function renderFrontSvg(layout: FrontLayout, uid: string, h: DentalSvgHandlers): TemplateResult {
  const { upper, lower } = layout.jawPockets;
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
        ${upper ? svg`<path class="pocket" d=${upper} fill=${`url(#${uid}-pocket-upper)`}></path>` : nothing}
        ${lower ? svg`<path class="pocket" d=${lower} fill=${`url(#${uid}-pocket-lower)`}></path>` : nothing}
        ${layout.gingivalMargin
          ? svg`<path class="halo" d=${layout.gingivalMargin}></path><path class="gm" d=${layout.gingivalMargin}></path>`
          : nothing}
        ${layout.probingDepth
          ? svg`<path class="halo" d=${layout.probingDepth}></path><path class="pd" d=${layout.probingDepth}></path>`
          : nothing}
      </g>`}
    </svg>`;
}

/** A jaw from above: the palate or the tongue, then the gum horseshoe in three soft layers. */
function jawShape(j: ArchJaw, uid: string): SVGTemplateResult {
  return svg`
    <g class="jaw ${j.jaw}" aria-hidden="true">
      <path class="mouth" d=${j.inner} fill=${`url(#${uid}-${j.jaw === 'upper' ? 'palate' : 'floor'})`}></path>
      ${j.tongue ? svg`<path class="tongue" d=${j.tongue} fill=${`url(#${uid}-tongue)`}></path>` : nothing}
      ${j.marks ? svg`<path class=${j.jaw === 'upper' ? 'fold' : 'groove'} d=${j.marks}></path>` : nothing}
      ${j.papilla
        ? svg`<ellipse class="papilla" cx=${j.papilla.x} cy=${j.papilla.y} rx=${j.papilla.rx} ry=${j.papilla.ry}></ellipse>`
        : nothing}
      <path class="gum-edge" d=${j.ridge} stroke-width=${j.gumWidth + 3}></path>
      <path class="gum" d=${j.ridge} stroke-width=${j.gumWidth}></path>
      <path class="gum-light" d=${j.ridge} stroke-width=${j.gumWidth * 0.5} filter=${`url(#${uid}-soft)`}></path>
    </g>`;
}

export function renderArchSvg(layout: ArchLayout, uid: string, h: DentalSvgHandlers): TemplateResult {
  return html`
    <svg class="dental arch" viewBox=${`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMidYMid meet"
      role="group" aria-label="Teeth, occlusal view">
      ${defs(uid)}
      ${layout.jaws.map((j) => jawShape(j, uid))}
      ${layout.teeth.map((t) => {
        const { tooth } = t;
        const on = interactive(tooth, h);
        const selected = tooth.id === h.selected;
        const outline = occlusalPaths(tooth.position, t.width, t.depth).outline;
        return svg`
          <g class=${toothClass(tooth, h.selected)} data-tooth=${tooth.id} role="button" tabindex="0"
            aria-label=${a11y(tooth)} aria-pressed=${selected ? 'true' : 'false'}
            @mouseenter=${on.enter} @mouseleave=${on.leave} @click=${on.click} @keydown=${on.key}>
            <g class="occlusal" transform=${`translate(${t.x},${t.y}) rotate(${t.angle}) scale(${t.mirror ? -1 : 1},1)`}>
              <path class="tooth-shadow" d=${outline} transform="scale(1.06)" filter=${`url(#${uid}-drop)`}></path>
              ${biting(tooth.position, t.width, t.depth, tooth, uid)}
            </g>
            ${numberBadge(tooth, t.labelX, t.labelY, selected)}
          </g>`;
      })}
    </svg>`;
}
