import { css } from 'lit';

export const heatStripStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 260px;
    color: var(--ui9000-color-text, #111827);
    font-family: var(--ui9000-font-family, Inter, sans-serif);
    box-sizing: border-box;
  }

  .chart-root {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    width: 100%;
  }

  .heat-strip {
    display: flex;
    flex: 1;
    flex-direction: column;
    width: 100%;
    min-height: 0;
  }

  /* The key (or the focused row in its place) at the left, the sort buttons at the right. */
  .hs-top {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 6px 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 22px;
    margin-top: 8px;
    font-size: 11px;
  }
  /*
   * The key and the focus line in one cell: whichever is shown, the row keeps the height of the taller. The cell
   * asks for the key's width on one line, so the sort buttons move to a line of their own as soon as they no
   * longer fit beside it; the key wraps only when it does not fit the whole width either.
   */
  .hs-lead {
    display: grid;
    flex: 1 1 auto;
    align-items: center;
    min-width: 0;
  }
  .hs-lead > * {
    grid-area: 1 / 1;
  }
  /*
   * The focus line fills the cell without asking for width of its own, so hovering a row with a long name never
   * moves the sort buttons between lines.
   */
  .hs-lead > .hs-focus {
    width: 0;
    min-width: 100%;
  }
  .hs-key,
  .hs-focus {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: center;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }
  .hs-focus {
    gap: 4px 12px;
  }
  .hs-key strong,
  .hs-focus strong {
    font-weight: 600;
    color: var(--ui9000-color-text, #111827);
  }
  .hs-key-item {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    white-space: nowrap;
  }
  .hs-key-swatch {
    display: inline-block;
    width: 14px;
    height: 10px;
    border-radius: 2px;
  }

  /* On a very narrow chart the buttons shorten their labels rather than run past the edge. */
  .hs-sort {
    display: flex;
    flex: 0 1 auto;
    /* at the right, on the key's line or under it */
    margin-left: auto;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    padding: 2px;
    border: 1px solid;
    border-radius: 999px;
  }
  .hs-sort button {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 2px 9px;
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    border: 0;
    border-radius: 999px;
  }
  .hs-sort button:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #473dd9);
  }

  .hs-body {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    width: 100%;
    min-height: 0;
    margin-top: 6px;
  }
  .hs-body svg {
    display: block;
    flex: none;
  }
  /* The rows scroll when there are more than fit; the value axis stays on top. */
  .hs-scroll {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: thin;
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
