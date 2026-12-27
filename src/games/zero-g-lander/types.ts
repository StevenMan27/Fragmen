// Pendarat: tipe bersama untuk fisika, panggung kanvas, dan antarmuka.
export type Phase = 'idle' | 'playing' | 'paused' | 'landed' | 'crashed';
export type HoldKind = 'thrust' | 'left' | 'right';

export interface State {
  x: number; y: number; vx: number; vy: number;
  fuel: number; status: 'flying' | 'landed' | 'crashed';
}

export type ImpactReason = 'pad' | 'fast' | 'offpad';
export interface Input { thrust: boolean; left: boolean; right: boolean }
export interface Impact { kind: 'landed' | 'crashed'; speed: number; reason: ImpactReason }
export interface Result extends Impact { score: number }
export interface Hud { altitude: number; vy: number; vx: number; fuel: number }
export interface Best { score: number; speed: number }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
export interface Star { x: number; y: number; r: number; phase: number }

export interface Scene {
  width: number; height: number; dpr: number; scale: number; worldW: number;
  tilt: number; flash: number; shake: number; emit: number; particles: Particle[]; stars: Star[];
}
