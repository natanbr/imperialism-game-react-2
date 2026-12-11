// @vitest-environment jsdom
// FR-650 (M18l; Imp1 Scouting Report, rules 11 section 5.3): Tile Info of another country's province offers "Scouting
// report". Available, it opens a dialog "Report on the army forces of [country] in the province of [name]" with the
// owner's regiments there by type and count (or "No army forces seen."), the estimator ("Estimated by our garrison in
// Testland North-East", "... by our army in ...", "... by our fleet off ...") and OK. Unavailable, the button is disabled
// and says why: "We cannot scout this province without a nearby ship or neighboring armies." Our own province, a tile
// without a province and Two islands offer no report. Opening and closing it sends no Order and leaves the game as it was.
// FR-903 (roadmap C2, Q-04): the forces are the fogged estimate; the cases that read exact counts here are sharpened to
// an exact one (our embassy in the owner and a squadron of ours off the province; tests/ui/scoutingEstimate.test.tsx).
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { TileInfoPanel } from '@/components/TileInfoPanel';
import { attackView } from '@/components/army/attackView';
import { newGame, resolveTurn, tryApplyOrder, type Order } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { GameState } from '@/types/GameState';
import { ShipType, type Fleet } from '@/types/Navy';
import { pairKey } from '@/engine/diplomacy/relations';
import { N1, N2, setWarehouse, tileAt } from '../engine/fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, continent, idOf, NE1, NE2, NW2, SW2, withoutOwner } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const ARVELIA_FOREST = '10-3';
const VALDORIA_CAPITAL = '14-9';
const SUNDMARK_CAPITAL = '12-9';
const REFUSAL = 'We cannot scout this province without a nearby ship or neighboring armies.';
let submitted: Order[] = [];

function show(game: GameState, tileId: string) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1 });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({ submitOrder: (order: Order) => (submitted.push(order), submitOrder(order)) });
  return render(<TileInfoPanel selectedTile={tileAt(game, tileId)} />);
}

const scoutButton = () => within(screen.getByTestId('tile-info')).queryByRole('button', { name: 'Scouting report' });
const report = (name: string) => screen.getByRole('dialog', { name });
const forcesOf = (dialog: HTMLElement) => within(within(dialog).getByRole('list', { name: 'Army forces seen' })).getAllByRole('listitem').map(li => text(li));
/** The element's accessible description: the text of every element its aria-describedby names. */
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean).map(id => text(document.getElementById(id)!)).join(' ');
/** The order applied as a player's own would be (accepted, queued for settlement). */
function accepted(s: GameState, order: Order): GameState {
  const { state, result } = tryApplyOrder(s, order);
  expect(result).toEqual({ ok: true });
  return state;
}

const squadronOff = (s: GameState, provinceId: string): GameState => {
  const fleet: Fleet = {
    id: 'nation-1-scout', name: 'Scouting squadron', ownerNationId: N1, location: '0-0', aggression: 'normal',
    approach: { provinceId, seaId: '0-0' },
    ships: [{ id: 'nation-1-frigate', type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 }],
  };
  return { ...s, fleets: [fleet], nations: s.nations.map(n => (n.id === N1 ? { ...n, fleets: [fleet.id] } : n)) };
};

/**
 * FR-903: an exact estimate of `provinceId` (FR-900: embassy 30 + squadron 30 + base 40): our embassy in its owner and a
 * squadron of ours lying off it. A garrison or army of ours that borders it stays the estimator.
 */
function sharpened(s: GameState, provinceId: string): GameState {
  const ownerId = s.provinces.find(p => p.id === provinceId)!.ownerId!;
  const key = pairKey(N1, ownerId);
  const pair = s.diplomacy[key];
  const fleet: Fleet = {
    id: `nation-1-scout-${provinceId}`, name: 'Scouting squadron', ownerNationId: N1, location: '0-0', aggression: 'normal',
    approach: { provinceId, seaId: '0-0' },
    ships: [{ id: `nation-1-frigate-${provinceId}`, type: ShipType.Frigate, firepower: 3, range: 5, armour: 10, hull: 35, battleMove: 4, speed: 3, experience: 0 }],
  };
  return {
    ...s,
    diplomacy: { ...s.diplomacy, [key]: { ...pair, consulates: [...new Set([...pair.consulates, N1])], embassies: [...new Set([...pair.embassies, N1])] } },
    fleets: [...s.fleets, fleet],
    nations: s.nations.map(n => (n.id === N1 ? { ...n, fleets: [...n.fleets, fleet.id] } : n)),
  };
}
const ROUGH_ARVELIA = 'Rough estimate. A consulate in Arvelia or a squadron of ours off Arvelia would sharpen it.';

