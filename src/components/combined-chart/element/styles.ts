import { css } from 'lit';

import { lineChartStyles } from '../../line-chart/element/styles.js';

export const combinedChartStyles = [
  lineChartStyles,
  css`
    .note {
      padding: 0 4px 4px;
      color: var(--ui9000-color-text-muted, #6c7584);
    }
  `,
];
