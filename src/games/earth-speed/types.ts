// Tipe, konstanta, dan penjaga simpanan untuk Seberapa Cepat Kita.
import { isRecord } from '../../engine/save';

export type TrackId = 'rotation' | 'orbit' | 'solar' | 'galaxy';
export type Unit = 'kmh' | 'kms' | 'mph';

export interface State {
  track: TrackId;
  unit: Unit;
  scale: number;
}

export interface SaveState {
  track: TrackId;
  unit: Unit;
}

export const TRACK_IDS: readonly TrackId[] = ['rotation', 'orbit', 'solar', 'galaxy'];
export const UNIT_IDS: readonly Unit[] = ['kmh', 'kms', 'mph'];
export const SAVE_KEY = 'game.earth-speed.v1';
export const SAVE_VERSION = 1;
export const SCALE_MIN = 0.7;
export const SCALE_MAX = 1.4;
export const SCALE_STEP = 0.1;
export const DEFAULT_STATE: State = { track: 'rotation', unit: 'kmh', scale: 1 };

export function isTrackId(value: unknown): value is TrackId {
  return typeof value === 'string' && (TRACK_IDS as readonly string[]).includes(value);
}

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && (UNIT_IDS as readonly string[]).includes(value);
}

export function isSaveState(value: unknown): value is SaveState {
  return isRecord(value) && isTrackId(value.track) && isUnit(value.unit);
}
