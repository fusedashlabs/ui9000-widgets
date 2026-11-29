import { css } from 'lit';

export const chordNetworkStyles = css`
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

  @media (prefers-reduced-motion: reduce) {
    .chart-root svg * {
      transition: none !important;
    }
  }
`;
