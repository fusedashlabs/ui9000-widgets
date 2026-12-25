import { css } from 'lit';

export const parallelCoordinatesStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 220px;
    color: var(--ui9000-color-text, #111827);
    font-family: var(--ui9000-font-family, Inter, sans-serif);
    box-sizing: border-box;
  }
  .chart-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
  }
  /* Horizontal stacks its axes, so with many of them the plot outgrows the frame. */
  .chart-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    position: relative;
    scrollbar-width: thin;
  }
  /*
   * While the plot scrolls, it fades out towards each edge with more beyond it, and an arrow says there is more below.
   * The plot itself fades, not a layer over it: in a dashboard the card has no surface of its own to fade to.
   */
  .chart-scroll[data-scrolls] {
    --fade: linear-gradient(
      to bottom,
      transparent,
      #000 var(--fade-above, 0px),
      #000 calc(100% - var(--fade-below, 0px)),
      transparent
    );
    -webkit-mask-image: var(--fade);
    mask-image: var(--fade);
  }
  .scroll-more {
    position: absolute;
    bottom: 6px;
    left: calc(50% - 5px);
    width: 9px;
    height: 9px;
    border: solid var(--ui9000-color-text, #111827);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
    opacity: 0;
    transition: opacity 0.2s ease;
    pointer-events: none;
  }
  .chart-scroll[data-more-below] + .scroll-more {
    opacity: 1;
  }
  .chart-scroll[data-orientation='vertical'] {
    overflow-y: hidden;
  }
  .chart-root {
    width: 100%;
    min-height: inherit;
  }
  .tooltip {
    position: absolute;
    pointer-events: none;
    z-index: 2;
    padding: 6px 10px;
    border-radius: 6px;
    font-size: 12px;
    line-height: 1.35;
    background: var(--ui9000-color-text, #111827);
    color: #fff;
    box-shadow: 0 4px 12px rgb(0 0 0 / 18%);
    transform: translate(-50%, calc(-100% - 10px));
    white-space: nowrap;
  }
  .tooltip .name {
    font-weight: 600;
  }
  .tooltip .row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .tooltip .row.is-active {
    font-weight: 600;
  }
  .empty {
    display: grid;
    place-items: center;
    height: 100%;
    min-height: inherit;
    color: var(--ui9000-color-text-muted, #6b7280);
    font-size: 0.875rem;
  }
`;
