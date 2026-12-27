// Tipe bersama Prakiraan Semesta. Semua tahun diukur dalam tahun Bumi sejak sekarang.

export const MAX_YEAR = 1e15;
export const NEAR_YEAR = 1e6;
export const NEAR_T = 0.08;

export type Motif =
  | 'earth' | 'co2' | 'ocean' | 'sun' | 'sunRed' | 'sunDwarf'
  | 'collide' | 'spiral' | 'quench' | 'void' | 'blackhole';

export interface Figure {
  label: string;
  value: string;
}

// Palette, kerapatan bintang, dan gerak khas tiap era untuk kanvas prosedural.
export interface EraLook {
  top: string;
  bottom: string;
  accent: string;
  ink: string;
  sun: string;
  starCount: number;
  drift: number;
  pulse: number;
}

export interface Era {
  id: string;
  year: number;
  chip: string;
  title: string;
  forecast: string;
  body: string;
  uncertainty: string;
  figures: readonly Figure[];
  look: EraLook;
  motif: Motif;
}

// State yang disimpan: tahun dan era terdekat.
export interface State {
  year: number;
  era: string;
}
