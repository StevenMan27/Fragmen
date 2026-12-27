// Ayun: keadaan simulasi dan langkah waktu tetap. Murni logika, tanpa React.
import { MAX_STEPS, SAMPLE_EVERY, STEP, bob2Pos, createGhost, pushTrail, replayGhost, rk4Step } from './physics';
import type { PendulumState, Phase, Vec } from './physics';

interface Sim {
  state: PendulumState;
  start: PendulumState;
  steps: number;
  since: number;
  acc: number;
  trail: Vec[];
  ghost: PendulumState | null;
  ghostSteps: number;
  ghostSince: number;
  ghostTrail: Vec[];
}

export function createSim(seed: PendulumState): Sim {
  return { state: seed, start: seed, steps: 0, since: 0, acc: 0, trail: [], ghost: null, ghostSteps: 0, ghostSince: 0, ghostTrail: [] };
}

// Keadaan diam: tanpa kecepatan, jejak bersih, kembaran lahir ulang dari sudut ini.
export function parkSim(sim: Sim, state: PendulumState, ghostOn: boolean): void {
  sim.state = state;
  sim.start = state;
  sim.steps = 0;
  sim.since = 0;
  sim.acc = 0;
  sim.trail = [];
  sim.ghost = ghostOn ? createGhost(state) : null;
  sim.ghostSteps = 0;
  sim.ghostSince = 0;
  sim.ghostTrail = [];
}

// Lepas dari keadaan diam: jejak dimulai dari posisi bandul 2, kembaran dari sudut yang sama.
export function launchSim(sim: Sim, ghostOn: boolean): void {
  parkSim(sim, sim.state, ghostOn);
  sim.trail = [bob2Pos(sim.state)];
  sim.ghostTrail = sim.ghost ? [bob2Pos(sim.ghost)] : [];
}

// Majukan simulasi dengan dt nyata; langkah fisika tetap STEP, maksimal MAX_STEPS per frame.
export function advanceSim(sim: Sim, dt: number): void {
  sim.acc = Math.min(sim.acc + dt, STEP * MAX_STEPS);
  while (sim.acc >= STEP) {
    sim.state = rk4Step(sim.state, STEP);
    sim.acc -= STEP;
    sim.steps += 1;
    if (sim.ghost) {
      sim.ghost = rk4Step(sim.ghost, STEP);
      sim.ghostSteps += 1;
      sim.ghostSince += 1;
      if (sim.ghostSince >= SAMPLE_EVERY) { sim.ghostSince = 0; pushTrail(sim.ghostTrail, bob2Pos(sim.ghost)); }
    }
    sim.since += 1;
    if (sim.since >= SAMPLE_EVERY) { sim.since = 0; pushTrail(sim.trail, bob2Pos(sim.state)); }
  }
}

// Nyalakan atau matikan kembaran. Di tengah ayunan, jalannya diputar ulang agar sepadan dengan
// keadaan utama; saat diam, kembaran cukup lahir dari sudut sekarang.
export function setGhost(sim: Sim, on: boolean, phase: Phase): void {
  if (!on) {
    sim.ghost = null;
    sim.ghostSteps = 0;
    sim.ghostSince = 0;
    sim.ghostTrail = [];
    return;
  }
  if (phase === 'swing' || phase === 'paused') {
    const replay = replayGhost(sim.start, sim.steps);
    sim.ghost = replay.state;
    sim.ghostTrail = replay.trail;
    sim.ghostSteps = sim.steps;
    sim.ghostSince = 0;
    return;
  }
  sim.ghost = createGhost(sim.state);
  sim.ghostTrail = [];
  sim.ghostSteps = 0;
  sim.ghostSince = 0;
}
