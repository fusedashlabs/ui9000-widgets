import { css } from 'lit';

/**
 * Fusedash legend checkbox, for a `<label class="legend-check">` around an
 * `<input type="checkbox">`: a rounded square, filled with the primary colour and a
 * white tick when checked. Shared by the map chart's layers and the network graph's
 * node types.
 */
export const legendCheckStyles = css`
  .legend-check input {
    appearance: none;
    -webkit-appearance: none;
    flex-shrink: 0;
    width: 17px;
    height: 17px;
    margin: 0;
    border: 1px solid var(--ui9000-color-border, #8f95a0);
    border-radius: 4px;
    background: var(--ui9000-color-surface, #ffffff);
    cursor: pointer;
  }
  .legend-check input:checked {
    border: none;
    background-color: var(--ui9000-color-primary, #473dd9);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' fill='none'%3E%3Cpath d='M1.5 5.2L3.8 7.5 8.5 2.5' stroke='%23fff' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: center;
    background-size: 10px 10px;
  }
  .legend-check input:focus-visible {
    outline: 2px solid var(--ui9000-color-primary, #473dd9);
    outline-offset: 1px;
  }
`;
