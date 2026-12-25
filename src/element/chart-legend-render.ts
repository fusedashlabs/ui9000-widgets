import { html, nothing, svg, type TemplateResult } from 'lit';

import { dsText } from './ds-text.js';

export type ChartLegendSwatch =
  | { kind: 'line'; color: string }
  | { kind: 'swatch'; color: string; opacity?: number }
  | { kind: 'dashed-line'; color: string }
  /** A small circle in a large one: what the size of a mark means. */
  | { kind: 'size'; color: string };

export type ChartLegendEntry = {
  label: string;
  swatch: ChartLegendSwatch;
};

function renderSwatch(swatch: ChartLegendSwatch): TemplateResult {
  if (swatch.kind === 'swatch') {
    const opacity = swatch.opacity ?? 1;
    return html`<span
      class="legend-swatch"
      style="background:${swatch.color};opacity:${opacity}"
    ></span>`;
  }
  if (swatch.kind === 'size') {
    return html`<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke=${swatch.color} aria-hidden="true">
      ${svg`<circle cx="7" cy="7" r="6.5" /><circle cx="7" cy="10.5" r="3" />`}
    </svg>`;
  }
  if (swatch.kind === 'dashed-line') {
    return html`<span
      class="legend-line legend-line--dashed"
      style="--legend-color:${swatch.color}"
    ></span>`;
  }
  return html`<span
    class="legend-line"
    style="--legend-color:${swatch.color}"
  ><span class="legend-dot" style="background:${swatch.color}"></span></span>`;
}

/**
 * HTML legend row above the plot (MCP shell — not SVG).
 *
 * `title` names what the swatches encode ("Severity", "Region"); charts whose
 * legend is self-evident leave it out and the row renders exactly as before.
 */
export function renderChartLegend(
  entries: ChartLegendEntry[],
  title = '',
): TemplateResult | typeof nothing {
  if (!entries.length) return nothing;
  return html`
    <div class="chart-legend" part="legend">
      ${title ? html`<span class="legend-title">${dsText(title, { size: 'sm', weight: 'semibold' })}</span>` : nothing}
      ${entries.map(
        (entry) => html`
          <span class="legend-item">
            ${renderSwatch(entry.swatch)}
            <span class="legend-label">${dsText(entry.label, { size: 'sm' })}</span>
          </span>
        `,
      )}
    </div>
  `;
}

/**
 * FuseDash `legendType="palette"` — Low + sequential swatches + High.
 * Used by Sankey / treemap (and any sequential-ramp chart) in the shell.
 */
export function renderPaletteLegend(
  colors: string[],
): TemplateResult | typeof nothing {
  if (!colors.length) return nothing;
  return html`
    <div class="legend-palette" part="legend">
      ${dsText('Low', { size: 'sm' })}
      <div class="legend-palette-swatches">
        ${colors.map(
          (color) =>
            html`<div
              class="legend-palette-swatch"
              style="background-color:${color}"
            ></div>`,
        )}
      </div>
      ${dsText('High', { size: 'sm' })}
    </div>
  `;
}
