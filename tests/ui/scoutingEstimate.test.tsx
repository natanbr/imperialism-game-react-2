// @vitest-environment jsdom
// FR-903 (roadmap C2, owner decision Q-04; Imp1 rules 11 section 5.3 "... 3 units of unknown type"): the Scouting
// Report's dialog lists the regiment types made out with their counts, then the units of unknown type as a range
// ("Up to 2 units of unknown type", "1 to 3 units of unknown type"), and says how sharp the estimate is and what
// sharpens it ("Rough estimate. A consulate in Arvelia or a squadron of ours off Arvelia would sharpen it.", "Good
// estimate, helped by our embassy in Valdoria.", "Exact count, from our embassy in Arvelia and our squadron off
// Arvelia."). Its accessible description is the estimator and that line. "No army forces seen." only when exact and empty.
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { accuracyText, scoutingView, unknownUnitsText } from '@/components/army/scoutingView';
import { regimentCountText, scoutingEstimate, type Order } from '@/engine';
import { pairKey } from '@/engine/diplomacy/relations';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import type { RegimentType } from '@/types/Unit';
import { ShipType, type Fleet } from '@/types/Navy';
import { N1, tileAt } from '../engine/fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, NW2, SW2 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const ARVELIA_FOREST = '10-3';
const VALDORIA_CAPITAL = '14-9';
const ARVELIA_TITLE = 'Report on the army forces of Arvelia in the province of Arvelia';
let submitted: Order[] = [];

function show(game: GameState, tileId: string) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
  return render(<TileInfoPanel selectedTile={tileAt(game, tileId)} />);
}
const openReport = (title: string) => {
  fireEvent.click(within(screen.getByTestId('tile-info')).getByRole('button', { name: 'Scouting report' }));
  return screen.getByRole('dialog', { name: title });
};
const forcesOf = (dialog: HTMLElement) => within(within(dialog).getByRole('list', { name: 'Army forces seen' })).getAllByRole('listitem').map(li => text(li));
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean).map(id => text(document.getElementById(id)!)).join(' ');

const squadronOff = (s: GameState, provinceId: string): GameState => {
  const fleet: Fleet = {
    id: 'nation-1-scout', name: 'Scouting squadron', ownerNationId: N1, location: '0-0', aggression: 'normal',
    approach: { provinceId, seaId: '0-0' },
    ships: [{ id: 'nation-1-frigate', type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 }],
  };
  return { ...s, fleets: [...s.fleets, fleet], nations: s.nations.map(n => (n.id === N1 ? { ...n, fleets: [...n.fleets, fleet.id] } : n)) };
};
function mission(s: GameState, countryId: string, embassy = false): GameState {
  const key = pairKey(N1, countryId);
  const pair = s.diplomacy[key];
  return { ...s, diplomacy: { ...s.diplomacy, [key]: { ...pair, consulates: [...pair.consulates, N1], embassies: embassy ? [...pair.embassies, N1] : pair.embassies } } };
}
const crowded = (s: GameState = continent()) =>
  addRegiments(s, ARVELIA, ARVELIA_P, ['regulars', 'regulars', 'hussars', 'artillery', 'regulars', 'hussars', 'lightArtillery', 'regulars'] as RegimentType[]);

describe('FR-903 the unknown units line', () => {
  it('FR-903 a range reads "L to H", from nothing "Up to H", one wide of one "1 unit", nothing when none can be there', () => {
    expect(unknownUnitsText(1, 3)).toBe('1 to 3 units of unknown type');
    expect(unknownUnitsText(0, 2)).toBe('Up to 2 units of unknown type');
    expect(unknownUnitsText(0, 1)).toBe('Up to 1 unit of unknown type');
    expect(unknownUnitsText(3, 3)).toBe('3 units of unknown type');
    expect(unknownUnitsText(1, 1)).toBe('1 unit of unknown type');
    expect(unknownUnitsText(0, 0)).toBeUndefined();
  });
});

