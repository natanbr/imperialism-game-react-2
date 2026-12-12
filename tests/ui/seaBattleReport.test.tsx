// @vitest-environment jsdom
// FR-736, FR-737 (roadmap A4): a sea battle's News line opens the Sea Battle report: both squadrons, the player's first,
// each ship with its picture, hull bar and the pack's damaged or sunk mark; a win, a loss, a drawn battle seen from
// outside, a sinking and an older report without the ship list.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NewsPanel } from '@/components/HUD/index';
import { SeaBattleModal } from '@/components/navy/SeaBattleModal';
import { seaBattleView } from '@/components/navy/seaBattleView';
import { newsItems, type NavalEngagementEvent } from '@/components/gameText';
import { seaRegionAt } from '@/engine/map/seaRegions';
import { isDialogOpen } from '@/store/controls/overlaySlice';
import { useGameStore } from '@/store/rootStore';
import { ShipType } from '@/types/Navy';
import { TerrainType } from '@/types/Tile';
import { continent } from '../engine/armyFixtures';
import { text } from './domText';

const N1 = 'nation-1';
const N2 = 'nation-2';
const NAMES: Record<string, string> = { [N1]: 'Testland', [N2]: 'Valdoria', 'nation-3': 'Corvenia', 'p-x': 'Pellis' };
const nameOf = (id: string) => NAMES[id] ?? id;

/** Testland's Ship-of-the-Line and Frigate against Valdoria's two Frigates: one Valdorian Frigate sunk, one damaged. */
const battle = (over: Partial<NavalEngagementEvent> = {}): NavalEngagementEvent => ({
  type: 'naval-engagement', provinceId: 'p-x', seaId: '0-0', rounds: 3,
  sides: [
    { nationId: N1, firepower: 9, ships: [
      { id: 's1', type: ShipType.ShipOfTheLine, hullBefore: 65, hullAfter: 65 },
      { id: 's2', type: ShipType.Frigate, hullBefore: 35, hullAfter: 20 },
    ] },
    { nationId: N2, firepower: 3, ships: [
      { id: 'v1', type: ShipType.Frigate, hullBefore: 35, hullAfter: 0 },
      { id: 'v2', type: ShipType.Frigate, hullBefore: 30, hullAfter: 8 },
    ] },
  ],
  winnerId: N1, landing: 'none', ...over,
});

afterEach(cleanup);

describe('FR-736 the report, from each side', () => {
  it('a win: Victory at Sea!, our squadron first, each ship its hull and fate', () => {
    const view = seaBattleView(battle(), N1, nameOf, 'North Sea');
    expect(view.title).toBe('Sea Battle off Pellis');
    expect(view.place).toBe('Pellis, North Sea, 3 rounds');
    expect([view.resultText, view.tone]).toEqual(['Victory at Sea!', 'won']);
    expect(view.outcome).toBe("Testland holds the approach. Valdoria's survivors returned to berth.");
    expect(view.sides.map((s) => [s.name, s.firepower, s.losses])).toEqual([['Testland', 9, '1 ship damaged'], ['Valdoria', 3, '1 ship sunk, 1 damaged']]);
    expect(view.sides[0].ships!.map((s) => [s.name, s.fate, s.text])).toEqual([
      ['Ship-of-the-Line', 'unharmed', 'Unharmed, 65 of 65 hull'],
      ['Frigate', 'damaged', '15 damage, 20 of 35 hull left'],
    ]);
  });

  it('a loss: the same battle read by Valdoria is a Defeat at Sea!, its squadron first; a sinking reads Sunk', () => {
    const view = seaBattleView(battle(), N2, nameOf);
    expect([view.resultText, view.tone, view.place]).toEqual(['Defeat at Sea!', 'lost', 'Pellis, 3 rounds']);
    expect(view.sides.map((s) => s.nationId)).toEqual([N2, N1]);
    // v2 came in already worn (30 of 35): the bar is out of the type's full hull
    expect(view.sides[0].ships!.map((s) => [s.id, s.fate, s.text, s.hullAfter, s.hull])).toEqual([
      ['v1', 'sunk', 'Sunk', 0, 35],
      ['v2', 'damaged', '22 damage, 8 of 35 hull left', 8, 35],
    ]);
  });

  it('a drawn battle seen by a third power, and a report saved before the ship list', () => {
    const drawn = seaBattleView(battle({ winnerId: undefined }), 'nation-3', nameOf);
    expect([drawn.resultText, drawn.tone, drawn.outcome]).toEqual(['Drawn Battle', 'even', 'The approach is contested.']);
    expect(drawn.sides.map((s) => s.nationId)).toEqual([N1, N2]);
    expect(seaBattleView(battle(), 'nation-3', nameOf).resultText).toBe('Testland Won');
    const old = seaBattleView({ type: 'naval-engagement', provinceId: 'p-x', seaId: '0-0', landing: 'blocked', winnerId: N2,
      sides: [{ nationId: N1, firepower: 3 }, { nationId: N2, firepower: 6 }] }, N1, nameOf);
    expect(old.place).toBe('Pellis');
    expect(old.sides.map((s) => s.ships)).toEqual([undefined, undefined]);
    expect(old.outcome).toBe('Naval engagement off Pellis (Testland 3 against Valdoria 6 firepower). Valdoria holds the approach. Testland returned to berth intact. Landing blocked.');
  });
});

