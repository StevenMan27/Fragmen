// Irama: bentuk data pola delapan jalur dan enam belas langkah.

export const STEP_COUNT = 16;
export const TRACK_COUNT = 8;
export const BPM_MIN = 60;
export const BPM_MAX = 140;
export const DEFAULT_BPM = 80;

export const TRACKS = [
  { id: 'kick', name: 'Kick', color: '#fb923c' },
  { id: 'snare', name: 'Snare', color: '#f472b6' },
  { id: 'hat', name: 'Hat', color: '#facc15' },
  { id: 'bass', name: 'Bass', color: '#4ade80' },
  { id: 'keys', name: 'Keys', color: '#7dd3fc' },
  { id: 'pad', name: 'Pad', color: '#c4b5fd' },
  { id: 'perc', name: 'Perc', color: '#fca5a5' },
  { id: 'fx', name: 'Fx', color: '#5eead4' },
] as const;

export type TrackId = (typeof TRACKS)[number]['id'];
export type Grid = boolean[][];

export interface Preset {
  name: string;
  bpm: number;
  grid: Grid;
}

export interface IramaSave {
  bpm: number;
  grid: Grid;
  presets: Preset[];
}
