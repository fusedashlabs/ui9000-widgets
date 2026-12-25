/**
 * Combined chart fixtures: a made-up power grid's year, by month and by temperature. Generated from a seed rather than
 * stored: the same seed gives the same days every time, and every layer is worked out from those days.
 *
 * Each payload lists every layer that fits its horizontal axis; a story or a docs preset turns off the ones it leaves out.
 */
import type { CombinedLayerInput, CombinedPayload } from '../../components/combined-chart/lib/types.js';
import { binValues } from '../../utils/bins.js';

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export interface GridDay {
  day: string;
  month: string;
  dayType: 'Weekday' | 'Weekend';
  /** °C */
  temperature: number;
  /** GW, the day's average */
  demand: number;
  wind: number;
  solar: number;
  imports: number;
  /** € per MWh */
  price: number;
}

/** One row per day of 2025: cold and hot days need more power, weekends less, summer brings sun and winter wind. */
export const GRID_DAYS: GridDay[] = (() => {
  const random = seeded(2025);
  const spread = () => random() + random() + random() - 1.5;
  return Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 0, 1 + i));
    const season = Math.cos(((i - 20) / 365) * 2 * Math.PI);
    const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    const temperature = 12 - 11 * season + spread() * 7;
    const demand = 31 + Math.max(0, 15 - temperature) * 0.85 + Math.max(0, temperature - 20) * 0.9 - (weekend ? 5 : 0) + spread() * 2.6;
    const wind = Math.max(1, 8 + 3 * season + spread() * 5);
    const solar = Math.max(0.3, 5.5 - 4.6 * season + spread() * 2);
    const imports = Math.max(0.5, 4 + (demand - 34) * 0.35 - (wind - 8) * 0.3 + spread());
    return {
      day: date.toISOString().slice(0, 10),
      month: MONTHS[date.getUTCMonth()],
      dayType: weekend ? 'Weekend' : 'Weekday',
      temperature: round(temperature),
      demand: round(demand),
      wind: round(wind),
      solar: round(solar),
      imports: round(imports),
      price: round(38 + (demand - 34) * 3.4 - (wind + solar - 13) * 2.2 + spread() * 9),
    };
  });
})();

const axisDetails = {
  month: { label: 'Month' },
  temperature: { label: 'Temperature', measure_unit: '°C' },
  demand: { label: 'Demand', measure_unit: 'GW' },
  wind: { label: 'Wind', measure_unit: 'GW' },
  solar: { label: 'Solar', measure_unit: 'GW' },
  imports: { label: 'Imports', measure_unit: 'GW' },
  heating: { label: 'Heating demand', measure_unit: 'GW' },
};

// --- By month ----------------------------------------------------------------

const MONTH_ROWS = MONTHS.map((month) => {
  const days = GRID_DAYS.filter((d) => d.month === month);
  const average = (field: 'demand' | 'wind' | 'solar' | 'imports') => round(mean(days.map((d) => d[field])));
  return { month, demand: average('demand'), wind: average('wind'), solar: average('solar'), imports: average('imports') };
});

const DAILY_BOXES = MONTHS.map((month) => {
  const values = GRID_DAYS.filter((d) => d.month === month)
    .map((d) => d.demand)
    .sort((a, b) => a - b);
  const at = (p: number) => {
    const i = (values.length - 1) * p;
    return round(values[Math.floor(i)] + (values[Math.ceil(i)] - values[Math.floor(i)]) * (i % 1));
  };
  return { month, min: values[0], q1: at(0.25), median: at(0.5), q3: at(0.75), max: values[values.length - 1] };
});

/** In the colour of the demand it spreads out. Steps 1 to 4 only: past four, neighbouring palette colours look alike. */
const dailyDemand = (color: number): CombinedLayerInput => ({ type: 'box', field: 'demand', label: 'Daily demand', color, data: DAILY_BOXES });

const byMonth = (name: string, layers: CombinedLayerInput[]): CombinedPayload & { chartType: string } => ({
  chartType: 'combinedChart',
  name,
  xAxe: ['month'],
  layers,
  axisDetails,
  uniqueValues: { month: MONTHS },
  data: MONTH_ROWS,
});

export const linesAndBars = byMonth('Demand, imports and solar by month', [
  { type: 'line', field: 'demand', color: 2 },
  { type: 'line', field: 'imports', color: 1 },
  { type: 'bar', field: 'solar', color: 3 },
  { type: 'area', field: 'wind', color: 4 },
  dailyDemand(2),
]);

export const areaAndBars = byMonth('Demand, wind and solar by month', [
  { type: 'area', field: 'demand', color: 4 },
  { type: 'bar', field: 'wind', color: 1 },
  { type: 'bar', field: 'solar', color: 2 },
  { type: 'line', field: 'imports', color: 3 },
  dailyDemand(4),
]);

