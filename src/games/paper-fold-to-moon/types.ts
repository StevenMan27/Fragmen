export type LandmarkId = 'kertas' | 'manusia' | 'gedung' | 'everest' | 'atmosfer' | 'bulan';

export interface Landmark {
  id: LandmarkId;
  name: string;
  sub: string;
  meters: number;
  folds: number;
  reach: string;
}

export interface MeasureText {
  value: string;
  unit: string;
  long: string;
}

export interface FoldView {
  folds: number;
  complete: boolean;
  size: MeasureText;
  next: Landmark | null;
  remainingFolds: number;
  gap: MeasureText | null;
  beyond: MeasureText | null;
  crossed: Landmark | null;
}

export interface FoldSave {
  folds: number;
}

export type MoveKind = 'fold' | 'undo' | 'reset';
