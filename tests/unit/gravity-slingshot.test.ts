import { describe, expect, it } from 'vitest';
import { wrap } from '../../src/engine/math';
import { LEVELS } from '../../src/games/gravity-slingshot/levels';
import { STEP, TIME_LIMIT, createShip, defaultAim, launchSpeed, outcomeOf, stepShip } from '../../src/games/gravity-slingshot/physics';
import type { Aim, Level } from '../../src/games/gravity-slingshot/types';

function fly(level: Level, aim: Aim): { outcome: string | null; t: number } {
  const ship = createShip(level, aim);
  let outcome: string | null = null;
  let t = 0;
  while (!outcome && t < TIME_LIMIT + 1) {
    stepShip(ship, level.planets, STEP);
    t += STEP;
    outcome = outcomeOf(ship, level);
  }
  return { outcome, t };
}

// Tombol panah mengubah sudut 2 derajat dan daya 0.04; daya penuh butuh 5 kali ArrowUp dari 0.8.
function keyboardAim(level: Level, presses: number): Aim {
  return { angle: wrap(defaultAim(level).angle + presses * 2, 0, 360), power: 1 };
}

describe('ketapel gravitasi: level', () => {
  it('setiap level punya bidikan yang dapat dicapai tombol panah', () => {
    const rows: string[] = [];
    for (let i = 0; i < LEVELS.length; i += 1) {
      const level = LEVELS[i];
      if (!level) throw new Error('level hilang');
      const wins: number[] = [];
      for (let presses = -30; presses <= 30; presses += 1) {
        if (fly(level, keyboardAim(level, presses)).outcome === 'won') wins.push(presses);
      }
      rows.push(`level ${i + 1} ${level.name}: ${wins.join(',')}`);
      expect(wins.length, `level ${i + 1} ${level.name} tidak punya bidikan yang menang`).toBeGreaterThan(0);
    }
    expect(rows).toHaveLength(5);
  });

  it('bidikan bawaan lurus ke target menabrak planet, bukan langsung menang', () => {
    const level = LEVELS[0];
    if (!level) throw new Error('level hilang');
    const result = fly(level, defaultAim(level));
    expect(result.outcome).toBe('crash');
  });

  it('daya 100 persen meluncur lebih kencang daripada daya minimum', () => {
    expect(launchSpeed(1)).toBeGreaterThan(launchSpeed(0.08));
    expect(launchSpeed(0.08)).toBeGreaterThan(0);
    expect(launchSpeed(2)).toBe(launchSpeed(1));
  });
});