describe('FR-903 the Scouting Report shows the estimate', () => {
  it('FR-903 rough from our garrison: the types made out, then the unknown range, and what would sharpen it', () => {
    const game = crowded();
    const estimate = scoutingEstimate(game, N1, ARVELIA_P)!;
    expect(estimate.grade).toBe('rough');
    show(game, ARVELIA_FOREST);
    const dialog = openReport(ARVELIA_TITLE);
    expect(forcesOf(dialog)).toEqual([
      ...estimate.identified.map(f => regimentCountText(f.type, f.count)),
      unknownUnitsText(estimate.unknown.low, estimate.unknown.high),
    ]);
    const accuracy = 'Rough estimate. A consulate in Arvelia or a squadron of ours off Arvelia would sharpen it.';
    expect(text(within(dialog).getByTestId('scouting-accuracy'))).toBe(accuracy);
    expect(description(dialog)).toBe(`Estimated by our garrison in Testland North-East ${accuracy}`);
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(submitted).toEqual([]);
    expect(useGameStore.getState().game).toBe(game);
  });

  it('FR-903 good: a consulate, or the start embassy in a Great Power, names what helped', () => {
    expect(scoutingView(crowded(mission(continent(), ARVELIA)), N1, ARVELIA_P)!.accuracy).toBe('Good estimate, helped by our consulate in Arvelia.');
    const game = addRegiments(continent(), N1, NW2, ['regulars']);
    show(game, VALDORIA_CAPITAL);
    const dialog = openReport('Report on the army forces of Valdoria in the province of Valdoria South-West');
    expect(text(within(dialog).getByTestId('scouting-accuracy'))).toBe('Good estimate, helped by our embassy in Valdoria.');
    const view = scoutingView(game, N1, SW2)!;
    expect(forcesOf(dialog)).toEqual(view.forces);
    expect(view.forces.at(-1)).toMatch(/^(Up to 1 unit|\d+ to \d+ units) of unknown type$/);
  });

  it('FR-903 exact (embassy and squadron off the province): the true counts, no unknown line', () => {
    show(squadronOff(mission(continent(), ARVELIA, true), ARVELIA_P), ARVELIA_FOREST);
    const dialog = openReport(ARVELIA_TITLE);
    expect(forcesOf(dialog)).toEqual(['3 Minutemen']);
    expect(text(dialog)).not.toContain('unknown');
    expect(text(within(dialog).getByTestId('scouting-accuracy'))).toBe('Exact count, from our embassy in Arvelia and our squadron off Arvelia.');
  });

  it('FR-903 an empty province: rough reads "Up to 2 units of unknown type"; exact reads "No army forces seen."', () => {
    const empty = clearArmy(continent(), ARVELIA, ARVELIA_P);
    show(empty, ARVELIA_FOREST);
    expect(forcesOf(openReport(ARVELIA_TITLE))).toEqual(['Up to 2 units of unknown type']);
    expect(scoutingView(squadronOff(mission(empty, ARVELIA, true), ARVELIA_P), N1, ARVELIA_P)!.forces).toEqual([]);
  });

  it('FR-903 a province no squadron can lie off is told only of the consulate', () => {
    // Every province of the continent map touches the sea, so the inland case is the estimate with coastal false
    const rough = scoutingEstimate(continent(), N1, ARVELIA_P)!;
    expect(rough.coastal).toBe(true);
    expect(accuracyText({ ...rough, coastal: false }, 'Arvelia', 'Arvelia')).toBe('Rough estimate. A consulate in Arvelia would sharpen it.');
  });
});

describe('FR-1107 the Scouting Report on the Demo level', () => {
  const onDemo = (s: GameState): GameState => ({ ...s, difficulty: 'demo' });

  it('FR-1107 our garrison alone reads the exact count, no unknown line, and says it is the Demo level', () => {
    const game = onDemo(continent());
    show(game, ARVELIA_FOREST);
    const dialog = openReport(ARVELIA_TITLE);
    expect(forcesOf(dialog)).toEqual(['3 Minutemen']);
    expect(text(dialog)).not.toContain('unknown');
    const accuracy = 'Exact count on the Demo level.';
    expect(text(within(dialog).getByTestId('scouting-accuracy'))).toBe(accuracy);
    expect(description(dialog)).toBe(`Estimated by our garrison in Testland North-East ${accuracy}`);
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(submitted).toEqual([]);
    expect(useGameStore.getState().game).toBe(game);
  });

  it('FR-1107 a crowded province lists every type with its true count; the same state on Normal is rough', () => {
    const view = scoutingView(onDemo(crowded()), N1, ARVELIA_P)!;
    expect(view.forces).toEqual(['3 Minutemen', '4 Regulars', '2 Hussars', '1 Light Artillery', '1 Artillery']);
    expect(view.accuracy).toBe('Exact count on the Demo level.');
    expect(scoutingView(crowded(), N1, ARVELIA_P)!.accuracy).toMatch(/^Rough estimate\./);
  });

  it('FR-1107 helpers that reach 100 anyway read as on Normal; an empty province reads "No army forces seen."', () => {
    const sharp = squadronOff(mission(continent(), ARVELIA, true), ARVELIA_P);
    expect(scoutingView(onDemo(sharp), N1, ARVELIA_P)).toEqual(scoutingView(sharp, N1, ARVELIA_P));
    expect(scoutingView(onDemo(sharp), N1, ARVELIA_P)!.accuracy).toBe('Exact count, from our embassy in Arvelia and our squadron off Arvelia.');
    const empty = onDemo(clearArmy(continent(), ARVELIA, ARVELIA_P));
    show(empty, ARVELIA_FOREST);
    const dialog = openReport(ARVELIA_TITLE);
    expect(within(dialog).queryByRole('list', { name: 'Army forces seen' })).toBeNull();
    expect(text(dialog)).toContain('No army forces seen.');
  });
});