describe('FR-650 the Scouting report in Tile Info', () => {
  it('FR-650 FR-903 a bordering minor with three Minutemen: our garrison estimates them roughly; OK closes, sends nothing, changes nothing', () => {
    const game = continent();
    show(game, ARVELIA_FOREST);
    const button = scoutButton()!;
    expect(button).toBeTruthy();
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-describedby')).toBeNull();
    button.focus();
    fireEvent.click(button);

    const dialog = report('Report on the army forces of Arvelia in the province of Arvelia');
    // Seed 1, turn 1: one Minuteman made out, the other two among the unknown units (the estimate is pinned per seed and turn)
    expect(forcesOf(dialog)).toEqual(['1 Minuteman', '1 to 3 units of unknown type']);
    expect(text(dialog)).toContain('Estimated by our garrison in Testland North-East');
    expect(text(dialog)).toContain(ROUGH_ARVELIA);
    const ok = within(dialog).getByRole('button', { name: 'OK' });
    expect(document.activeElement).toBe(ok);
    fireEvent.click(ok);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(scoutButton());

    expect(submitted).toEqual([]);
    expect(useGameStore.getState().game).toBe(game);
    expect(useGameStore.getState().ordersThisTurn).toEqual([]);
  });

  it('FR-650 the forces list keeps its list role where list-style: none would drop it (Safari)', () => {
    show(continent(), ARVELIA_FOREST);
    fireEvent.click(scoutButton()!);
    const dialog = report('Report on the army forces of Arvelia in the province of Arvelia');
    expect(within(dialog).getByRole('list', { name: 'Army forces seen' }).getAttribute('role')).toBe('list');
  });

  it('FR-650 a report that becomes unavailable while open closes, and does not reopen by itself when scouting is possible again', () => {
    const game = continent();
    show(game, ARVELIA_FOREST);
    fireEvent.click(scoutButton()!);
    expect(report('Report on the army forces of Arvelia in the province of Arvelia')).toBeTruthy();
    // Our garrison in Testland North-East leaves (hand-built): no one of ours borders Arvelia
    act(() => useGameStore.setState({ game: clearArmy(game, N1, NE1) }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(scoutButton()!.hasAttribute('disabled')).toBe(true);
    // It is back: the button is enabled again and only a click opens the report
    act(() => useGameStore.setState({ game }));
    expect(scoutButton()!.hasAttribute('disabled')).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-650 Escape closes the report too', () => {
    show(continent(), ARVELIA_FOREST);
    fireEvent.click(scoutButton()!);
    const dialog = report('Report on the army forces of Arvelia in the province of Arvelia');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-650 FR-903 an empty province counted exactly: "No army forces seen."', () => {
    show(sharpened(clearArmy(continent(), ARVELIA, ARVELIA_P), ARVELIA_P), ARVELIA_FOREST);
    fireEvent.click(scoutButton()!);
    const dialog = report('Report on the army forces of Arvelia in the province of Arvelia');
    expect(text(dialog)).toContain('No army forces seen.');
    expect(within(dialog).queryByRole('list', { name: 'Army forces seen' })).toBeNull();
  });

  it('FR-650 a far province: the action is disabled and says why; a click opens nothing', () => {
    show(continent(), VALDORIA_CAPITAL);
    const button = scoutButton()!;
    expect(button.hasAttribute('disabled')).toBe(true);
    const reason = document.getElementById(button.getAttribute('aria-describedby')!)!;
    expect(text(reason)).toBe(REFUSAL);
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(submitted).toEqual([]);
  });

  it('FR-650 FR-903 a Great Power province with mixed regiments, seen by our army: an exact count equals the Attack preview\'s defenders', () => {
    const game = sharpened(addRegiments(continent(), N1, NW2, ['regulars']), SW2);
    show(game, VALDORIA_CAPITAL);
    fireEvent.click(scoutButton()!);
    const dialog = report('Report on the army forces of Valdoria in the province of Valdoria South-West');
    expect(forcesOf(dialog)).toEqual(['4 Minutemen', '2 Regulars', '1 Artillery']);
    expect(text(dialog)).toContain('Estimated by our army in Valdoria North-West');
    const defenders = attackView(game, N1, { fromProvinceId: NW2, toProvinceId: SW2, regimentIds: [] }).defenders;
    const counts = new Map<string, number>();
    // FR-1131: the capital's fort gun is no regiment; the report counts regiments
    expect(defenders.filter((d) => d.fortGun).map((d) => d.name)).toEqual(['Fort gun 1']);
    for (const d of defenders.filter((d) => !d.fortGun)) counts.set(d.typeName, (counts.get(d.typeName) ?? 0) + 1);
    expect([...forcesOf(dialog)].sort()).toEqual([...counts].map(([name, n]) => `${n} ${name}`).sort());
  });

  it('FR-650 scouting by ship: a squadron of ours off the island Sundmark', () => {
    // Our embassy in Sundmark makes the squadron's estimate exact (FR-900: 40 + 30 + 30)
    const embassy = (s: GameState): GameState => {
      const key = pairKey(N1, 'minor-2');
      return { ...s, diplomacy: { ...s.diplomacy, [key]: { ...s.diplomacy[key], consulates: [N1], embassies: [N1] } } };
    };
    show(embassy(squadronOff(continent(), 'province-minor-2')), SUNDMARK_CAPITAL);
    fireEvent.click(scoutButton()!);
    const dialog = report('Report on the army forces of Sundmark in the province of Sundmark');
    expect(forcesOf(dialog)).toEqual(['3 Minutemen']);
    expect(text(dialog)).toContain('Estimated by our fleet off Sundmark');
  });

  it('FR-650 a province with no owner (a damaged save) offers no report, though our garrison borders it (Codex task 66)', () => {
    // Was: "Report on the army forces of undefined in the province of Arvelia"
    show(withoutOwner(continent(), ARVELIA_P), ARVELIA_FOREST);
    expect(scoutButton()).toBeNull();
    expect(text(screen.getByTestId('tile-info'))).not.toContain('Scouting report');
  });

  it('NR-041 FR-497 a rival\'s accepted march, recruit and grant leave the open report as it was, in Normal and Demo; the march shows at settlement (Codex task 66)', () => {
    // Our Regulars in Valdoria North-West see Valdoria South-West and North-East; Valdoria gets the armaments a recruit takes
    // Exact counts (FR-903) in both provinces, so the arriving Regulars are sure to be listed
    const game = sharpened(sharpened(setWarehouse(addRegiments(continent(), N1, NW2, ['regulars']), N2, { armaments: 4 }), SW2), NE2);
    let pending = accepted(game, { kind: 'moveArmy', nationId: N2, fromProvinceId: SW2, regimentIds: [idOf(game, N2, '1st Regulars')], toProvinceId: NE2 });
    pending = accepted(pending, { kind: 'setRecruitment', nationId: N2, regiment: 'regulars', count: 1 });
    pending = accepted(pending, { kind: 'giveGrant', nationId: N2, targetId: N1, amount: 1000, locked: false });
    expect(pending.intents.length).toBeGreaterThan(game.intents.length);
    const northEast = game.provinces.find(p => p.id === NE2)!;
    const reads = [
      { tileId: VALDORIA_CAPITAL, title: 'Report on the army forces of Valdoria in the province of Valdoria South-West', forces: ['4 Minutemen', '2 Regulars', '1 Artillery'] },
      { tileId: northEast.seatTileId, title: 'Report on the army forces of Valdoria in the province of Valdoria North-East', forces: ['4 Minutemen'] },
    ];
    for (const { tileId, title, forces } of reads) {
      const { unmount } = show(game, tileId);
      fireEvent.click(scoutButton()!);
      const seen = () => {
        const dialog = report(title);
        return { text: text(dialog), description: description(dialog), html: dialog.outerHTML };
      };
      const before = seen();
      expect(forcesOf(report(title))).toEqual(forces);
      expect(before.description).toMatch(/^Estimated by our army in Valdoria North-West Exact count, from our embassy in Valdoria and our squadron off Valdoria (South-West|North-East)\.$/);
      for (const difficulty of ['normal', 'demo'] as const) {
        act(() => useGameStore.setState({ game: { ...pending, difficulty } }));
        expect(seen()).toEqual(before);
      }
      unmount();
    }
    // At settlement the 1st Regulars have arrived in the North-East; the open report there lists them
    const settled = resolveTurn(pending, {}).state;
    show(game, northEast.seatTileId);
    fireEvent.click(scoutButton()!);
    act(() => useGameStore.setState({ game: settled }));
    const dialog = report('Report on the army forces of Valdoria in the province of Valdoria North-East');
    expect(forcesOf(dialog)).toEqual(['4 Minutemen', '1 Regular']);
    expect(description(dialog)).toBe('Estimated by our army in Valdoria North-West Exact count, from our embassy in Valdoria and our squadron off Valdoria North-East.');
  });

  it('FR-650 our own province offers no report', () => {
    show(continent(), '2-9');
    expect(scoutButton()).toBeNull();
    expect(text(screen.getByTestId('tile-info'))).not.toContain('Scouting report');
  });

  it('FR-650 Two islands has no provinces: no action on the rival\'s land', () => {
    const islands = newGame({ seed: 1, world: 'two-islands' });
    const rivalTile = islands.map.tiles.flat().find(t => t.ownerNationId === N2)!;
    show(islands, rivalTile.id);
    expect(text(screen.getByTestId('tile-owner'))).toBe('Owner: Valdoria');
    expect(scoutButton()).toBeNull();
  });
});
