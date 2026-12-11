// FR-1151 (J3): an End Turn of the original's world, 7 Great Powers of 8 provinces and 16 minors of 4 (the computer's
// Orders, then resolveTurn), stays under about 2 s. Measured with one worker (vitest.perf.config.ts). Seed 7 measured on
// 2026-12-11 with other agents on the machine: newGame 141 ms, 30 End Turns mean 447 ms, p95 693 ms, max 755 ms.
import { expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import { newGame } from '@/engine/newGame';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { percentile } from './harness';

it('FR-1151 an End Turn of the original\'s world takes under 1.5 s at the 95th percentile and under 2 s at worst over 30 turns', () => {
  const began = performance.now();
  let state = newGame({ seed: 7, world: 'random', randomMapSize: 'original', landEdition: CURRENT_LAND_EDITION, levelStart: true, computerDiplomacy: true });
  const start = performance.now() - began;
  const times: number[] = [];
  for (let turn = 0; turn < 30 && !state.gameOver; turn++) {
    const t = performance.now();
    state = resolveTurn(state, computerOrders(state), state.seed).state;
    times.push(performance.now() - t);
  }
  const p95 = percentile(times, 95);
  const worst = Math.max(...times);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`FR-1151 original's world, seed 7: newGame ${start.toFixed(0)} ms; ${times.length} End Turns, mean ${mean.toFixed(0)} ms, p95 ${p95.toFixed(0)} ms, max ${worst.toFixed(0)} ms`);
  expect(start).toBeLessThan(1_000);
  expect(times).toHaveLength(30);
  expect(p95).toBeLessThan(1_500);
  expect(worst).toBeLessThan(2_000);
});
