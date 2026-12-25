import type { ChartTooltipContent } from '../../../element/chart-tooltip-portal.js';
import { axisFieldLabel, formatValueWithUnit } from '../../../utils/axis-units.js';
import type { ValueBin } from '../../../utils/bins.js';
import type { CombinedBox, CombinedModel, CombinedPoint, CombinedSeries } from './types.js';

/** What the pointer is on: one dot or bubble, or a position with every shown series' value there. */
export type CombinedHover =
  | { kind: 'dot'; series: CombinedSeries; point: CombinedPoint }
  | {
      kind: 'position';
      x: string | number;
      values: Array<{ series: CombinedSeries; point?: CombinedPoint; box?: CombinedBox; bin?: ValueBin }>;
    };

export function formatCombinedNumber(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function combinedTooltip(model: CombinedModel, hover: CombinedHover): ChartTooltipContent {
  const withUnit = (value: number, field: string): string => {
    const detail = model.axisDetails[field];
    // A percentage given as a share (0 to 1) is scaled from the number itself.
    const share = detail?.measure_unit_type === 'percentage' && Math.abs(value) <= 1;
    return formatValueWithUnit(share ? value : formatCombinedNumber(value), detail);
  };
  const position = (x: string | number): string => (typeof x === 'number' ? withUnit(x, model.xField) : x);

  if (hover.kind === 'dot') {
    const { series, point } = hover;
    return {
      title: series.label,
      rows: [
        { label: model.xLabel, value: position(point.x) },
        { label: model.axisDetails[series.field]?.label ?? series.field, value: withUnit(point.y, series.field) },
        ...(point.size !== undefined && series.sizeField !== series.field
          ? [{ label: axisFieldLabel(series.sizeField, model.axisDetails), value: withUnit(point.size, series.sizeField) }]
          : []),
      ],
    };
  }
  return {
    title: position(hover.x),
    rows: hover.values.flatMap(({ series, point, box, bin }) => {
      if (point) return [{ label: series.label, value: withUnit(point.y, series.field) }];
      if (box) {
        return [
          { label: `${series.label}, median`, value: withUnit(box.median, series.field) },
          { label: 'Middle half', value: `${formatCombinedNumber(box.q1)} to ${withUnit(box.q3, series.field)}` },
          { label: 'Whiskers', value: `${formatCombinedNumber(box.low)} to ${withUnit(box.high, series.field)}` },
        ];
      }
      if (bin) {
        return [
          {
            label: `${series.label}, ${formatCombinedNumber(bin.x0)} to ${withUnit(bin.x1, series.field)}`,
            value: formatCombinedNumber(bin.count),
          },
        ];
      }
      return [];
    }),
  };
}
