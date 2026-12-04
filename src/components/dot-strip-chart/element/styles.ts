import { css } from 'lit';

export const dotStripStyles = css`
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

  .dot-strip {
    display: flex;
    flex: 1;
    flex-direction: column;
    width: 100%;
    min-height: 0;
  }

  .ds-top {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
    font-size: 12px;
  }
  /* The chip's line, where the summary sits when there is no header to hold it. */
  .ds-lead {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: center;
    min-width: 0;
  }
  /*
   * In the header the summary takes the line under the title. No gap above it: title and summary together are no
   * taller than the menu button beside them, so the header keeps its height.
   */
  .widget-header-main:has(> .widget-aside .ds-summary-header) {
    row-gap: 0;
  }
  .widget-header-main > .widget-aside:has(.ds-summary-header) {
    flex-basis: 100%;
    justify-content: flex-start;
  }
  .ds-summary {
    font-size: 12px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: center;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }
  .ds-summary strong {
    font-weight: 600;
  }
  .ds-stat {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    white-space: nowrap;
  }
  /* Every period's value in one cell, only the shown one visible: the slot keeps the width of the widest. */
  .ds-slot {
    display: inline-grid;
  }
  .ds-slot > .ds-stat {
    grid-area: 1 / 1;
    visibility: hidden;
  }
  .ds-slot > .ds-stat.is-shown {
    visibility: visible;
  }
  .ds-swatch {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 3px;
  }
  .ds-line-swatch {
    flex: none;
    width: 14px;
    height: 2px;
    border-radius: 1px;
  }
  .ds-chip {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 2px 4px 2px 8px;
    border-radius: 999px;
  }
  .ds-chip-close {
    padding: 0 4px;
    font: inherit;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    background: transparent;
    border: 0;
  }
  .ds-chip-close:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #473dd9);
  }

  .ds-key {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 3px;
  }
  .ds-key-row {
    display: flex;
    gap: 2px;
  }
  .ds-key-cell {
    width: 18px;
    height: 10px;
    border-radius: 2px;
  }
  .ds-key-labels {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
  }

  .ds-body {
    position: relative;
    flex: 1;
    width: 100%;
    min-height: 0;
    margin-top: 6px;
    overflow: hidden;
  }
  .ds-body svg {
    display: block;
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
