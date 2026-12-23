import { resolveAircraft } from './aircraft.js';
import { layoutSeatMap } from './layout.js';
import type {
  AircraftSeatMapModel,
  AircraftSeatMapPayload,
  SeatClass,
  SeatMapAircraft,
  SeatMapLayout,
  SeatMapSeat,
  SeatStatus,
} from './types.js';

/** Above this, both cabins together, a single-aisle plane stops looking like one. The header says what is left out. */
export const MAX_ROWS = 50;
/** Below this, both cabins together, the plane looks too short to fly. Economy rows make up the difference. */
export const MIN_ROWS = 15;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

/** A number of rows: whole and not negative. Anything unreadable keeps the aircraft's usual number. */
function count(value: unknown, fallback: number): number {
  const raw = text(value);
  const n = Number(raw);
  return raw && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
}

/** Seat numbers as printed on the map: " 14b " → "14B". */
export function seatIds(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.map((id) => text(id).toUpperCase().replace(/\s+/g, '')) : []);
}

/** False for seats that can't be selected whatever the lists say. */
export const isForSale = (seat: SeatMapSeat) => seat.status !== 'restricted' && seat.status !== 'keptEmpty';

/**
 * Airlines letter the four business seats differently, or put economy's six seats a row there. Anything but four or six
 * different letters keeps the usual ones.
 */
function withBusinessLetters(aircraft: SeatMapAircraft, value: unknown): SeatMapAircraft {
  const letters = Array.isArray(value) ? value.map((letter) => text(letter).toUpperCase()) : [];
  const { business, economy } = aircraft.cabins;
  const usable = letters.every((letter) => /^[A-Z]$/.test(letter)) && new Set(letters).size === letters.length;
  const seats = [business, economy].find((cabin) => cabin.letters.length === letters.length);
  if (!usable || !seats) return aircraft;
  return { ...aircraft, cabins: { business: { ...business, letters, x: seats.x }, economy } };
}

/**
 * Payload → what the map draws. Invalid input yields an empty model, never a throw. `picked` stands in for the
 * payload's own selection once the viewer has changed it; booked seats drop out of it.
 */
export function normalizeAircraftSeatMap(input: unknown, picked?: ReadonlySet<string>): AircraftSeatMapModel {
  const payload: AircraftSeatMapPayload = isRecord(input) ? input : {};
  const aircraft = withBusinessLetters(resolveAircraft(payload.aircraft), payload.businessLetters);
  const asked: Record<SeatClass, number> = {
    business: count(payload.businessRows, aircraft.cabins.business.rows),
    economy: count(payload.economyRows, aircraft.cabins.economy.rows),
  };
  const business = Math.min(asked.business, MAX_ROWS);
  const wanted = Math.max(asked.economy, MIN_ROWS - business);
  const economy = Math.min(wanted, MAX_ROWS - business);

  const booked = seatIds(payload.booked);
  const given = seatIds(payload.selected);
  const selected = picked ? new Set([...picked].filter((id) => given.has(id) || !booked.has(id))) : given;
  const restricted = seatIds(payload.restricted);
  const keptEmpty = seatIds(payload.keptEmpty);
  const { letters } = aircraft.cabins.business;
  if (letters.length === 6 && text(payload.blockMiddleBusinessSeats) !== 'false' && payload.blockMiddleBusinessSeats !== false) {
    for (let row = 1; row <= business; row += 1) keptEmpty.add(`${row}${letters[1]}`).add(`${row}${letters[4]}`);
  }
  const accessible = seatIds(payload.accessible);
  const removed = seatIds(payload.removed);
  const layout = layoutSeatMap(aircraft, { business, economy }, { booked, selected, restricted, keptEmpty, accessible, removed });
  const seats = layout.rows.flatMap((row) => row.seats);

  const inClass = (seatClass: SeatClass) => seats.filter((seat) => seat.seatClass === seatClass).length;

  /** One passenger picks one seat, unless the data says otherwise. */
  const limit = count(payload.maxSelected, 1);
  const givenCount = seats.filter((seat) => given.has(seat.id) && isForSale(seat)).length;

  const withStatus = (status: SeatStatus) => seats.filter((seat) => seat.status === status).length;

  return {
    empty: !isRecord(input),
    title: text(payload.name),
    aircraft,
    layout,
    counts: {
      business: inClass('business'),
      economy: inClass('economy'),
      total: seats.length,
      booked: withStatus('booked'),
      selected: withStatus('selected'),
      restricted: withStatus('restricted'),
      keptEmpty: withStatus('keptEmpty'),
      accessible: seats.filter((seat) => seat.accessible).length,
    },
    // Never below what the data selects: a seat the viewer lets go could not be replaced.
    maxSelected: limit && Math.max(limit, givenCount),
    requestedRows: asked.business + wanted,
    raised: asked.economy < economy,
  };
}

/** The seat an arrow key goes to: the next one along the row, or the closest one in the row in front or behind. */
export function seatBeside(layout: SeatMapLayout, id: string, key: string): SeatMapSeat | null {
  const at = layout.rows.findIndex((row) => row.seats.some((seat) => seat.id === id));
  if (at < 0) return null;
  const { seats } = layout.rows[at];
  const i = seats.findIndex((seat) => seat.id === id);
  if (key === 'ArrowLeft') return seats[i - 1] ?? null;
  if (key === 'ArrowRight') return seats[i + 1] ?? null;
  // A row with every seat removed is stepped over.
  const step = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
  let to = at + step;
  while (step && layout.rows[to]?.seats.length === 0) to += step;
  const row = step ? layout.rows[to] : undefined;
  if (!row) return null;
  const away = (seat: SeatMapSeat) => Math.abs(seat.x - seats[i].x);
  return row.seats.reduce((best, seat) => (away(seat) < away(best) ? seat : best));
}
