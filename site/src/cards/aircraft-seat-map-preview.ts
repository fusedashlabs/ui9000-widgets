/** The seat map on its Introduction card: the plane alone, with the docs page's own sample data. */
import { html } from 'lit';

import { airbus } from '../charts/data/aircraft-seat-map.js';
import { registerAircraftSeatMap } from '../../../src/components/aircraft-seat-map/element/ui9000-aircraft-seat-map.js';

registerAircraftSeatMap();

export default {
  title: 'Industry/Aircraft seat map',
  render: () => html`<ui9000-aircraft-seat-map
    data=${JSON.stringify(airbus)}
    show-legend="false"
    show-zoom="false"
    selectable="false"
  ></ui9000-aircraft-seat-map>`,
};

export const Default = {};
