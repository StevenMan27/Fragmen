// Tipe bersama Ketapel Gravitasi: dunia 1200 x 675, level, status, dan partikel.
export const WORLD_W = 1200;
export const WORLD_H = 675;

export type PlanetColor = 0 | 1 | 2 | 3;
export interface Vec { x: number; y: number }
export interface Planet extends Vec { r: number; mu: number; color: PlanetColor }
export interface Target extends Vec { r: number }
export interface Aim { angle: number; power: number }
export type TrailPoint = Vec;
export type Status = 'intro' | 'aim' | 'fly' | 'won' | 'lost';
export type LoseReason = 'crash' | 'bounds' | 'timeout';

export interface Level { name: string; hint: string; ship: Vec; target: Target; planets: Planet[] }
export interface ShipState extends Vec { vx: number; vy: number; t: number }
export interface Particle extends Vec { vx: number; vy: number; life: number; max: number; size: number; color: string }
