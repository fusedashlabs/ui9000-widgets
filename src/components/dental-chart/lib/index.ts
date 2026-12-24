export {
  type DentalFusePayload,
  type DentalGraphPayload,
  type DentalInput,
  type DentalJaw,
  type DentalModel,
  type DentalNumbering,
  type DentalRestoration,
  type DentalSites,
  type DentalStatus,
  type DentalToothDatum,
  type DentalToothInput,
  type DentalView,
  type ToothType,
} from './types.js';
export { DENTAL_STATUS_PALETTE, normalizeDentalData, readRestoration, readSites } from './normalize.js';
export {
  DRAW_ORDER,
  detectNumbering,
  fdiToPalmer,
  fdiToUniversal,
  palmerToFdi,
  parseTooth,
  toothLabel,
  toothName,
  universalToFdi,
} from './teeth.js';
export { formatRestoration, formatSites } from './format.js';
