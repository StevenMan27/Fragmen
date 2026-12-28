// Tipe Pinggir: fase, state permainan, dan titik target di pinggir layar.
export type Phase = 'idle' | 'playing' | 'done';

export type EndReason = 'miss' | 'complete';

export interface Point {
  x: number;
  y: number;
}

// angle dan radius menyimpan posisi titik target saat ini terhadap pusat layar.
export interface GameState {
  phase: Phase;
  angle: number;
  radius: number;
  score: number;
  round: number;
  best: number;
  record: boolean;
  reason: EndReason | null;
}
