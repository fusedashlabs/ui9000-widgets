import { css } from 'lit';

export const ganttStyles = css`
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

  .gantt {
    display: flex;
    flex: 1;
    flex-direction: column;
    width: 100%;
    min-height: 0;
    margin-top: 8px;
    font-size: 12px;
  }
  .gantt-head {
    display: flex;
    flex: none;
  }
  .gantt-head svg,
  .gantt-plot {
    display: block;
    flex: none;
  }
  .gantt-body {
    flex: 1;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
  }
  .gantt-inner {
    display: flex;
  }
  .gantt-table {
    flex: none;
    box-sizing: border-box;
  }
  .gantt-row {
    display: grid;
    gap: 8px;
    align-items: center;
    padding: 0 8px;
    box-sizing: border-box;
    transition: opacity 0.15s ease;
  }
  .gantt-head-cell {
    overflow: hidden;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.4px;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .gantt-cell {
    display: flex;
    gap: 4px;
    align-items: center;
    min-width: 0;
    overflow: hidden;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .gantt-clip {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .gantt-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    font-size: 10px;
    font-weight: 600;
    border-radius: 50%;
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
    .gantt *,
    .gantt-row {
      transition: none !important;
    }
  }
`;
