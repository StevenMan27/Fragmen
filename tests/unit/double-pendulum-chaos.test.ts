import { describe, expect, it } from 'vitest';
import {
  DEFAULT_A1, DEFAULT_A2, SAMPLE_EVERY, STEP,
  bob1Pos, bob2Pos, createGhost, createState, derivative, dragTo, fitView, liveSpeech,
  nudge, readoutOf, releaseHint, replayGhost, rk4Step, sameReadout, totalEnergy,
} from '../../src/games/double-pendulum-chaos/physics';
import type { PendulumState, View } from '../../src/games/double-pendulum-chaos/physics';
import { advanceSim, createSim, launchSim, parkSim, setGhost } from '../../src/games/double-pendulum-chaos/sim';

function run(state: PendulumState, seconds: number): PendulumState {
  let s = state;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) s = rk4Step(s, STEP);
  return s;
}

function distance(a: PendulumState, b: PendulumState): number {
  const p = bob2Pos(a);
  const q = bob2Pos(b);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

describe('ayun: bandul ganda', () => {
  it('titik setimbang bawah diam dengan energi minimum', () => {
    const rest = createState(0, 0);
    const d = derivative(rest);
    expect(d.a1).toBe(0);
    expect(d.a2).toBe(0);
    expect(d.v1).toBeCloseTo(0, 12);
    expect(d.v2).toBeCloseTo(0, 12);
    const after = run(rest, 2);
    expect(Math.abs(after.a1)).toBeLessThan(1e-9);
    expect(Math.abs(after.a2)).toBeLessThan(1e-9);
    expect(totalEnergy(rest)).toBeCloseTo(-3 * 9.81, 6);
  });

  it('sudut default 120 derajat dan posisi bob sesuai trigonometri', () => {
    const s = createState(DEFAULT_A1, DEFAULT_A2);
    const b1 = bob1Pos(s);
    const b2 = bob2Pos(s);
    expect(b1.x).toBeCloseTo(Math.sin(DEFAULT_A1), 12);
    expect(b1.y).toBeCloseTo(Math.cos(DEFAULT_A1), 12);
    expect(b2.x).toBeCloseTo(2 * Math.sin(DEFAULT_A1), 12);
    expect(b2.y).toBeCloseTo(2 * Math.cos(DEFAULT_A2), 12);
  });

  it('RK4 menjaga energi mekanik dalam toleransi 1e-3 J selama 10 detik', () => {
    const start = createState(DEFAULT_A1, DEFAULT_A2);
    const e0 = totalEnergy(start);
    const end = run(start, 10);
    expect(Math.abs(totalEnergy(end) - e0)).toBeLessThan(1e-3);
  });

  it('ayunan berlangsung: sudut bergerak dan kembali melewati daerah awal', () => {
    const start = createState(DEFAULT_A1, DEFAULT_A2);
    let s = start;
    let minA1 = start.a1;
    let maxA1 = start.a1;
    for (let i = 0; i < Math.round(4 / STEP); i += 1) {
      s = rk4Step(s, STEP);
      minA1 = Math.min(minA1, s.a1);
      maxA1 = Math.max(maxA1, s.a1);
    }
    expect(maxA1 - minA1).toBeGreaterThan(2);
  });

  it('kekacauan: selisih 0,001 rad memisahkan lintasan setelah 15 detik', () => {
    const a = createState(DEFAULT_A1, DEFAULT_A2);
    const b = createState(DEFAULT_A1 + 0.001, DEFAULT_A2);
    const near = distance(run(a, 1), run(b, 1));
    const far = distance(run(a, 15), run(b, 15));
    expect(near).toBeLessThan(0.05);
    expect(far).toBeGreaterThan(0.2);
    expect(far).toBeGreaterThan(near * 5);
  });

  it('kembaran digeser 0,5 derajat pada sudut 1 saja dengan kecepatan nol', () => {
    const s: PendulumState = { a1: 1, a2: 0.5, v1: 2, v2: -3 };
    const g = createGhost(s);
    expect(g.a1 - s.a1).toBeCloseTo((0.5 * Math.PI) / 180, 12);
    expect(g.a2).toBe(s.a2);
    expect(g.v1).toBe(0);
    expect(g.v2).toBe(0);
  });

  it('tarik bandul 1 dan 2 memetakan penunjuk ke sudut dari pivot', () => {
    const s = createState(0, 0);
    const pulled = dragTo(s, 1, { x: 1, y: 0 });
    expect(pulled.a1).toBeCloseTo(Math.PI / 2, 9);
    expect(pulled.v1).toBe(0);
    expect(pulled.v2).toBe(0);
    const base = createState(Math.PI / 2, 0);
    const pulled2 = dragTo(base, 2, { x: 1, y: 0 + 1 / 3 });
    const rel = { x: 1 - bob1Pos(base).x, y: 1 / 3 - bob1Pos(base).y };
    expect(pulled2.a2).toBeCloseTo(Math.atan2(rel.x, rel.y), 9);
    expect(pulled2.a1).toBe(base.a1);
  });

  it('panah memutar sudut dengan bungkus ke rentang -pi sampai pi', () => {
    const s = createState(0.1, 0.2);
    const next = nudge(s, 1, (2 * Math.PI) / 180);
    expect(next.a1).toBeCloseTo(0.1 + (2 * Math.PI) / 180, 12);
    const wrapped = nudge(createState(Math.PI - 0.01, 0), 1, 0.1);
    expect(wrapped.a1).toBeGreaterThanOrEqual(-Math.PI);
    expect(wrapped.a1).toBeLessThanOrEqual(Math.PI);
    expect(s.a1).toBe(0.1);
  });

  it('ulasan HUD membulatkan sudut, energi, dan beda posisi', () => {
    const s = createState(DEFAULT_A1, DEFAULT_A2);
    const r = readoutOf(s, null);
    expect(r.a1).toBe(120);
    expect(r.a2).toBe(120);
    expect(r.sep).toBeNull();
    const g = createGhost(s);
    const withGhost = readoutOf(s, g);
    expect(withGhost.sep).not.toBeNull();
    expect(withGhost.sep ?? 0).toBeGreaterThan(0);
    expect(sameReadout(r, readoutOf(s, null))).toBe(true);
    expect(sameReadout(r, withGhost)).toBe(false);
  });

  it('pesan suara dan petunjuk lepas menyebut sudut dalam derajat', () => {
    expect(liveSpeech(DEFAULT_A1, DEFAULT_A2)).toBe('Sudut 1 120 derajat, sudut 2 120 derajat.');
    expect(releaseHint(0, 0)).toBe('Sudut 1 0 derajat, sudut 2 0 derajat. Siap dilepas.');
    expect(liveSpeech(-0.0001, 0)).toBe('Sudut 1 0 derajat, sudut 2 0 derajat.');
  });

  it('simulasi maju dengan langkah tetap: waktu 1 detik berisi 240 langkah', () => {
    const sim = createSim(createState(DEFAULT_A1, DEFAULT_A2));
    sim.trail = [bob2Pos(sim.state)];
    for (let i = 0; i < 60; i += 1) advanceSim(sim, 1 / 60);
    const after = run(createState(DEFAULT_A1, DEFAULT_A2), 1);
    expect(sim.state.a1).toBeCloseTo(after.a1, 6);
    expect(sim.state.a2).toBeCloseTo(after.a2, 6);
    expect(sim.trail.length).toBeGreaterThan(50);
    // Langkah raksasa dibatasi MAX_STEPS per panggilan agar tidak melompat.
    const burst = createSim(createState(DEFAULT_A1, DEFAULT_A2));
    advanceSim(burst, 10);
    expect(burst.steps).toBe(8);
  });

  it('lepas, parkir, dan kembaran mengatur ulang jejak dengan benar', () => {
    const sim = createSim(createState(DEFAULT_A1, DEFAULT_A2));
    parkSim(sim, createState(DEFAULT_A1, DEFAULT_A2), true);
    expect(sim.ghost).not.toBeNull();
    launchSim(sim, true);
    expect(sim.trail).toHaveLength(1);
    expect(sim.ghostTrail).toHaveLength(1);
    for (let i = 0; i < 30; i += 1) advanceSim(sim, 1 / 60);
    expect(sim.trail.length).toBeGreaterThanOrEqual(1 + Math.floor(120 / SAMPLE_EVERY));
    expect(sim.ghostTrail.length).toBe(sim.trail.length);
    const replay = replayGhost(createState(DEFAULT_A1, DEFAULT_A2), sim.steps);
    expect(sim.ghost).not.toBeNull();
    if (sim.ghost) {
      expect(replay.state.a1).toBeCloseTo(sim.ghost.a1, 3);
      expect(replay.state.a2).toBeCloseTo(sim.ghost.a2, 3);
    }
    setGhost(sim, false, 'swing');
    expect(sim.ghost).toBeNull();
    setGhost(sim, true, 'swing');
    expect(sim.ghost).not.toBeNull();
    if (sim.ghost) expect(sim.ghost.a1).toBeCloseTo(replay.state.a1, 3);
  });

  it('tampilan selalu muat di panggung kecil 390 px dan besar 1440 px', () => {
    const small: View = { w: 0, h: 0, dpr: 1, cx: 0, cy: 0, scale: 1 };
    fitView(small, 390, 760, 2);
    expect(small.scale).toBeGreaterThan(18);
    expect(small.cy + small.scale * 2.08).toBeLessThan(760);
    expect(small.cx - small.scale * 2).toBeGreaterThanOrEqual(0 - 0.001);
    const big: View = { w: 0, h: 0, dpr: 2, cx: 0, cy: 0, scale: 1 };
    fitView(big, 1440, 900, 2);
    expect(big.scale).toBeGreaterThan(small.scale);
    expect(big.cy - big.scale * 2).toBeGreaterThanOrEqual(0);
    expect(big.cy + big.scale * 2.08).toBeLessThan(900);
  });
});
