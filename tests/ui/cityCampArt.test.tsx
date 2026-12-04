// @vitest-environment jsdom
// FR-675 to FR-677 (play-test round 2026-11-30, owner: "city and camp not using the correct art resources"): a town seat
// draws the pack's town, the seat's mark is the pack's town mark of its state, and the army chip shows the pack's camp
// (by its regiments) and militia instead of Game Icons.
import { describe, expect, it } from 'vitest';
import { render, within } from '@testing-library/react';
import { MapView } from '@/components/MapView';
import { artFileOf, campArt, MARK_ART, seatTileArt, TOWN_STATUS_ART } from '@/components/art/inkArt';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { TerrainType } from '@/types/Tile';
import { addRegiments, continent, NW1 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';

failOnActWarnings();

const N1 = 'nation-1';
const show = (game: GameState) => useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
const tileEl = (container: HTMLElement, id: string) => container.querySelector(`[data-tile-id="${id}"]`) as HTMLElement;
const NW_SEAT = '4-4';
const CAPITAL = '2-9';
const ARVELIA_SEAT = '11-4';

describe('FR-677 the army chip draws the pack camp and militia', () => {
  it('the camp grows with the regiments: 1, 2, 3, then 4 or more', () => {
    expect([1, 2, 3, 4, 9].map((n) => artFileOf(campArt(n)))).toEqual(
      ['army/camp-1.png', 'army/camp-2.png', 'army/camp-3.png', 'army/camp-4.png', 'army/camp-4.png']);
  });

  it('on the map: no Game Icon in any chip; regiments show their camp, militia the militia mark', () => {
    const game = addRegiments(continent(), N1, NW1, ['regulars', 'regulars']);
    show(game);
    const { container, unmount } = render(<MapView />);
    expect(container.querySelector('[data-testid="army-marker"] [data-icon]')).toBeNull();
    const chip = within(tileEl(container, NW_SEAT)).getByTestId('army-marker');
    expect(within(chip).getByTestId('army-camp').getAttribute('data-art')).toBe('army/camp-2.png');
    expect(within(chip).getByTestId('army-militia-art').getAttribute('data-art')).toBe(artFileOf(MARK_ART.militia));
    // A militia-only seat: the militia mark alone
    const militiaOnly = within(tileEl(container, ARVELIA_SEAT)).getByTestId('army-marker');
    expect(within(militiaOnly).queryByTestId('army-camp')).toBeNull();
    expect(within(militiaOnly).getByTestId('army-militia-art')).toBeTruthy();
    unmount();
  });
});

describe('FR-675 FR-676 the town seat and its mark', () => {
  it('a seat that is not a capital draws the town; the capital keeps its own picture', () => {
    expect(artFileOf(seatTileArt({ terrain: TerrainType.HardwoodForest }, true)!)).toBe('terrain/town.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.Capital }, true)!)).toBe('terrain/capital.png');
    expect(artFileOf(seatTileArt({ terrain: TerrainType.Desert }, false)!)).toBe('terrain/desert.png');
  });

  it('on the map: the town picture at its size on our town seat (FR-733: a hamlet until connected), and each seat mark is a pack picture of its state', () => {
    show(continent());
    const { container, unmount } = render(<MapView />);
    const icon = (id: string) => tileEl(container, id).querySelector('[data-testid="tile-icon"]')?.getAttribute('data-art');
    expect(icon(NW_SEAT)).toBe('terrain/town-hamlet.png');
    expect(icon(CAPITAL)).toBe('terrain/capital.png');
    const marks = [...container.querySelectorAll('[data-testid="town-marker"]')];
    expect(marks).toHaveLength(12);
    const states = new Set(Object.values(TOWN_STATUS_ART).map(artFileOf));
    for (const mark of marks) expect(states.has(mark.querySelector('img')?.getAttribute('data-art') ?? '')).toBe(true);
    // Our town is Idle on turn 1; a rival's seat shows the plain seat mark
    expect(tileEl(container, NW_SEAT).querySelector('[data-testid="town-marker"] img')?.getAttribute('data-art')).toBe('map-ui/town-idle.png');
    expect(tileEl(container, '16-4').querySelector('[data-testid="town-marker"] img')?.getAttribute('data-art')).toBe('map-ui/town-seat.png');
    expect(marks.some((m) => /[○◐●×⌂]/.test(m.textContent ?? ''))).toBe(false);
    unmount();
  });
});
