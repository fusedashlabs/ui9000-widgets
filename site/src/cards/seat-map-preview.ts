/** The seat map on its Introduction card: the plane alone, with the docs page's own sample data. */
import { html } from 'lit';

import { airbus } from '../charts/data/seat-map.js';
import { registerSeatMap } from '../../../src/components/seat-map/element/ui9000-seat-map.js';

registerSeatMap();

export default {
  title: 'Industry/Seat map',
  render: () => html`<ui9000-seat-map
    data=${JSON.stringify(airbus)}
    show-legend="false"
    show-zoom="false"
    selectable="false"
  ></ui9000-seat-map>`,
};

export const Default = {};
