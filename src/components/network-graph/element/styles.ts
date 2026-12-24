import { css } from 'lit';

export const networkGraphStyles = css`
  :host {
    /* How far the controls, the legend, the trends and the connections list sit from the stage's edges. */
    --graph-edge: 8px;
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 320px;
    color: var(--ui9000-color-text, #111827);
    font-family: var(--ui9000-font-family, Inter, sans-serif);
    box-sizing: border-box;
    --panel-card: var(--ui9000-color-surface, #ffffff);
    --panel-sidebar: var(--ui9000-color-surface-muted, #f3f4f6);
    --panel-text: var(--ui9000-color-text, #111827);
    --panel-muted: var(--ui9000-color-text-muted, #6c7584);
    --panel-line: var(--ui9000-color-border, #e5e7eb);
    --panel-grid: var(--ui9000-color-grid, #afb3bb);
    --panel-tab: color-mix(in srgb, var(--panel-text) 6%, transparent);
    --panel-button: var(--panel-line);
    --panel-legend-fill: color-mix(in srgb, var(--panel-muted) 16%, transparent);
    --panel-dock: color-mix(in srgb, var(--panel-sidebar) 75%, transparent);
    --panel-card-shadow: 0 2px 4px 0 #141c2c0f, 0 4px 8px 2px #141c2c0f;
    --panel-topic-shadow: 0 2px 4px 0 #141c2c0f;
    --toggle-track: var(--panel-sidebar);
    --toggle-thumb: var(--panel-card);
    --toggle-text: var(--panel-muted);
    --toggle-text-active: var(--panel-text);
    --toggle-shadow: var(--panel-card-shadow);
    --control-button: var(--panel-card);
    --control-button-hover: var(--panel-sidebar);
    --control-icon: var(--panel-text);
    --control-title: var(--panel-muted);
    --item-title: var(--panel-text);
    --item-sub: var(--panel-muted);
    --item-hover: var(--panel-tab);
    --connections-fade: color-mix(in srgb, var(--panel-card) 75%, transparent);
  }
  .network-stage {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    border-radius: 12px;
    background: var(--panel-card);
    overflow: hidden;
    /* Panning and dragging nodes would otherwise select the labels and panel texts they pass over. */
    -webkit-user-select: none;
    user-select: none;
  }
  .view-toggle {
    position: absolute;
    top: var(--graph-edge);
    left: var(--graph-edge);
    z-index: 3;
    display: inline-flex;
    gap: 2px;
    padding: 2px;
    border-radius: 999px;
    background: var(--toggle-track);
    box-shadow: var(--toggle-shadow);
  }
  .view-toggle[hidden] {
    display: none;
  }
  .view-button {
    border: 0;
    border-radius: 999px;
    padding: 10px 16px;
    font-size: var(--ui9000-font-size-heading);
    line-height: var(--ui9000-line-height-heading);
    font-family: inherit;
    cursor: pointer;
    color: var(--toggle-text);
    background: transparent;
    transition:
      background 0.2s ease,
      color 0.2s ease;
  }
  .view-button[data-active] {
    color: var(--toggle-text-active);
    background: var(--toggle-thumb);
  }
  .view-button:focus-visible {
    outline: 2px solid var(--graph-accent);
    outline-offset: 1px;
  }
  .zoom-controls {
    position: absolute;
    top: var(--graph-edge);
    right: var(--graph-edge);
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .connections-toggle {
    height: 40px;
    margin-right: 4px;
    padding: 0 16px 0 14px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border-radius: 20px;
    cursor: pointer;
    white-space: nowrap;
    background: var(--control-button);
    color: var(--control-icon);
    box-shadow: var(--toggle-shadow);
    font-size: var(--ui9000-font-size-label, 13px);
    transition: background 0.2s ease;
  }
  .connections-toggle:hover {
    background: var(--control-button-hover);
  }
  .connections-toggle:has(input:focus-visible) {
    outline: 2px solid var(--graph-accent);
    outline-offset: 1px;
  }
  /* The box is the shared legend checkbox (legend-check-styles); the ring goes round the whole pill. */
  .connections-toggle.legend-check input:focus-visible {
    outline: none;
  }
  /*
   * With no room for its label, the toggle is a round button with a list icon, filled in the primary
   * colour while the list is on, as the checkbox is. The checkbox stays over it, unseen, for the keyboard and screen readers, and
   * so does the label's text.
   */
  .connections-toggle[data-icon] {
    position: relative;
    width: 40px;
    padding: 0;
    justify-content: center;
    border-radius: 50%;
  }
  .connections-toggle[data-icon] input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
  }
  .connections-toggle[data-icon]:has(input:checked) {
    background: var(--ui9000-color-primary, #473dd9);
    color: #ffffff;
  }
  .connections-toggle[data-icon]:has(input:checked):hover {
    filter: brightness(1.1);
  }
  .connections-toggle-text[data-hidden] {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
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
   * gap), a button's width while shown, so the connections toggle moves aside in step with it.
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
  .fan-overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
    overflow: visible;
  }
  /*
   * The band the list may fill, on the side of the stage away from the selected node. No
   * z-index or transform on it or the box, so the fade (1), the curves (1, later) and the
   * list (2) stack in that order.
   */
  .connections-panel {
    position: absolute;
    top: 64px;
    /* Raised above the legend or the trends panel while one sits under the list (the element glides it). */
    bottom: 64px;
    right: var(--graph-edge);
    /* As wide as its widest row; longer names wrap at the cap. */
    width: max-content;
    max-width: 250px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    pointer-events: none;
  }
  .connections-panel[data-side='left'] {
    right: auto;
    left: var(--graph-edge);
  }
  .connections-box {
    position: relative;
    min-height: 0;
    max-height: 100%;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  /*
   * The graph fades out behind the list, from its inner side to the stage edge: at 50% (2/3 of
   * the 75% fade), and the full 75% while the pointer is over the list.
   */
  .connections-box::before {
    content: '';
    position: absolute;
    inset: -32px calc(-1 * var(--graph-edge)) -32px -96px;
    z-index: 1;
    pointer-events: none;
    opacity: calc(2 / 3);
    transition: opacity 0.45s ease;
    background: linear-gradient(to right, transparent, var(--connections-fade) 96px);
    -webkit-mask-image: linear-gradient(to bottom, transparent, #000 32px, #000 calc(100% - 32px), transparent);
    mask-image: linear-gradient(to bottom, transparent, #000 32px, #000 calc(100% - 32px), transparent);
  }
  .connections-box:hover::before {
    opacity: 1;
  }
  [data-side='left'] .connections-box::before {
    inset: -32px -96px -32px calc(-1 * var(--graph-edge));
    background: linear-gradient(to left, transparent, var(--connections-fade) 96px);
  }
  /*
   * The title and the rows scroll as one, so a scrolled list shows a row more. The scroll area
   * reaches 40px past the box (up, down and toward the graph) so the rings round the dots are not cut.
   */
  .connections-scroll {
    position: relative;
    z-index: 2;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: -40px 0 -40px -40px;
    padding: 40px 0 40px 40px;
    overflow-y: auto;
    pointer-events: auto;
  }
  .connections-title {
    flex: none;
    margin: 0 0 0 26px;
    font-size: var(--ui9000-font-size-heading);
    line-height: var(--ui9000-line-height-heading);
    color: var(--control-title);
  }
  .connections-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /*
   * More rows below: the list fades out over its last 48px (most of it the 40px it reaches past its
   * box), so it reads as scrollable. Scrolled down, it fades as rows leave the top of its box too; at
   * the top nothing fades, so the first ring stays whole. A mask, not a colour laid over the list:
   * nothing else is covered, and it suits any background.
   */
  .connections-scroll[data-more] {
    -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 48px), transparent);
    mask-image: linear-gradient(to bottom, #000 calc(100% - 48px), transparent);
  }
  .connections-scroll[data-scrolled] {
    -webkit-mask-image: linear-gradient(to bottom, transparent 8px, #000 40px);
    mask-image: linear-gradient(to bottom, transparent 8px, #000 40px);
  }
  .connections-scroll[data-scrolled][data-more] {
    -webkit-mask-image: linear-gradient(to bottom, transparent 8px, #000 40px, #000 calc(100% - 48px), transparent);
    mask-image: linear-gradient(to bottom, transparent 8px, #000 40px, #000 calc(100% - 48px), transparent);
  }
  /* On the left the list is mirrored: the dots face the graph, so the curves never cross the names. */
  [data-side='left'] .connections-title {
    margin: 0 26px 0 0;
    text-align: right;
  }
  [data-side='left'] .connections-scroll {
    margin: -40px -40px -40px 0;
    padding: 40px 40px 40px 0;
  }
  [data-side='left'] .connection-button {
    grid-template-columns: 1fr 14px;
    padding: 2px 0 2px 4px;
    text-align: right;
  }
  [data-side='left'] .connection-dot {
    grid-column: 2;
    grid-row: 1;
  }
  [data-side='left'] .connection-text {
    grid-column: 1;
    grid-row: 1;
  }
  .connection-item {
    margin: 0;
  }
  .connection-button {
    width: 100%;
    display: grid;
    grid-template-columns: 14px 1fr;
    align-items: start;
    gap: 12px;
    padding: 2px 4px 2px 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    text-align: left;
    font-family: inherit;
    cursor: pointer;
  }
  /* Also lit while its node is hovered in the graph. */
  .connection-button:hover,
  .connection-button[data-hovered] {
    background: var(--item-hover);
  }
  .connection-button:focus-visible {
    outline: 2px solid var(--graph-accent);
    outline-offset: -2px;
  }
  .connection-text {
    min-width: 0;
  }
  .connection-dot {
    position: relative;
    width: 8px;
    height: 8px;
    margin: 5px 3px 0;
    border-radius: 50%;
    background: var(--graph-accent);
  }
  .connection-dot::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--ring);
    height: var(--ring);
    border: 5px solid color-mix(in srgb, var(--graph-accent) 20%, transparent);
    border-radius: 50%;
    transform: translate(-50%, -50%);
    box-sizing: border-box;
    pointer-events: none;
  }
  .connection-name {
    display: block;
    overflow-wrap: anywhere;
    font-size: var(--ui9000-font-size-label);
    line-height: var(--ui9000-line-height-label);
    color: var(--item-title);
    position: relative;
  }
  .connection-sub {
    display: block;
    font-size: var(--ui9000-font-size-subtitle);
    line-height: var(--ui9000-line-height-subtitle);
    color: var(--item-sub);
  }
  .heatmap-pane {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    padding: 8px 12px 0;
    box-sizing: border-box;
    border-radius: 12px;
    overflow: hidden;
    background: var(--ui9000-color-surface, #ffffff);
  }
  .heatmap-pane[hidden] {
    display: none;
  }
  .heatmap-root {
    flex: 1;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    /* The grid is drawn to the width left by a vertical scrollbar, so the one the open legend's
       room brings in does not push the grid wider than the pane. */
    scrollbar-gutter: stable;
    position: relative;
  }
  /* Room under the rows for the legend over them (set from its height). */
  .heatmap-root::after {
    content: '';
    display: block;
    height: var(--legend-room, 0px);
  }
  .heatmap-fade {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 72px;
    pointer-events: none;
    background: linear-gradient(to bottom, transparent, var(--ui9000-color-surface, #ffffff));
    transition: opacity 0.2s ease;
  }
  .heatmap-fade[data-end] {
    opacity: 0;
  }
  .heatmap-header {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--ui9000-color-surface, #ffffff);
  }
  .heatmap-reveal {
    animation: heatmap-reveal 320ms ease-out both;
  }
  @keyframes heatmap-reveal {
    from {
      opacity: 0;
      transform: translateX(-6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .heatmap-reveal {
      animation: none;
    }
  }
  .chart-root {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: pan-y;
  }
  .chart-root[data-covered] {
    visibility: hidden;
  }
  .empty {
    display: grid;
    place-items: center;
    flex: 1;
    min-height: inherit;
    padding: 8px;
    text-align: center;
    color: var(--ui9000-color-text-muted, #6b7280);
    font-size: var(--ui9000-font-size-empty);
    line-height: var(--ui9000-line-height-empty);
  }

  /* Overlay — same layout as map-chart bubble legend. */
  .graph-legend {
    position: absolute;
    right: var(--graph-edge);
    bottom: var(--graph-edge);
    z-index: 10;
    width: max-content;
    min-width: 200px;
    max-width: calc(100% - 2 * var(--graph-edge));
    max-height: 50%;
    display: flex;
    flex-direction: column;
    padding: 8px 0;
    overflow: hidden;
    box-sizing: border-box;
    background: var(--ui9000-color-surface, #ffffff);
    border: 1px solid var(--ui9000-color-border, #e5e7eb);
    border-radius: 8px;
    box-shadow: var(--panel-card-shadow);
    user-select: none;
    pointer-events: auto;
  }
  /* Narrow widget, folded: a smaller legend leaves more of the graph in view. */
  /* The open details under a narrow graph leave it short: the legend may then reach up to just
     under the zoom buttons (12px down, 40px tall, then 8px), so the node types keep some room. */
  .graph-legend[data-tall] {
    max-height: calc(100% - 76px);
  }
  .graph-legend[data-compact] {
    min-width: 0;
    width: 168px;
  }
  .legend-panel-header {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 12px;
    box-sizing: border-box;
  }
  /* Two sections, each folding on its own under its header: the node types, then the size filter. */
  .legend-section {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  /* The size filter is short: it never shrinks or scrolls, and the node types scroll instead. */
  .legend-section[data-section='size'] {
    flex-shrink: 0;
  }
  .legend-section[data-section='size'] .legend-layers {
    overflow: visible;
  }
  .legend-section + .legend-section {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--ui9000-color-border, #e5e7eb);
  }
  .legend-kicker {
    margin: 0;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    /* Section titles read at the size of the rows under them, in sentence case. */
    font-size: var(--ui9000-font-size-label);
    font-weight: 400;
    line-height: var(--ui9000-line-height-label);
    color: var(--ui9000-color-text, #111827);
  }
  /* The "Legend" title is a button: it folds the whole legend and opens it again as it was. */
  .legend-title {
    padding: 0;
    border: 0;
    background: transparent;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }
  .legend-title:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #473dd9);
    outline-offset: 2px;
    border-radius: 4px;
  }
  .legend-chevron {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    padding: 0;
    border: 0;
    background: transparent
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%238f95a0' stroke-width='1.25'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E")
      center / 16px no-repeat;
    cursor: pointer;
    transition: transform 0.5s;
  }
  .legend-chevron[aria-expanded='false'] {
    transform: rotate(180deg);
  }
  .legend-layers {
    min-height: 0;
    overflow-y: auto;
    overflow-x: visible;
    width: 100%;
  }
  .legend-layer {
    padding: 0 12px 8px;
    width: 100%;
    box-sizing: border-box;
  }
  .legend-caption {
    margin: 0;
    padding: 8px 12px 0;
    font-size: var(--ui9000-font-size-label);
    line-height: var(--ui9000-line-height-label);
    color: var(--ui9000-color-text-muted, #6c7584);
  }
  .legend-types {
    display: flex;
    flex-direction: column;
    padding: 8px 0;
  }
  .legend-type {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
  }
  /* With a checkbox each, the rows show and hide the nodes of their type. */
  label.legend-type {
    cursor: pointer;
  }
  label.legend-type:hover {
    background: var(--item-hover);
  }
  /* The box itself is the shared Fusedash legend checkbox (legend-check-styles). */
  .legend-type input {
    margin-right: 2px;
  }
  .legend-type[data-hidden] .legend-type-dot,
  .legend-type[data-hidden] .legend-type-name {
    opacity: 0.45;
  }
  .legend-type-dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .legend-type-name {
    font-size: var(--ui9000-font-size-label);
    line-height: var(--ui9000-line-height-label);
    color: var(--ui9000-color-text, #111827);
  }
  .legend-scale {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    padding-top: 8px;
  }
  .legend-scale[data-kind='bubbles'] {
    padding-top: 30px;
  }
  .legend-colors {
    display: flex;
    position: relative;
    width: 280px;
    max-width: 100%;
  }
  .legend-colors[data-qualitative]::after {
    content: '';
    position: absolute;
    left: 8px;
    right: 8px;
    top: calc(50% + 1px);
    height: 1px;
    transform: translateY(-50%);
    border-top: 1px dashed var(--panel-muted);
    z-index: 10;
    pointer-events: none;
  }
  .legend-buckets {
    position: relative;
    display: flex;
    width: 100%;
  }
  .legend-bucket {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 12px;
    background-color: var(--panel-legend-fill);
  }
  .legend-bucket[data-qualitative] {
    border-right: 1px solid var(--ui9000-color-border, #e5e7eb);
  }
  .legend-bucket:first-child {
    border-top-left-radius: 8px;
    border-bottom-left-radius: 8px;
  }
  .legend-bucket:last-child {
    border-right: none;
    border-top-right-radius: 8px;
    border-bottom-right-radius: 8px;
  }
  .legend-bucket[data-muted] {
    opacity: 0.3;
  }
  .legend-bucket[data-bubble]::before,
  .legend-bucket[data-bubble]::after {
    content: '';
    position: absolute;
    top: -2px;
    left: 50%;
    transform: translate(-50%, -50%);
    border-radius: 100%;
    -webkit-mask-image: linear-gradient(to bottom, #000 0 50%, transparent 50% 100%);
    mask-image: linear-gradient(to bottom, #000 0 50%, transparent 50% 100%);
    z-index: 1;
  }
  .legend-bucket[data-bubble]::before {
    width: var(--bubble-size, 12px);
    height: var(--bubble-size, 12px);
    background-color: var(--panel-legend-fill);
  }
  .legend-bucket[data-bubble]::after {
    display: none;
    width: var(--inner-size, 0px);
    height: var(--inner-size, 0px);
    border: 1px solid var(--panel-line);
    background: transparent;
  }
  .legend-bucket[data-bubble][data-inner]::after {
    display: block;
  }
  .legend-values {
    display: flex;
    width: 280px;
    max-width: 100%;
    padding-top: 6px;
  }
  .legend-value {
    flex: 1;
    min-width: 0;
    padding-right: 5px;
    font-size: var(--ui9000-font-size-subtitle);
    font-weight: 400;
    line-height: var(--ui9000-line-height-subtitle);
    text-align: center;
    color: var(--ui9000-color-text-muted, #6c7584);
    user-select: none;
  }
  .legend-value:first-child {
    text-align: start;
  }
  .legend-value:last-child {
    text-align: end;
  }
  .legend-range {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 12px;
    z-index: 100;
    pointer-events: none;
  }
  .legend-range-track {
    position: absolute;
    top: 0;
    width: 100%;
    height: 12px;
    cursor: pointer;
    touch-action: none;
    pointer-events: none;
  }
  .legend-thumb {
    position: absolute;
    top: 1px;
    z-index: 2;
    box-sizing: border-box;
    width: 10px;
    height: 10px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--ui9000-color-text, #141c2c);
    box-shadow: 0 0 0 1px inset var(--ui9000-color-surface, #ffffff);
    transform: translateX(-50%);
    cursor: pointer;
    pointer-events: auto;
    touch-action: none;
  }
  .legend-thumb::before {
    content: '';
    position: absolute;
    inset: -4px;
  }
  .legend-thumb:hover,
  .legend-thumb:active {
    border: 2px solid var(--ui9000-color-border, #8f95a0);
    background: var(--ui9000-color-surface, #ffffff);
  }
  .legend-thumb:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #473dd9);
    outline-offset: 2px;
  }
`;
