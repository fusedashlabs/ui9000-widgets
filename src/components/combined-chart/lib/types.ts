import type { AxisDetail } from '../../../utils/axis-units.js';
import type { ValueBin } from '../../../utils/bins.js';
import type { ChartMarkerShape } from '../../../utils/chart-formatting/types.js';
import type { FuseWidgetLike } from '../../../utils/fuse-widget.js';

export type CombinedLayerType = 'area' | 'histogram' | 'bar' | 'box' | 'bubble' | 'scatter' | 'line';

/** What the horizontal axis holds. Bars and boxes stand on categories; dots, bubbles and histograms need numbers. */
export type CombinedXKind = 'category' | 'number';

export type CombinedAxis = 'left' | 'right';

/** One layer of the payload. */
export interface CombinedLayerInput {
  type: CombinedLayerType;
  /**
   * Field of a row with the value. Histogram: the field that is counted (default: the horizontal one). Box: raw values
   * to work the quartiles out from; when the rows already carry `q1`, `median`, `q3` and the whisker ends, those are
   * drawn and the field only gives the label and unit.
   */
  field?: string;
  /** Field with the horizontal position, when the layer's own rows name it differently. Default: `xAxe`. */
  x?: string;
  /** Bubble only: field with the size, which the bubble's area follows. Default: the value itself. */
  size?: string;
  /** Field that splits the layer into one series per value. */
  groupBy?: string;
  /** Value axis. Default: left, and right for a histogram, which counts rows. */
  axis?: CombinedAxis;
  /** Name in the legend and the tooltip. Default: the field's label. */
  label?: string;
  /** Step in the palette (1-based) or a CSS colour. Groups take theirs from `formatting`. */
  color?: string | number;
  /** Rows that share a position: bars add them up, lines and areas average them, unless this says otherwise. */
  aggregate?: 'sum' | 'mean';
  /** Histogram only: how many bins. Default: from the number of values. */
  bins?: number;
  /** The layer's own rows, when they are not the payload's. */
  data?: Array<Record<string, unknown>>;
}

/** FuseDash widget payload plus `layers`. */
export interface CombinedPayload extends Omit<FuseWidgetLike, 'data'> {
  name?: string;
  layers?: CombinedLayerInput[] | null;
  /** Default: from the first layer that needs one kind (bar, box: category; scatter, bubble, histogram: number). */
  xType?: CombinedXKind | null;
  data?: Array<Record<string, unknown>> | null;
}

export type CombinedChartInput = CombinedPayload | null | undefined;

export interface CombinedPoint {
  /** A category, or a number on a number axis. */
  x: string | number;
  y: number;
  /** Bubble only. */
  size?: number;
}

export interface CombinedBox {
  x: string;
  low: number;
  q1: number;
  median: number;
  q3: number;
  high: number;
  outliers: number[];
}

/** One drawn series: a layer, or one group of a layer with `groupBy`. */
export interface CombinedSeries {
  id: string;
  type: CombinedLayerType;
  axis: CombinedAxis;
  label: string;
  /** Field of the value, for its unit. */
  field: string;
  /** Bubble only, else empty: field of the size. */
  sizeField: string;
  color: string;
  marker: ChartMarkerShape;
  /** Line, area, bar, scatter and bubble. */
  points: CombinedPoint[];
  boxes: CombinedBox[];
  bins: ValueBin[];
}

export interface CombinedModel {
  xKind: CombinedXKind;
  xField: string;
  xLabel: string;
  /** Category axis: the categories in order. */
  categories: string[];
  /** Number axis: the extent over every layer, shown or not, so turning a layer off never moves the axis. */
  xExtent: [number, number];
  /** In payload order, which is the legend's. */
  series: CombinedSeries[];
  /** Layers that cannot be drawn on this horizontal axis. */
  skipped: CombinedLayerType[];
  axisDetails: Record<string, AxisDetail>;
}
