import { css } from 'lit';

export const arcDiagramStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 300px;
    color: var(--ui9000-color-text, #111827);
    font-family: var(--ui9000-font-family, Inter, sans-serif);
    box-sizing: border-box;
  }

  /* The focus readout on the left, the span filter and the view switch on the right. One line: the plot under it
     must not change height while the readout does. */
  .arc-toolbar {
    display: flex;
    flex: none;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    min-height: 24px;
    margin-bottom: 6px;
    font-size: 12px;
    color: var(--ui9000-color-text-muted, #6b7280);
    white-space: nowrap;
  }

  .arc-readout {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .arc-readout b {
    font-weight: 600;
    color: var(--ui9000-color-text, #111827);
  }

  .arc-controls {
    display: flex;
    flex: none;
    gap: 14px;
    align-items: center;
  }

  .arc-span {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .arc-span span {
    min-width: 58px;
  }

  .arc-span input {
    width: 110px;
    margin: 0;
    accent-color: var(--ui9000-color-primary, #2563eb);
  }

  .arc-segment {
    display: flex;
    padding: 2px;
    border: 1px solid var(--ui9000-color-border, #e5e7eb);
    border-radius: 999px;
  }

  .arc-segment button {
    padding: 2px 10px;
    font: inherit;
    font-size: 11px;
    color: var(--ui9000-color-text-muted, #6b7280);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 999px;
  }

  .arc-segment button[aria-checked='true'] {
    color: var(--ui9000-color-text, #111827);
    background: var(--ui9000-color-surface-muted, #f3f4f6);
  }

  .arc-segment button:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #2563eb);
    outline-offset: 1px;
  }

  .chart-root {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    overflow: hidden;
  }

  /* Total, upward count and the group table, in the corner the arcs leave free. */
  .arc-headline {
    position: absolute;
    top: 0;
    z-index: 1;
    pointer-events: none;
  }

  .arc-headline.at-left {
    left: 4px;
    text-align: left;
  }

  .arc-headline.at-right {
    right: 4px;
    text-align: right;
  }

  .arc-headline > strong {
    display: block;
    font-size: 26px;
    font-weight: 300;
    line-height: 1;
    color: var(--ui9000-color-text, #111827);
    font-variant-numeric: tabular-nums;
  }

  .arc-headline > span {
    display: block;
    margin-top: 4px;
    font-size: 11px;
    color: var(--ui9000-color-text-muted, #6b7280);
  }

  .arc-up {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
    font-size: 11px;
    color: var(--ui9000-color-text-muted, #6b7280);
  }

  .arc-up i {
    width: 14px;
    height: 7px;
    border: 1.5px solid;
    border-bottom: 0;
    border-radius: 8px 8px 0 0;
  }

  .arc-table {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 190px;
    margin-top: 10px;
    font-size: 11px;
    color: var(--ui9000-color-text-muted, #6b7280);
    text-align: left;
  }

  .arc-headline.at-right .arc-table {
    margin-left: auto;
  }

  .arc-table:empty {
    display: none;
  }

  .arc-table b {
    margin-bottom: 2px;
    font-weight: 600;
    color: var(--ui9000-color-text, #111827);
  }

  .arc-table-row {
    display: grid;
    grid-template-columns: 64px 1fr 40px;
    gap: 6px;
    align-items: center;
  }

  .arc-table-row em {
    font-style: normal;
    color: var(--ui9000-color-text, #111827);
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .arc-table-bar {
    height: 5px;
    overflow: hidden;
    background: var(--ui9000-color-border, #e5e7eb);
    border-radius: 3px;
  }

  .arc-table-bar i {
    display: block;
    height: 100%;
    border-radius: 3px;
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

  @media (prefers-reduced-motion: reduce) {
    .chart-root svg * {
      transition: none !important;
    }
  }
`;