describe('FR-736 the News line opens it', () => {
  it('our battle and a battle between others are both buttons carrying their event', () => {
    const ours = battle();
    const others = battle({ sides: [{ ...ours.sides[0], nationId: 'nation-3' }, ours.sides[1]], winnerId: 'nation-3' });
    const items = newsItems([ours, others], N1, nameOf);
    expect(items.map((i) => i.seaBattle)).toEqual([ours, others]);
  });

  it('a click opens the report over the map: pictures, marks, result; Close returns, the game untouched', () => {
    const game = continent();
    const province = game.provinces.find((p) => p.ownerId === N1)!;
    const water = game.map.tiles.flat().find((t) => t.terrain === TerrainType.Water)!;
    const sea = seaRegionAt(game.map, water.id)?.name;
    const event = battle({ provinceId: province.id, seaId: water.id, landing: 'held' });
    useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, eventLog: [{ turn: 3, year: 1815, events: [event], treasuries: {} } as never] });
    const before = useGameStore.getState().game;
    render(<><NewsPanel /><SeaBattleModal /></>);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Naval engagement off ${province.name} after 3 rounds`) }));
    expect(isDialogOpen(useGameStore.getState())).toBe(true);

    const dialog = screen.getByRole('dialog', { name: `Sea Battle off ${province.name}` });
    expect(dialog.querySelector('[data-popup-banner] img')?.getAttribute('data-art')).toBe('navy/marks/sea-battle.png');
    expect(text(within(dialog).getByTestId('sea-battle-place'))).toBe([province.name, sea, '3 rounds'].filter(Boolean).join(', '));
    expect(text(within(dialog).getByTestId('sea-battle-result'))).toBe('Victory at Sea!');
    expect(text(within(dialog).getByTestId('sea-battle-outcome'))).toBe("Testland holds the approach. Valdoria's survivors returned to berth. Landing site held.");

    const [ourSide, theirSide] = within(dialog).getAllByTestId('sea-battle-side');
    expect(within(ourSide).getByRole('heading', { level: 3 }).textContent).toBe('Testland');
    expect(text(ourSide)).toContain('Firepower afloat 9 · 1 ship damaged');
    const theirShips = within(theirSide).getAllByTestId('sea-battle-ship');
    expect(theirShips.map((li) => li.dataset.fate)).toEqual(['sunk', 'damaged']);
    expect(theirShips.map((li) => li.querySelector('img')?.getAttribute('data-art'))).toEqual(['navy/frigate.png', 'navy/frigate.png']);
    // FR-737: the pack's marks, named for the ship's fate; an unharmed ship has none
    expect(within(theirShips[0]).getByTestId('sea-battle-mark').getAttribute('data-art')).toBe('navy/marks/sunk.png');
    expect(within(theirShips[0]).getByRole('img', { name: 'Sunk' })).toBeTruthy();
    expect(within(theirShips[1]).getByTestId('sea-battle-mark').getAttribute('data-art')).toBe('navy/marks/damaged.png');
    const ourShips = within(ourSide).getAllByTestId('sea-battle-ship');
    expect(within(ourShips[0]).queryByTestId('sea-battle-mark')).toBeNull();
    // hull bars: 65 of 65, 20 of 35; a sunk ship's bar is empty
    expect(ourShips.map((li) => (within(li).getByTestId('sea-battle-hull') as HTMLElement).style.width)).toEqual(['100%', `${(20 / 35) * 100}%`]);
    expect((within(theirShips[0]).getByTestId('sea-battle-hull') as HTMLElement).style.width).toBe('0%');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().seaBattleShown).toBeNull();
    expect(useGameStore.getState().game).toBe(before);
  });
});
