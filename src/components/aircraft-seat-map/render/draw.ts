import { nothing, svg } from 'lit';

import {
  GALLEY_ICON,
  LAVATORY_ICON,
  placeParts,
  roomsAcross,
  SEAT_WIDTH,
  type AircraftSeatMapModel,
  type SeatMapRow,
  type SeatMapSeat,
  type SeatStatus,
} from '../lib/index.js';
import type { SeatMapDoor, SeatMapRoom, SeatMapRoomSlot, SeatMapShape } from '../lib/types.js';
import { engineStep } from '../../../motion/tag.js';
import { DUR, STAGGER } from '../../../motion/tokens.js';

const shapes = (list: SeatMapShape[], place: (d: string) => string = (d) => d) =>
  list.map(({ className, d }) => svg`<path class=${className} d=${place(d)}></path>`);

const down = (y: number) => (y ? `translate(0 ${y})` : nothing);

/** A person in a wheelchair, in one stroke, as wide as the seat between its armrests. */
export const accessibleMark = svg`<path class="seat-mark" d="M4.4 1.95a.45.45 0 1 0 .9 0a.45.45 0 1 0-.9 0M4.85 3.6v2.75h2.5l1.15 2.3M4.85 4.7h2.1M3.65 5.15a2.15 2.15 0 1 0 2.9 2.75"></path>`;

/** One seat, 12 x 13.5: the seat, its backrest and two armrests. Also drawn in the legend. */
export const seatShape = (status: SeatStatus, accessible = false) => svg`
  <rect class="seat-base" x="1" y="0.25" width="10" height="13" rx="2"></rect>
  <path class="seat-back" d="M2 10.25h8v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"></path>
  <rect class="seat-arm" x="0" y="1.75" width="2" height="8" rx="0.5"></rect>
  <rect class="seat-arm" x="10" y="1.75" width="2" height="8" rx="0.5"></rect>
  ${accessible ? accessibleMark : status === 'restricted' ? svg`<path class="seat-dash" d="M3.75 5.5h4.5"></path>` : nothing}`;

/** Picked already, or free with room left under the limit: a click changes it. */
export const canPick = (seat: SeatMapSeat, full: boolean) => seat.status === 'selected' || (seat.status === 'available' && !full);

export const seatClass = (status: SeatStatus) => `seat ${status}`;

const doors = (list: SeatMapDoor[]) =>
  list.map(({ d, arrow }) => svg`<path class="exit" d=${d}></path><path class="exit-arrow" d=${arrow}></path>`);

/** The legend icons without their squares, with the middle and width of what is left. */
const ROOM_MARK: Record<SeatMapRoom, { d: string; x: number; y: number; width: number }> = {
  lavatory: { d: LAVATORY_ICON.slice(LAVATORY_ICON.indexOf('Z') + 1), x: 20.06, y: 1055, width: 14 },
  galley: { d: GALLEY_ICON.slice(GALLEY_ICON.indexOf('Z') + 1), x: 20.66, y: 1078, width: 9.4 },
};
/** A room this high has its symbol at the size of the legend's. */
const ROOM_HEIGHT = 17.8;

/** What the data puts in each place; places left empty show the floor. */
const rooms = (kinds: Array<SeatMapRoom | null>, slots: SeatMapRoomSlot[]) =>
  kinds.map((kind, i) => {
    if (!kind) return nothing;
    const { d, x, y, width, height } = slots[i];
    const mark = ROOM_MARK[kind];
    const size = Math.min(height / ROOM_HEIGHT, (width - 4) / mark.width);
    return svg`<path class=${kind} d=${d}></path>
      <path class="room-mark" transform="translate(${x} ${y}) scale(${size}) translate(${-mark.x} ${-mark.y})" d=${mark.d}></path>`;
  });

const EXIT_DOOR = { width: 36, height: 16.5 };

/** An exit door between two rows: as the ones at the ends of the cabin, on both sides. */
function exitDoor(model: AircraftSeatMapModel, y: number) {
  const { width, height } = EXIT_DOOR;
  const [left, right] = model.aircraft.floorX;
  const marker = (x: number, out: -1 | 1) => svg`
    <rect class="exit" x=${x} y=${y - height / 2} width=${width} height=${height} rx="2"></rect>
    <path class="exit-arrow" d="M${x + width / 2 - out * 2.2} ${y - 3.5}l${out * 4.4} 3.5l${out * -4.4} 3.5z"></path>`;
  return svg`<g class="exit-door">${marker(left + 0.5, -1)}${marker(right - 0.5 - width, 1)}</g>`;
}

/** An exit over the wing: a marker on each side, its arrow pointing out, and a dashed line across the aisle. */
function overwingExit(model: AircraftSeatMapModel, y: number) {
  const { x, size } = model.aircraft.exits;
  const marker = (left: number, out: -1 | 1) => {
    const middle = left + size / 2;
    const tip = middle + out * size * 0.1875;
    const base = middle - out * size * 0.125;
    return svg`
      <rect class="exit" x=${left} y=${y - size / 2} width=${size} height=${size} rx="2.6"></rect>
      <path class="exit-arrow" d="M${base} ${y - size / 4}L${tip} ${y}L${base} ${y + size / 4}Z"></path>`;
  };
  return svg`<g class="overwing-exit">
    <line class="exit-line" x1=${x[0] + size + 5.2} x2=${x[1] - 5.2} y1=${y} y2=${y}></line>
    ${marker(x[0], -1)}${marker(x[1], 1)}
  </g>`;
}

