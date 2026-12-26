// @vitest-environment jsdom
// FR-738 (roadmap A5): toasts have four tones, the two new ones with the pack's status/warning and status/success
// pictures, and the game uses them: a warning toast for each shortfall as a turn starts (the meal, the upkeep).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { Toasts, TOAST_MS } from '@/components/Toasts';
import { NOTICE_ART, artFileOf } from '@/components/art/inkArt';
import { foodWarningText } from '@/components/gameText';
import { turnStartWarnings } from '@/store/controls/turnStartWarnings';
import { selectFoodForecast } from '@/store/selectors';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import type { GameState } from '@/types/GameState';
import { emptyWarehouse, N1, setTreasury, withoutFreight } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

/** The state End Turn lands on, when a test stubs the turn; null runs the engine. */
const stub = vi.hoisted(() => ({ lands: null as unknown }));
vi.mock('@/engine', async (original) => {
  const engine = await original<typeof import('@/engine')>();
  const resolveTurnOrAsk: typeof engine.resolveTurnOrAsk = (...args) =>
    stub.lands ? { kind: 'settled', state: stub.lands as GameState, events: [], navalEngagements: [] } : engine.resolveTurnOrAsk(...args);
  return { ...engine, resolveTurnOrAsk };
});

failOnActWarnings();

function show(game: GameState) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
}
const arts = (el: Element) => [...el.querySelectorAll('img')].map((img) => artFileOf(img.getAttribute('src') ?? ''));
const toast = (tone: string) => screen.getAllByTestId('toast').find((t) => t.getAttribute('data-tone') === tone)!;

afterEach(() => {
  stub.lands = null;
  vi.useRealTimers();
});

describe('FR-738 warning and success toasts', () => {
  it('FR-738 each tone shows its own pack picture: error, warning, success, info', () => {
    show(newGame({ seed: 1 }));
    render(<Toasts />);
    act(() => {
      for (const tone of ['error', 'warning', 'success', 'info'] as const) useGameStore.getState().showToast(`A ${tone}`, tone);
    });
    expect(NOTICE_ART.warning).toMatch(/status\/warning\.png$/);
    expect(NOTICE_ART.success).toMatch(/status\/success\.png$/);
    for (const tone of ['error', 'warning', 'success', 'info'] as const) expect(arts(toast(tone)), tone).toEqual([artFileOf(NOTICE_ART[tone])]);
  });

  it('FR-738 a warning and a success go to the polite region and leave after 6 s like a note; the error stays', () => {
    vi.useFakeTimers();
    show(newGame({ seed: 1 }));
    render(<Toasts />);
    act(() => {
      useGameStore.getState().showToast('Short', 'warning');
      useGameStore.getState().showToast('Done', 'success');
      useGameStore.getState().showToast('Refused', 'error');
    });
    const polite = screen.getByTestId('toast-notes');
    expect(within(polite).getAllByTestId('toast-text').map((t) => t.textContent)).toEqual(['Short', 'Done']);
    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(screen.getAllByTestId('toast-text').map((t) => t.textContent)).toEqual(['Refused']);
  });

  it('FR-738 CSS: the warning has the amber edge on pale amber, the success the green edge on pale green', () => {
    const css = readFileSync(join(process.cwd(), 'src/app/components/Toasts.module.css'), 'utf8');
    expect(css).toMatch(/\.warning \{[^}]*background: var\(--color-bg-warn\);[^}]*border-color: var\(--color-warn\);/);
    expect(css).toMatch(/\.success \{[^}]*background: var\(--color-bg-good\);[^}]*border-color: var\(--color-good\);/);
  });
});

describe('FR-738 a turn starts with a warning for each shortfall', () => {
  // A short meal (no food in the warehouse, no Fish freight: FR-616) and no cash for the upkeep
  const short = () => setTreasury(emptyWarehouse(withoutFreight(newGame({ seed: 1, world: 'continent' }), N1), N1), N1, 0);

  it('FR-738 turnStartWarnings gives the HUD\'s food line, then the upkeep line; nothing for a fed, paid nation', () => {
    show(short());
    const warnings = turnStartWarnings(useGameStore.getState().game, N1);
    expect(warnings[0]).toBe(foodWarningText(selectFoodForecast(useGameStore.getState())));
    expect(warnings[0]).toMatch(/^Food is short: /);
    expect(warnings[1]).toMatch(/^Army upkeep of /);
    show(newGame({ seed: 1, world: 'continent' }));
    expect(turnStartWarnings(useGameStore.getState().game, N1)).toEqual([]);
  });

  it('FR-738 End Turn into a short turn shows the warnings as warning toasts; a fed turn shows none', () => {
    vi.useFakeTimers();
    // The turn resolution itself is stubbed: it lands on a turn that is short, whatever the engine would make of it
    show(newGame({ seed: 1, world: 'continent' }));
    stub.lands = { ...short(), turn: 2 };
    act(() => useGameStore.getState().endTurn());
    const expected = turnStartWarnings(useGameStore.getState().game, N1);
    expect(expected.length).toBeGreaterThan(0);
    expect(useGameStore.getState().toasts.map((t) => [t.tone, t.text])).toEqual(expected.map((t) => ['warning', t]));

    stub.lands = null;
    show(newGame({ seed: 1, world: 'continent' }));
    act(() => useGameStore.getState().endTurn());
    expect(useGameStore.getState().toasts).toEqual([]);
    act(() => vi.runAllTimers());
  });

  it('FR-738 none after the game ends, short or not; the real advanceTurn shows none', () => {
    vi.useFakeTimers();
    show(newGame({ seed: 1, world: 'continent' }));
    const over = { ...short(), turn: 2, gameOver: newGame({ seed: 1 }).gameOver ?? ({} as never) } as GameState;
    expect(turnStartWarnings(over, N1).length).toBeGreaterThan(0);
    stub.lands = over;
    act(() => useGameStore.getState().endTurn());
    expect(useGameStore.getState().game).toBe(over);
    expect(useGameStore.getState().toasts).toEqual([]);

    show(short());
    act(() => useGameStore.getState().advanceTurn());
    expect(useGameStore.getState().toasts).toEqual([]);
    act(() => vi.runAllTimers());
  });
});
