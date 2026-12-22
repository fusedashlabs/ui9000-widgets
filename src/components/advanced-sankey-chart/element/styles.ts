import { css } from 'lit';

export const advancedSankeyStyles = css`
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

  /* One slot per column, on the same grid the plot lays its nodes on. */
  .columns {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    align-items: start;
    flex-shrink: 0;
    gap: 0;
    margin-bottom: 4px;
  }
  .column {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    padding: 0 12px 0 4px;
  }
  .column:hover .remove,
  .column:focus-within .remove {
    opacity: 1;
  }

  .picker {
    position: relative;
    display: block;
    align-self: stretch;
  }
  .picker select {
    width: 100%;
    appearance: none;
    box-sizing: border-box;
    height: 32px;
    padding: 0 32px 0 14px;
    border: 1px solid var(--ui9000-color-border, #d1d5db);
    border-radius: 999px;
    background: var(--ui9000-color-surface, #fff);
    color: inherit;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    text-overflow: ellipsis;
  }
  .picker::after {
    content: '';
    position: absolute;
    right: 14px;
    top: 12px;
    width: 6px;
    height: 6px;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    transform: rotate(45deg);
    pointer-events: none;
  }

  .filter {
    position: relative;
    display: inline-block;
    margin-top: 6px;
    padding-bottom: 4px;
    font-size: 12px;
    font-weight: 600;
  }
  .filter select {
    appearance: none;
    border: 0;
    padding: 0 14px 0 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .filter::after {
    content: '';
    position: absolute;
    right: 2px;
    top: 4px;
    width: 4px;
    height: 4px;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    transform: rotate(45deg);
    pointer-events: none;
  }
  .rule {
    height: 1px;
    margin: 0 12px 0 4px;
    background: var(--ui9000-color-border, #e5e7eb);
  }

  .add,
  .remove {
    display: inline-grid;
    place-items: center;
    border: 0;
    cursor: pointer;
    font: inherit;
  }
  .add {
    position: absolute;
    top: 4px;
    right: 0;
    width: 24px;
    height: 24px;
    background: transparent;
    color: var(--ui9000-color-primary, #5448ff);
    font-size: 22px;
    line-height: 1;
  }
  /* Out of the flow: hidden until the column is hovered, it must not leave a gap under the filter. */
  .remove {
    position: absolute;
    top: 64px;
    left: 4px;
    z-index: 1;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--ui9000-color-danger, #e5263e);
    color: #fff;
    font-size: 13px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  /* Header and plot share one width, so every picker sits over its column. */
  .plot {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
  }
  .plot.editable {
    padding-right: 28px;
  }

  .chart-root {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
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
