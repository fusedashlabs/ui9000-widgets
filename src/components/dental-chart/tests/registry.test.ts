import { describe, expect, it } from 'vitest';

import { dentalChartMetadata, registerDentalChart } from '../index.js';

describe('dental chart registration', () => {
  it('defines its tag once and matches its metadata', () => {
    registerDentalChart();
    registerDentalChart();
    expect(customElements.get('ui9000-dental-chart')).toBeDefined();
    expect(dentalChartMetadata.tag).toBe('ui9000-dental-chart');
    expect(dentalChartMetadata.chartTypeKeys).toContain('dentalChart');
  });
});
