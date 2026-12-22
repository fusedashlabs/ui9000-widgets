import { describe, expect, it } from 'vitest';

import { registerAdvancedSankeyChart } from '../index.js';
import { advancedSankeyChartMetadata } from '../index.js';

describe('advanced sankey registration', () => {
  it('defines its tag once and matches its metadata', () => {
    registerAdvancedSankeyChart();
    registerAdvancedSankeyChart();
    expect(customElements.get('ui9000-advanced-sankey-chart')).toBeDefined();
    expect(advancedSankeyChartMetadata.tag).toBe('ui9000-advanced-sankey-chart');
  });
});
