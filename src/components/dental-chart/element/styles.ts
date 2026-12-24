import { css, unsafeCSS } from 'lit';

import { DENTAL_COLORS } from '../render/svg.js';

const c = (value: string) => unsafeCSS(value);

export const dentalChartStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 320px;
    color: var(--ui9000-color-text, #111827);
    font-family: var(--ui9000-font-family, Inter, sans-serif);
    box-sizing: border-box;
  }

  /* View switch on the left, legend on the right (Figma 4236:48531). */
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    flex-shrink: 0;
    margin-bottom: 8px;
  }
  .views {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--ui9000-color-border, #e5e7eb);
    border-radius: 8px;
    background: var(--ui9000-color-surface, #fff);
  }
  .view {
    height: 26px;
    padding: 0 12px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ui9000-color-text-muted, #6b7280);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }
  .view.on {
    background: var(--ui9000-color-primary, #5448ff);
    color: #fff;
  }
  .view:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #5448ff);
    outline-offset: 1px;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    margin-left: auto;
    color: var(--ui9000-color-text-muted, #6b7280);
    font-size: 11px;
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .line {
    width: 14px;
    height: 2px;
    border-radius: 1px;
  }
  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
  .swatch.dashed {
    box-sizing: border-box;
    border: 1px dashed currentColor;
  }

  .plot {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
  }
  .plot svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .tooth {
    cursor: pointer;
    outline: none;
  }
  .crown,
  .root,
  .implant,
  .implant-head {
    stroke: ${c(DENTAL_COLORS.outline)};
    stroke-width: 0.6;
    vector-effect: non-scaling-stroke;
  }
  .root.back {
    stroke: none;
  }
  .jaw path,
  .jaw ellipse {
    pointer-events: none;
  }
  .gum-edge,
  .gum,
  .gum-light {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .gum-edge {
    stroke: ${c(DENTAL_COLORS.gumEdge)};
  }
  .gum {
    stroke: ${c(DENTAL_COLORS.gum)};
  }
  .gum-light {
    stroke: ${c(DENTAL_COLORS.gumLight)};
    stroke-opacity: 0.75;
  }
  .mouth,
  .tongue {
    stroke: none;
  }
  .fold,
  .groove {
    fill: none;
    stroke: ${c(DENTAL_COLORS.palateFold)};
    stroke-opacity: 0.55;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .groove {
    stroke-width: 1.5;
    stroke-opacity: 0.45;
  }
  .papilla {
    fill: ${c(DENTAL_COLORS.gum)};
    stroke: none;
  }
  .tooth-shadow {
    fill: ${c(DENTAL_COLORS.shadow)};
    fill-opacity: 0.28;
    stroke: none;
    pointer-events: none;
  }
  .tooth.missing .tooth-shadow,
  .tooth.missing .cusp {
    display: none;
  }
  .gloss,
  .cusp,
  .pit {
    stroke: none;
    pointer-events: none;
  }
  .threads {
    fill: none;
    stroke: ${c(DENTAL_COLORS.implantShade)};
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .fissure {
    fill: none;
    stroke: ${c(DENTAL_COLORS.groove)};
    stroke-opacity: 0.38;
    stroke-width: 1.1;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .fissure-shade {
    fill: none;
    stroke: ${c(DENTAL_COLORS.groove)};
    stroke-opacity: 0.45;
    stroke-width: 2.6;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
  .tooth.missing .fissure-shade {
    display: none;
  }
  .tooth.has-status .crown {
    stroke: rgba(0, 0, 0, 0.12);
  }
  .tooth.missing .crown,
  .tooth.missing .root {
    fill: none;
    stroke: var(--ui9000-color-text-muted, #9ca3af);
    stroke-dasharray: 3 3;
    opacity: 0.55;
  }
  .tooth.missing .gloss,
  .tooth.missing .pit,
  .tooth.missing .fissure,
  .tooth.missing .root.back {
    display: none;
  }
  .tooth:hover .crown,
  .tooth:hover .root {
    filter: brightness(0.97);
  }
  .tooth.selected .crown,
  .tooth.selected .root:not(.back),
  .tooth.selected .implant,
  .tooth:focus-visible .crown,
  .tooth:focus-visible .root:not(.back) {
    stroke: var(--ui9000-color-primary, #5448ff);
    stroke-width: 2;
  }

  .num {
    fill: var(--ui9000-color-text-muted, #6b7280);
    font-size: 11px;
    font-weight: 500;
  }
  .num.tinted {
    fill: var(--ui9000-color-text, #111827);
  }
  .num.on {
    fill: #fff;
  }
  .group {
    fill: var(--ui9000-color-text, #111827);
    font-size: 11px;
    font-weight: 500;
  }

  .perio {
    pointer-events: none;
  }
  .pocket {
    fill-opacity: 0.85;
    stroke: none;
    mix-blend-mode: multiply;
  }
  .halo {
    fill: none;
    stroke: #fff;
    stroke-opacity: 0.9;
    stroke-width: 3.5;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .gm,
  .pd {
    fill: none;
    stroke-width: 1.5;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .gm {
    stroke: ${c(DENTAL_COLORS.gingivalMargin)};
  }
  .pd {
    stroke: ${c(DENTAL_COLORS.probingDepth)};
  }

  .empty {
    display: grid;
    place-items: center;
    flex: 1 1 auto;
    padding: 20px;
    text-align: center;
    color: var(--ui9000-color-text-muted, #6b7280);
    font-size: 0.875rem;
  }
`;
