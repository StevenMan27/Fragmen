// Tipe Drift: fase balapan, sirkuit, mobil, input, state permainan, dan HUD.
export type Phase = 'idle' | 'playing' | 'done';

export type TrackId = 'oval' | 'snake' | 'maze';

export interface Point {
  x: number;
  y: number;
}

// angle dalam derajat, 0 berarti menghadap ke kanan, bertambah searah jarum jam layar.
export interface Car {
  x: number;
  y: number;
  angle: number;
  speed: number;
}

export interface InputState {
  steer: number;
  gas: boolean;
  brake: boolean;
}

export type BestTimes = Record<TrackId, number>;

export interface GameState {
  phase: Phase;
  trackId: TrackId;
  car: Car;
  lap: number;
  nextCp: number;
  timeMs: number;
  best: BestTimes;
  lastTimeMs: number;
  record: boolean;
}

export interface HudState {
  timeMs: number;
  speed: number;
  offroad: boolean;
}
