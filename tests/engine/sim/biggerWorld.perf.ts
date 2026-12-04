// FR-849: an End Turn of a Large Random game with 7 Great Powers and 16 minors (the computer's Orders, then resolveTurn)
// stays fast. Measured with one worker (vitest.perf.config.ts).
import { expect, it } from 'vitest';
import { computerOrders } from '@/engine/ai/players';
import { newGame } from '@/engine/newGame';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { percentile } from './harness';

it('FR-849 a 7-power, 16-minor End Turn takes under 1 s at the 95th percentile and under 2 s at worst over 30 turns', () => {
  let state = newGame({ seed: 7, world: 'random', randomMapSize: 'large', greatPowers: 7, minorNations: 16, landEdition: 2 });
  const times: number[] = [];
  for (let turn = 0; turn < 30 && !state.gameOver; turn++) {
    const began = performance.now();
    const plan = computerOrders(state);
    state = resolveTurn(state, plan, state.seed).state;
    times.push(performance.now() - began);
  }
  const p95 = percentile(times, 95);
  const worst = Math.max(...times);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`FR-849 7 powers, 16 minors, seed 7: ${times.length} End Turns, mean ${mean.toFixed(0)} ms, p95 ${p95.toFixed(0)} ms, max ${worst.toFixed(0)} ms`);
  expect(times).toHaveLength(30);
  expect(p95).toBeLessThan(1_000);
  expect(worst).toBeLessThan(2_000);
});
