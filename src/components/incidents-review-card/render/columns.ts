import { html, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';

import type {
  IncidentsReviewCount,
  IncidentsReviewFilter,
  IncidentsReviewModel,
  IncidentsReviewTotal,
} from '../lib/index.js';

/**
 * State columns share the width two to one against the total, as in the Figma
 * card (114 / 114 / 59 px). The total never shrinks below its own number.
 */
export function columnTemplate(model: Pick<IncidentsReviewModel, 'counts' | 'total'>): string {
  const states = model.counts.map(() => 'minmax(0, 2fr)');
  if (model.total) states.push(states.length ? 'minmax(max-content, 1fr)' : 'minmax(0, 1fr)');
  return states.join(' ');
}

/** The scope of the counts. A distance draws the scale mark under its label. */
export function renderFilter(filter: IncidentsReviewFilter) {
  return html`<p class="filter ${filter.scale ? 'scale' : ''}" data-m="rise" data-m-slot="0" data-m-d="130">
    <span class="sr-only">Filter: </span>${filter.label}
  </p>`;
}

/**
 * Entrance (ms): the columns rise in a wave left to right, each count counting up as it arrives;
 * then the lifecycle track fills segment by segment and the total's ticks fade in.
 * Every tag shares one stagger slot, so `data-m-d` alone sets when it starts.
 */
export const COLUMN_MOTION = { first: 170, step: 70, spread: 280, count: 60, track: 560, trackStep: 90, ticks: 900 } as const;

function columnAt(index: number, columns: number): number {
  const step = columns > 1 ? Math.min(COLUMN_MOTION.step, COLUMN_MOTION.spread / (columns - 1)) : 0;
  return COLUMN_MOTION.first + index * step;
}

/** Compact counts keep every digit for assistive text. */
function renderValue(item: { display: string; full: string }, at: number, key: string) {
  const d = at + COLUMN_MOTION.count;
  if (item.display === item.full) {
    return html`<span class="value" data-m="value" data-m-slot="0" data-m-d=${d} data-m-key=${key}>${item.display}</span>`;
  }
  return html`<span
      class="value"
      title=${item.full}
      aria-hidden="true"
      data-m="value"
      data-m-slot="0"
      data-m-d=${d}
      data-m-key=${key}
    >${item.display}</span>
    <span class="sr-only">${item.full}</span>`;
}

function renderCount(count: IncidentsReviewCount, at: number) {
  return html`<li class="count ${count.tone}" data-m="rise" data-m-slot="0" data-m-d=${at}>
    ${renderValue(count, at, count.label)}
    <span class="label"
      ><span class="dot" aria-hidden="true"></span><span class="label-text" title=${count.label}>${count.label}</span></span
    >
  </li>`;
}

function renderTotal(total: IncidentsReviewTotal, at: number) {
  return html`<li class="count total" data-m="rise" data-m-slot="0" data-m-d=${at}>
    ${renderValue(total, at, 'total')}
    <span class="label"><span class="label-text" title=${total.label}>${total.label}</span></span>
  </li>`;
}

/**
 * Segment weights: each state's count, so 14 reads clearly shorter than 89.
 * A text count weighs nothing and keeps the minimum width; all zero → equal.
 */
export function trackWeights(counts: readonly Pick<IncidentsReviewCount, 'value'>[]): number[] {
  const weights = counts.map((count) => Math.max(0, count.value ?? 0));
  return weights.some((weight) => weight > 0) ? weights : counts.map(() => 1);
}

/**
 * The lifecycle track under the numbers. The state segments share the state
 * columns in proportion to their counts; the total keeps its grey ticks under
 * its own column. The counts need not sum to the total, so the segments are
 * shares of the states, not of the total.
 */
function renderTrack(model: IncidentsReviewModel) {
  const weights = trackWeights(model.counts);
  return html`<div
      class="stages"
      aria-hidden="true"
      style=${styleMap({ gridColumn: `1 / span ${model.counts.length}` })}
    >
      ${model.counts.map(
        (count, i) => html`<span
          class="seg ${count.tone}"
          style=${styleMap({ flexGrow: String(weights[i]) })}
          data-m="meter"
          data-m-slot="0"
          data-m-d=${COLUMN_MOTION.track + i * COLUMN_MOTION.trackStep}
          data-m-dur="620"
          data-m-key=${count.label}
        ></span>`,
      )}
    </div>
    ${model.total
      ? html`<span class="ticks" aria-hidden="true" data-m="fade" data-m-slot="0" data-m-d=${COLUMN_MOTION.ticks}></span>`
      : nothing}`;
}

/** One column per state and one for the total, then the track when incidents have a lifecycle. */
export function renderColumns(model: IncidentsReviewModel) {
  const { counts, total, track } = model;
  const columns = counts.length + (total ? 1 : 0);
  return html`<div
    class="columns"
    data-states=${counts.length}
    style=${styleMap({ gridTemplateColumns: columnTemplate(model) })}
  >
    <ul class="numbers" role="list">
      ${counts.map((count, i) => renderCount(count, columnAt(i, columns)))}
      ${total ? renderTotal(total, columnAt(counts.length, columns)) : nothing}
    </ul>
    ${track ? renderTrack(model) : nothing}
  </div>`;
}
