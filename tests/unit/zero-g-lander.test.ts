import { describe, expect, it } from 'vitest';
import {
  LANDER_HALF, MAX_FUEL, PX_PER_M, SOFT_LIMIT, createState, padInfos, scoreOf, step, terrainAt,
} from '../../src/games/zero-g-lander/physics';
import type { Impact, Input, State } from '../../src/games/zero-g-lander/types';

// Kebijakan kendali setara keyboard (tahan dorong, kiri, kanan) yang hanya membaca papan skor.
function policy(s: State, worldW: number, padX: number): Input {
  const altPx = Math.max(0, terrainAt(s.x, worldW) - (s.y + LANDER_HALF));
  const dx = padX - s.x;
  const far = Math.abs(dx) > 24;
  // Jelajah mendatar cepat sambil menjaga ketinggian saat jauh; turun penuh di atas landasan.
  const targetVy = far ? 44 : Math.min(150, Math.max(34, altPx * 0.6));
  const thrust = s.vy > targetVy;
  const cruise = Math.min(120, Math.sqrt(2 * 20 * Math.abs(dx)));
  const vdes = Math.sign(dx) * cruise;
  const left = s.vx > vdes + 7;
  const right = s.vx < vdes - 7;
  return { thrust, left, right };
}

function fly(worldW: number, padIndex: number, fps: number): { impact: Impact | null; t: number; fuel: number; x: number } {
  const pad = padInfos(worldW)[padIndex];
  if (!pad) throw new Error('landasan hilang');
  const s = createState(worldW);
  let impact: Impact | null = null;
  let t = 0;
  while (!impact && t < 60) {
    impact = step(s, policy(s, worldW, pad.x), 1 / fps, worldW);
    t += 1 / fps;
  }
  return { impact, t, fuel: s.fuel, x: s.x };
}

describe('pendarat: fisika inti', () => {
  it('mendarat mulus di setiap landasan pada semua lebar dunia dan laju bingkai', () => {
    let fail = 0;
    for (const fps of [30, 60, 120]) {
      for (const worldW of [297, 500, 768, 1024, 1440, 1920]) {
        for (let i = 0; i < 3; i += 1) {
          const r = fly(worldW, i, fps);
          const score = r.impact?.kind === 'landed' ? scoreOf(r.fuel, r.impact.speed) : 0;
          if (r.impact?.kind !== 'landed' || r.impact.speed >= SOFT_LIMIT || score <= 0 || r.fuel <= 0) fail += 1;
        }
      }
    }
    expect(fail).toBe(0);
  });

  it('jatuh bebas tanpa dorong tetap tabrakan, bukan mendarat', () => {
    const worldW = 1024;
    const s = createState(worldW);
    let impact: Impact | null = null;
    let t = 0;
    while (!impact && t < 30) {
      impact = step(s, { thrust: false, left: false, right: false }, 1 / 60, worldW);
      t += 1 / 60;
    }
    expect(impact?.kind).toBe('crashed');
    expect(s.fuel).toBe(MAX_FUEL);
    expect(PX_PER_M).toBe(24);
  });
});
