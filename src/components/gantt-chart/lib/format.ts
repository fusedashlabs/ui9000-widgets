import { DAY_MS } from './normalize.js';

/** `6 Nov`, or `6 Nov 2026` with the year. */
export function formatDay(day: number, withYear = false): string {
  return new Date(day * DAY_MS).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

/** `Nov 2026` for the header of a month. */
export function formatMonth(day: number): string {
  return new Date(day * DAY_MS).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const MILESTONE_MARK = '◆';

export function formatDuration(start: number, end: number, milestone: boolean): string {
  return milestone ? MILESTONE_MARK : `${end - start + 1}d`;
}

/** Truncates with an ellipsis, the way the other charts cut a name. */
export function clipLabel(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}...`;
}
