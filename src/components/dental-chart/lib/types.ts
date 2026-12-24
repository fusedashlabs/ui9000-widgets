/** How tooth numbers are read from the data and written under each tooth. */
export type DentalNumbering = 'fdi' | 'universal' | 'palmer';

export type DentalView = 'front' | 'arch';

export type ToothType = 'incisor' | 'canine' | 'premolar' | 'molar';

export type DentalJaw = 'upper' | 'lower';

export type DentalRestoration = 'none' | 'ceramic-crown' | 'metal-crown' | 'implant';

/** Three buccal sites per tooth, in the order distal, mid, mesial (millimetres). */
export type DentalSites = [number, number, number];

/** A status the data names; teeth with it draw their crown in its colour. */
export interface DentalStatus {
  id: string;
  label: string;
  color: string;
}

/** One tooth as the data gives it. Every field but `tooth` is optional. */
export interface DentalToothInput {
  /** FDI (11–48), Universal (1–32) or Palmer (`UR6`), as `numbering` says. */
  tooth: number | string;
  /** Status id or label; `healthy` or empty is no status. */
  status?: string | null;
  restoration?: DentalRestoration | string | null;
  missing?: boolean | null;
  /** Pocket depth from the gingival margin, per site or one value for all three. */
  probingDepth?: number | number[] | string | null;
  /** Gingival margin from the CEJ: positive is recession (towards the apex). */
  gingivalMargin?: number | number[] | string | null;
  note?: string | null;
}

/** `{ teeth }` graph payload. */
export interface DentalGraphPayload {
  numbering?: DentalNumbering | string | null;
  statuses?: Array<Partial<DentalStatus> & { id: string }> | null;
  teeth: DentalToothInput[];
}

/** FuseDash widget payload: one row per tooth, the tooth column first in `arrangeBy`. */
export interface DentalFusePayload {
  arrangeBy?: string[] | null;
  numbering?: DentalNumbering | string | null;
  statuses?: Array<Partial<DentalStatus> & { id: string }> | null;
  data?: Record<string, unknown>[] | null;
}

export type DentalInput = DentalGraphPayload | DentalFusePayload | DentalToothInput[];

export interface DentalToothDatum {
  /** FDI number: the id events and `selected-tooth` use, whatever the numbering. */
  id: number;
  /** The number written under the tooth, in the chart's numbering. */
  label: string;
  /** e.g. `Upper right first molar`. */
  name: string;
  type: ToothType;
  jaw: DentalJaw;
  side: 'right' | 'left';
  /** 1 (central incisor) … 8 (third molar). */
  position: number;
  missing: boolean;
  status: DentalStatus | null;
  restoration: DentalRestoration;
  probingDepth: DentalSites | null;
  gingivalMargin: DentalSites | null;
  note: string;
  /** The data named this tooth. */
  recorded: boolean;
}

export interface DentalModel {
  numbering: DentalNumbering;
  /** Always the 32 permanent teeth, upper then lower, in the order they are drawn. */
  teeth: DentalToothDatum[];
  /** Statuses some tooth carries, in the order they first appear. */
  statuses: DentalStatus[];
  /** Some tooth has a probing depth or a gingival margin. */
  hasPerio: boolean;
  /** No tooth in the data could be read. */
  empty: boolean;
}