export const boxesAndLine = byMonth('Daily demand and its monthly average', [
  dailyDemand(1),
  { type: 'line', field: 'demand', label: 'Average demand', color: 3 },
  { type: 'bar', field: 'solar', color: 2 },
  { type: 'area', field: 'wind', color: 4 },
]);

// --- By temperature ----------------------------------------------------------

/** Every third day: enough to show the shape without 365 dots on one card. */
const SAMPLE = GRID_DAYS.filter((_, i) => i % 3 === 0).map(({ day, dayType, temperature, demand }) => ({ day, dayType, temperature, demand }));

/** Average demand in bands of 3 °C, per type of day. */
const AVERAGE_BY_TEMPERATURE = (['Weekday', 'Weekend'] as const).flatMap((dayType) =>
  Array.from({ length: 13 }, (_, i) => -4.5 + i * 3).flatMap((center) => {
    const days = GRID_DAYS.filter((d) => d.dayType === dayType && Math.abs(d.temperature - center) <= 1.5);
    return days.length >= 2 ? [{ dayType, temperature: center, demand: round(mean(days.map((d) => d.demand))) }] : [];
  }),
);

/** What heating takes at each temperature, every quarter of a degree: a dense curve, so it is drawn without markers. */
const HEATING = (() => {
  const random = seeded(7);
  return Array.from({ length: 145 }, (_, i) => {
    const temperature = -6 + i * 0.25;
    const need = 3 + 17 / (1 + Math.exp((temperature - 8) / 3.2));
    return { temperature, heating: round(need + (random() - 0.5) * 0.7, 2) };
  });
})();

/** Every sixth day: bubbles take more room than dots. */
const BUBBLE_DAYS = GRID_DAYS.filter((_, i) => i % 6 === 0).map(({ day, dayType, temperature, demand, imports }) => ({ day, dayType, temperature, demand, imports }));

const averages: CombinedLayerInput = { type: 'line', field: 'demand', groupBy: 'dayType', label: 'Average', data: AVERAGE_BY_TEMPERATURE };
const days: CombinedLayerInput = { type: 'scatter', field: 'demand', groupBy: 'dayType' };
const daysByImports: CombinedLayerInput = { type: 'bubble', field: 'demand', size: 'imports', groupBy: 'dayType', data: BUBBLE_DAYS };
/** The same next to the dots, where the groups need a name of their own in the legend. */
const alsoBubbles: CombinedLayerInput = { ...daysByImports, label: 'Bubbles' };
/** Counted over the whole year, not the sampled days, so its rows are the bins themselves. */
const daysAtTemperature: CombinedLayerInput = {
  type: 'histogram',
  field: 'temperature',
  label: 'Days in the year',
  data: binValues(GRID_DAYS.map((d) => d.temperature), [-12, 36], 32).filter((bin) => bin.count).map((bin) => ({ ...bin })),
};
const heating: CombinedLayerInput = { type: 'area', field: 'heating', color: 3, data: HEATING };

const byTemperature = (name: string, layers: CombinedLayerInput[]): CombinedPayload & { chartType: string } => ({
  chartType: 'combinedChart',
  name,
  xAxe: ['temperature'],
  layers,
  axisDetails,
  uniqueValues: { dayType: ['Weekday', 'Weekend'] },
  formatting: [
    { key: 'Weekday', color: '2' },
    { key: 'Weekend', color: '1' },
  ],
  data: SAMPLE,
});

export const scatterAndLines = byTemperature('Demand by temperature, with averages', [days, averages, daysAtTemperature, heating, alsoBubbles]);
export const bubblesAndLines = byTemperature('Demand by temperature, sized by imports', [
  daysByImports,
  averages,
  daysAtTemperature,
  heating,
  { ...days, label: 'Dots' },
]);
export const scatterAndHistogram = byTemperature('Demand by temperature, and how often each occurs', [days, daysAtTemperature, averages, heating, alsoBubbles]);
export const scatterAndArea = byTemperature('Demand and heating by temperature', [
  { type: 'scatter', field: 'demand', color: 2 },
  { ...heating, color: 1 },
  daysAtTemperature,
  { type: 'line', field: 'demand', groupBy: 'dayType', label: 'Average', data: AVERAGE_BY_TEMPERATURE },
  { type: 'bubble', field: 'demand', size: 'imports', label: 'Bubbles', color: 2, data: BUBBLE_DAYS },
]);

/** The same days as rows for Parallel coordinates: enough of them for a distribution on every axis. */
export const gridDaysParallel = {
  chartType: 'parallelCoordinatesChart',
  name: 'A year of grid days',
  orientation: 'vertical',
  xAxe: ['day'],
  yAxe: ['dimensions'],
  uniqueValues: { dimensions: ['temperature', 'demand', 'wind', 'solar', 'imports', 'price'] },
  data: GRID_DAYS.filter((_, i) => i % 4 === 0).map(({ month: _month, dayType: _type, ...row }) => row),
};
