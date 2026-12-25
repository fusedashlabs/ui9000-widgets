import { css, html, type TemplateResult } from 'lit';

/** How much one click on a zoom button zooms. */
export const ZOOM_STEP = 1.4;

/**
 * The zoom buttons at the top right of a drawing, shared by the network graph and the seat map. The host sets
 * `--graph-edge`, `--control-button`, `--control-button-hover`, `--control-icon`, `--toggle-shadow` and
 * `--graph-accent` (the focus ring).
 */
export const zoomControlsStyles = css`
  .zoom-controls {
    position: absolute;
    top: var(--graph-edge);
    right: var(--graph-edge);
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 4px;
    /* Quick taps zoom the drawing again and again; a phone would take two for a double tap and zoom the page. */
    touch-action: manipulation;
  }
  .zoom-button {
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    cursor: pointer;
    background: var(--control-button);
    color: var(--control-icon);
    box-shadow: var(--toggle-shadow);
    transition: background 0.2s ease;
  }
  .zoom-button:hover {
    background: var(--control-button-hover);
  }
  /* The zoom buttons sit over the reset button, which slides out from under the zoom-in one. */
  .zoom-button:not(.reset-button) {
    position: relative;
    z-index: 1;
  }
  /*
   * The reset button's place: no room while hidden (the negative margin takes back the row's
   * gap), a button's width while shown, so what sits left of it moves aside in step.
   * The button keeps to the slot's right edge and slides from 44px right (under zoom-in) to it.
   */
  .reset-slot {
    position: relative;
    width: 0;
    height: 40px;
    margin-left: -4px;
    transition:
      width 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
      margin-left 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .reset-slot[data-shown] {
    width: 40px;
    margin-left: 0;
  }
  .reset-button {
    position: absolute;
    top: 0;
    right: 0;
    opacity: 0;
    transform: translateX(44px);
    transition:
      background 0.2s ease,
      transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
      opacity 0.2s ease;
  }
  [data-shown] > .reset-button {
    opacity: 1;
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .reset-slot,
    .reset-button {
      transition: none;
    }
  }
  .zoom-button:focus-visible {
    outline: 2px solid var(--graph-accent);
    outline-offset: 1px;
  }
`;

const icon = (d: string): TemplateResult => html`<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
  <path d=${d} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

/** Reset, zoom in, zoom out: the contents of a `.zoom-controls` row. */
export function renderZoomButtons(options: {
  /** The view left how the drawing opened: the reset button shows. */
  viewChanged: boolean;
  onReset: () => void;
  onZoom: (factor: number) => void;
}): TemplateResult {
  const { viewChanged, onReset, onZoom } = options;
  // The reset button is always there, so it can slide out from under the zoom-in button and back; inert while hidden.
  return html`<div class="reset-slot" ?data-shown=${viewChanged}>
      <button
        type="button"
        class="zoom-button reset-button"
        aria-label="Reset view"
        title="Reset view"
        ?inert=${!viewChanged}
        aria-hidden=${viewChanged ? 'false' : 'true'}
        @click=${onReset}
      >
        ${icon('M2.2 4.5A5.5 5.5 0 1 1 1.5 7.5M2.2 1.3v3.2h3.2')}
      </button>
    </div>
    <button type="button" class="zoom-button" aria-label="Zoom in" @click=${() => onZoom(ZOOM_STEP)}>
      ${icon('M7 1v12M1 7h12')}
    </button>
    <button type="button" class="zoom-button" aria-label="Zoom out" @click=${() => onZoom(1 / ZOOM_STEP)}>
      ${icon('M1 7h12')}
    </button>`;
}
