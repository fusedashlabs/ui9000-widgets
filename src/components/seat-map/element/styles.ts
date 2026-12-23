import { css } from 'lit';

/** The `--sm-*` colours and `--graph-accent` come from `seatMapPalette`, set on the shell. */
export const seatMapStyles = css`
  :host {
    display: block;
    width: 100%;
    height: 100%;
    /* The shared zoom buttons, as the network graph sets them. */
    --graph-edge: 8px;
    --control-button: var(--ui9000-color-surface, #ffffff);
    --control-button-hover: var(--ui9000-color-surface-muted, #f3f4f6);
    --control-icon: var(--ui9000-color-text, #111827);
    --toggle-shadow: 0 2px 4px 0 #141c2c0f, 0 4px 8px 2px #141c2c0f;
  }

  .widget-body {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    container-type: inline-size;
  }

  .plane {
    display: block;
    flex: 0 1 auto;
    width: 100%;
    max-height: 100%;
    min-height: 0;
    font-family: inherit;
    /* Dragging would otherwise select the row numbers it passes over. */
    -webkit-user-select: none;
    user-select: none;
  }

  /* One finger scrolls the page until the map is zoomed; then it pans. */
  .plane { touch-action: pan-x pan-y; }
  .zoomed .plane { cursor: grab; touch-action: none; }
  .zoomed .plane:active { cursor: grabbing; }

  .panel { fill: var(--sm-panel); }
  .body { fill: var(--sm-body); }
  .cowl { fill: var(--sm-cowl); }
  .line { stroke: var(--sm-line); stroke-width: 0.5; }
  .line:not(.panel, .body) { fill: none; }
  .floor { fill: var(--sm-floor); stroke: var(--sm-floor-line); }
  .divider { fill: var(--sm-divider); }
  .lavatory { fill: var(--sm-lavatory); }
  .galley { fill: var(--sm-galley); }
  .exit { fill: var(--sm-exit); stroke: var(--sm-exit-line); stroke-width: 0.5; }
  .exit-arrow { fill: var(--sm-exit-arrow); }
  .exit-line { stroke: var(--sm-exit-line); stroke-dasharray: 2 2; opacity: 0.4; }

  .letter,
  .row-number {
    fill: var(--sm-ink);
    font-size: 8px;
    text-anchor: middle;
  }

  .row-number { fill: var(--sm-number); }

  .seat-base { stroke: var(--sm-floor); stroke-width: 0.5; }
  .seat-arm { fill: var(--sm-arm); }
  .available .seat-base { fill: var(--sm-available); }
  .available .seat-back { fill: var(--sm-available-back); }
  .booked .seat-base,
  .unavailable .seat-base { fill: var(--sm-booked); }
  .booked .seat-back,
  .unavailable .seat-back { fill: var(--sm-booked-back); }
  .seat-cross { fill: none; stroke: var(--sm-ink); stroke-width: 1.25; stroke-linecap: round; }
  .selected .seat-base { fill: var(--sm-selected); }
  .selected .seat-back { fill: var(--sm-selected-back); }
  .plane .seat:hover .seat-base { stroke: var(--sm-line); stroke-width: 1; }
  .selectable .plane .seat { cursor: pointer; }
  .selectable .plane .booked,
  .selectable .plane .unavailable,
  .full .plane .available { cursor: not-allowed; }
  .plane .seat:focus { outline: none; }
  .plane .seat:focus-visible .seat-base { stroke: var(--sm-focus); stroke-width: 1.5; }

  /* In the corner beside the tail; under the plane when it would cover the wing there. */
  .legend {
    box-sizing: border-box;
    flex: none;
    align-self: flex-start;
    margin-top: 12px;
    /* Wider on the right as the widget gets wider. */
    padding: 12px clamp(20px, 5cqi, 56px) 12px 12px;
    border: 1px solid var(--ui9000-color-border, #e5e7eb);
    border-radius: 8px;
    background: var(--ui9000-color-surface, #ffffff);
    color: var(--ui9000-color-text-muted, #6c7584);
    font-size: 12px;
    line-height: 16px;
  }

  .legend.beside { position: absolute; bottom: 0; left: 0; margin: 0; }
  .legend ul { margin: 0; padding: 0; list-style: none; }
  /* Titles the whole box, so it stands further off than "Seats" does from its list. */
  #legend-plane { margin-bottom: 8px; }
  .legend ul + div { margin-top: 10px; }
  .legend li { display: flex; align-items: center; gap: 6px; margin-top: 4px; }
  .legend li svg { width: 16px; height: 16px; flex: none; }
`;
