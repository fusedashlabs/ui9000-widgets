import { css } from 'lit';

/** The `--sm-*` colours and `--graph-accent` come from `seatMapPalette`, set on the shell. */
export const seatMapStyles = css`
  :host {
    /* As tall as the plane needs, or as the page sets. A grid, so a max-height shrinks the plane too, not just the box. */
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    width: 100%;
    height: 100%;
    /* The shared zoom buttons, as the network graph sets them. */
    --graph-edge: 8px;
    --control-button: var(--ui9000-color-surface, #ffffff);
    --control-button-hover: var(--ui9000-color-surface-muted, #f3f4f6);
    --control-icon: var(--ui9000-color-text, #111827);
    --toggle-shadow: 0 2px 4px 0 #141c2c0f, 0 4px 8px 2px #141c2c0f;
  }

  /* A long subtitle takes a second line: cut short, it would hide the counts after it. */
  .widget-heading > .widget-subtitle {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .widget-body {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    /* The zoomed plane fills the whole body; clip, as focusing a seat could scroll a hidden overflow. */
    overflow: clip;
    /* Quick taps on the buttons or the legend are taps, not a phone's double tap that zooms the page. */
    touch-action: manipulation;
    container-type: inline-size;
  }

  .plane {
    display: block;
    flex: 0 1 auto;
    box-sizing: border-box;
    width: 100%;
    max-height: 100%;
    min-height: 0;
    /* Room for a legend underneath: the whole plane stays above it, a zoomed one runs on behind it. */
    padding-bottom: var(--legend-space, 0px);
    overflow: visible;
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
  .room-mark { fill: var(--sm-floor); }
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
  .restricted .seat-base { fill: var(--sm-booked); }
  .booked .seat-back,
  .restricted .seat-back { fill: var(--sm-booked-back); }
  /* Kept empty: the outline of a seat. Transparent, not none, so the pointer finds the middle of it too. */
  .keptEmpty .seat-base { fill: transparent; stroke: var(--sm-arm); }
  .keptEmpty .seat-back,
  .keptEmpty .seat-arm { fill: var(--sm-arm); opacity: 0.5; }
  .seat-dash { fill: none; stroke: var(--sm-ink); stroke-width: 1.5; stroke-linecap: round; }
  .seat-mark { fill: none; stroke: var(--sm-ink); stroke-width: 0.9; stroke-linecap: round; stroke-linejoin: round; }
  .available .seat-mark { stroke: var(--sm-available-back); }
  .selected .seat-mark { stroke: var(--sm-selected-back); }
  .selected .seat-base { fill: var(--sm-selected); }
  .selected .seat-back { fill: var(--sm-selected-back); }
  .plane .seat:hover .seat-base { stroke: var(--sm-line); stroke-width: 1; }
  .selectable .plane .seat { cursor: pointer; }
  .selectable .plane .booked,
  .selectable .plane .restricted,
  .selectable .plane .keptEmpty,
  .full .plane .available { cursor: not-allowed; }
  .plane .seat:focus { outline: none; }
  .plane .seat:focus-visible .seat-base { stroke: var(--sm-focus); stroke-width: 1.5; }

  /* In the corner beside the tail; under the plane when it would cover the wing there. */
  .legend {
    position: relative;
    box-sizing: border-box;
    flex: none;
    align-self: flex-start;
    margin-top: calc(12px - var(--legend-space, 0px));
    /* Wider on the right as the widget gets wider. */
    --legend-end: clamp(20px, 5cqi, 56px);
    padding: 12px var(--legend-end) 12px 12px;
    border: 1px solid var(--ui9000-color-border, #e5e7eb);
    border-radius: 8px;
    background: var(--ui9000-color-surface, #ffffff);
    color: var(--ui9000-color-text-muted, #6c7584);
    font-size: 12px;
    line-height: 16px;
  }

  .legend.beside { position: absolute; bottom: 0; left: 0; margin: 0; }
  .legend ul { margin: 0; padding: 0; list-style: none; }
  /* Titles the whole box, so it stands further off than "Seats" does from its list. The whole top row folds the box. */
  #legend-plane {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    box-sizing: border-box;
    width: calc(100% + 12px + var(--legend-end));
    margin: -12px calc(-1 * var(--legend-end)) 0 -12px;
    /* The arrow has 4px of its own space, so it ends as far in as the title starts. */
    padding: 12px 8px 4px 12px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  #legend-plane:hover { color: var(--ui9000-color-text, #111827); }
  #legend-plane:focus-visible { outline: 1.5px solid var(--sm-focus); outline-offset: -3px; }
  .legend.folded { padding: 0; }
  /* Under the plane, at the end of the open legend's room: up by its own height, a 16px line, padding and border. */
  .legend.folded:not(.beside) { margin-top: -34px; }
  .folded #legend-plane { width: auto; margin: 0; padding: 8px 8px 8px 12px; }

  /* Shows while the pointer is over the legend; always once folded, on a touch screen and in a narrow card. */
  .fold-arrow {
    flex: none;
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.25;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .legend:hover .fold-arrow,
  #legend-plane:focus-visible .fold-arrow,
  .folded .fold-arrow { opacity: 1; }
  .folded .fold-arrow { transform: rotate(180deg); }
  @media (hover: none), (any-pointer: coarse) {
    .fold-arrow { opacity: 1; }
  }
  @container (max-width: 480px) {
    .fold-arrow { opacity: 1; }
  }
  .legend ul + div { margin-top: 10px; }
  .legend li { display: flex; align-items: center; gap: 6px; margin-top: 4px; }
  .legend li svg { width: 16px; height: 16px; flex: none; }
`;
