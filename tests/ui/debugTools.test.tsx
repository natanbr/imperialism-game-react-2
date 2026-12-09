// @vitest-environment jsdom
// Owner review round 2 (2026-11-30): "a Debug panel for free development and a display of the requirements met for each
// development phase"; the Driller hidden until it is discovered.
// FR-681: the Demo dashboard's free-development switch. FR-682: Tile Info lists each level's price and invention.
// FR-683: the University's Driller row waits for Oil Drilling.
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DebugDashboard } from '@/components/HUD/DebugDashboard';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { UniversityPanel } from '@/components/capital/UniversityPanel';
import { developmentSteps } from '@/components/tileSiteText';
import { newGame } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';
import { setTechnologies, setTile, tileAt } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const FARM = '2-5';
const RANGE = '3-2';
const continent = (difficulty: 'demo' | 'normal' = 'normal'): GameState => newGame({ seed: 1, world: 'continent', difficulty });
const show = (game: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) =>
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, ...ui });
const texts = (s: GameState, tileId: string) => developmentSteps(s, N1, tileAt(s, tileId))?.map(step => step.text);

describe('FR-682 each development level\'s requirements', () => {
  it('our farm: L1 owned (Seed Drill), L2 and L3 name the rules\' inventions, not yet required', () => {
    expect(texts(continent(), FARM)).toEqual([
      'L1: $100 · Seed Drill (owned)',
      'L2: $1,000 · Steel and Iron Plows (not yet required)',
      'L3: $5,000 · Mechanical Reaper (not yet required)',
    ]);
  });

  it('FR-997 in a game begun under the research rules every level\'s invention is needed', () => {
    expect(texts({ ...continent(), researchGates: true }, FARM)).toEqual([
      'L1: $100 · Seed Drill (owned)',
      'L2: $1,000 · Steel and Iron Plows (needed)',
      'L3: $5,000 · Mechanical Reaper (needed)',
    ]);
    expect(texts({ ...continent(), researchGates: true }, RANGE)?.[0]).toBe('L1: $100 · Feed Grasses (needed)');
  });

  it('a mine at L1: reached, then the inventions the engine needs today', () => {
    const s = setTechnologies(setTile(continent(), FARM, { terrain: TerrainType.Mountains, resource: { type: ResourceType.Coal, discovered: true, level: 1 } }), N1);
    const steps = developmentSteps(s, N1, tileAt(s, FARM))!;
    expect(steps.map(x => [x.text, x.met])).toEqual([
      ['L1: reached', true],
      ['L2: $1,000 · Square-Set Timbering (needed)', false],
      ['L3: $5,000 · Dynamite (needed)', false],
    ]);
  });

  it('no list for a rival\'s tile, an unknown deposit, the capital or a fixed-output tile', () => {
    const s = continent();
    expect(developmentSteps(s, 'nation-2', tileAt(s, FARM))).toBeUndefined();
    expect(developmentSteps(s, N1, tileAt(s, '2-9'))).toBeUndefined();
    const hidden = setTile(s, FARM, { resource: { type: ResourceType.Grain, discovered: false, level: 0 } });
    expect(developmentSteps(hidden, N1, tileAt(hidden, FARM))).toBeUndefined();
    const ranch = setTile(s, FARM, { terrain: TerrainType.HorseRanch });
    expect(developmentSteps(ranch, N1, tileAt(ranch, FARM))).toBeUndefined();
  });

  it('Tile Info folds the list to one line, the next level first', () => {
    const s = continent();
    show(s, { selectedTileId: RANGE });
    const { unmount } = render(<TileInfoPanel selectedTile={tileAt(s, RANGE)} />);
    const box = screen.getByTestId('tile-development');
    expect(box.tagName).toBe('DETAILS');
    expect(box.querySelector('summary')?.textContent).toBe('Next level: L1: $100 · Feed Grasses (not yet required)');
    expect(within(box).getAllByTestId('tile-development-step')).toHaveLength(3);
    unmount();
  });
});

describe('FR-681 the Demo dashboard switches on free development', () => {
  it('the box sends the order; the levels then read free; unticking restores the prices', () => {
    show(continent('demo'));
    const { unmount } = render(<DebugDashboard onClose={() => {}} />);
    const box = screen.getByTestId('debug-free-development') as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(useGameStore.getState().game.debug?.freeDevelopment).toEqual([N1]);
    expect((screen.getByTestId('debug-free-development') as HTMLInputElement).checked).toBe(true);
    expect(texts(useGameStore.getState().game, FARM)?.[1]).toBe('L2: free (Demo) · Steel and Iron Plows (skipped on Demo)');
    fireEvent.click(screen.getByTestId('debug-free-development'));
    expect(texts(useGameStore.getState().game, FARM)?.[1]).toBe('L2: $1,000 · Steel and Iron Plows (not yet required)');
    unmount();
  });
});

describe('FR-683 the Driller waits for Oil Drilling', () => {
  const university = (s: GameState) => render(<UniversityPanel game={s} nation={s.nations[0]} submitOrder={() => {}} />);
  it('no Driller row before Oil Drilling; the row once it is owned', () => {
    const s = continent();
    expect(s.nations[0].technologies).not.toContain('oilDrilling');
    const before = university(s);
    expect(screen.queryByTestId('university-driller')).toBeNull();
    expect(screen.getByTestId('university-farmer')).toBeTruthy();
    before.unmount();
    const after = university(setTechnologies(s, N1, ...(s.nations[0].technologies ?? []), 'oilDrilling'));
    expect(screen.getByTestId('university-driller')).toBeTruthy();
    after.unmount();
  });
});