/** What makes the seats controls: the one Tab stops at, and how each is read out. Without it the map is a picture. */
export interface SeatControls {
  tabStop: string;
  /** As many seats are selected as the limit allows: the free ones can't be picked. */
  full: boolean;
  describe: (seat: SeatMapSeat) => string;
}

/** Where the cabin floor starts, about the same on both planes. */
const FLOOR_TOP = 100;

/**
 * The plane arrives closed, then opens from nose to tail: the cabin is a `link` wiped in from the top (motion/engine.ts),
 * and each row of seats comes in as the edge passes it. Returns when that is for a row, in ms from the start of the wipe,
 * less the engine's own step from row to row.
 */
function rowDelay(model: AircraftSeatMapModel, row: SeatMapRow, index: number): number {
  const { aircraft, layout } = model;
  const share = (row.y - FLOOR_TOP) / (aircraft.tailStart + layout.tailShift - FLOOR_TOP);
  // The edge is soft over 22% of the way, and slows down as EASE.draw does (close to a cubic).
  const done = Math.min(1, Math.max(0, (share + 0.11) / 1.22));
  const at = DUR.link * (1 - Math.cbrt(1 - done));
  return Math.round(at - index * engineStep(layout.rows.length, STAGGER.cell, 620));
}

function seatRow(model: AircraftSeatMapModel, row: SeatMapRow, index: number, controls: SeatControls | null) {
  return svg`<g class="row" data-m="cell" data-m-i=${index} data-m-d=${rowDelay(model, row, index)}>
    <text class="row-number" x=${model.aircraft.centerX} y=${row.y + 9.5}>${row.number}</text>
    ${row.seats.map(
      (seat) => svg`<g
        class=${seatClass(seat.status)}
        data-seat=${seat.id}
        transform="translate(${seat.x} ${seat.y})"
        role=${controls ? 'checkbox' : nothing}
        aria-label=${controls ? controls.describe(seat) : nothing}
        aria-checked=${controls ? String(seat.status === 'selected') : nothing}
        aria-disabled=${controls && !canPick(seat, controls.full) ? 'true' : nothing}
        tabindex=${controls ? (seat.id === controls.tabStop ? '0' : '-1') : nothing}
      >
        ${seatShape(seat.status, seat.accessible)}
      </g>`,
    )}
  </g>`;
}

function divider(model: AircraftSeatMapModel) {
  const y = model.layout.divider;
  if (y === null) return nothing;
  const [left, right] = model.aircraft.floorX;
  const width = model.aircraft.cabins.economy.x[2] + SEAT_WIDTH + 2.2 - left;
  return svg`<g class="divider">
    <rect x=${left} y=${y} width=${width} height="2.55" rx="1"></rect>
    <rect x=${right - width} y=${y} width=${width} height="2.55" rx="1"></rect>
  </g>`;
}

/** The plane from above, nose up. The straight fuselage changes length, and wings and tail move with it. */
export function drawSeatMap(model: AircraftSeatMapModel, label: string, controls: SeatControls | null) {
  const { aircraft, layout } = model;
  const { art } = aircraft;
  const { back } = art;
  const place = placeParts(aircraft, layout);
  return svg`<svg class="plane" viewBox="0 0 1200 ${layout.height}" role=${controls ? 'group' : 'img'} aria-label=${label}><g class="view">
    ${shapes(art.tail, place.tail)}${shapes(art.engines, place.wings)}${shapes(art.wings, place.wings)}
    <path class="body line" d=${place.fuselage(art.fuselage)}></path>
    ${shapes(art.cockpit)}
    ${shapes(art.fin, place.tail)}
    <g data-m="link" data-m-o="top" data-m-d="0">
      <path class="floor" d=${place.floor(art.floor)}></path>
      ${rooms(aircraft.rooms.front, art.front)}${doors(art.frontDoors)}
      <g transform=${down(layout.tailShift)}>
        ${rooms(aircraft.rooms.beforeRearDoors, art.beforeRearDoors)}${doors(art.rearDoors)}
        ${rooms(aircraft.rooms.back, roomsAcross(aircraft.rooms.back, back.left, back.right, back.top, back.bottom))}
      </g>
      ${divider(model)}
      ${layout.letters.map((letter) => svg`<text class="letter" x=${letter.x} y=${letter.y}>${letter.text}</text>`)}
      ${layout.exits.map((y) => overwingExit(model, y))}${layout.doors.map((y) => exitDoor(model, y))}
    </g>
    ${layout.rows.map((row, i) => seatRow(model, row, i, controls))}
  </g></svg>`;
}
