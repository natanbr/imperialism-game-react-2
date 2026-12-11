// J10 (OC-17; rules 08 §3, §6: "5 Ships of the Line give an Admiral and a free SoL; the flagship is the best ship
// available"): the Admiral (FR-1194) and his initiative in a sea battle (FR-1195), under rules "j10" (FR-1198).
import { describe, expect, it } from 'vitest';
import { WARSHIPS } from '@/definisions/ships';
import { ADMIRAL, admiralSystem } from '@/engine/systems/shipyardSystem';
import { seaBattle } from '@/engine/navy/battle';
import { withFleets } from '@/engine/navy/fleets';
import { createTurnContext, type GameEvent } from '@/engine/turn/context';
import type { GameState, RulesRevision } from '@/types/GameState';
import { ShipType, type Fleet, type Ship } from '@/types/Navy';
import { N1, N2, deepFreeze } from './fixtures';
import { continent } from './armyFixtures';

const sol = (id: string, changes: Partial<Ship> = {}): Ship => ({ ...WARSHIPS.shipOfTheLine, id, experience: 0, ...changes });
const frigate = (id: string, changes: Partial<Ship> = {}): Ship => ({ ...WARSHIPS.frigate, id, experience: 0, ...changes });
const squadron = (nationId: string, ships: Ship[], changes: Partial<Fleet> = {}): Fleet => ({
  id: `fleet-${nationId}-${changes.approach ? 'sea' : 'home'}`, name: 'squadron', ownerNationId: nationId, location: 'berth', aggression: 'normal', ships, ...changes,
});
const atSea: Partial<Fleet> = { approach: { provinceId: 'province-minor-2', seaId: '0-0' }, location: '0-0' };
const sols = (n: number, prefix = 's') => Array.from({ length: n }, (_, i) => sol(`${prefix}${i + 1}`));

function run(s: GameState, rulesRevision?: RulesRevision) {
  const events: GameEvent[] = [];
  const ctx = createTurnContext({ turn: s.turn, seed: 1, emit: e => events.push(e), ...(rulesRevision && { rulesRevision }) });
  return { state: admiralSystem(deepFreeze(s), ctx), events };
}

describe('FR-1194 five Ships-of-the-Line earn an Admiral and a flagship', () => {
  it('FR-1194 the threshold is 5 Ships-of-the-Line; the Admiral gives 1 initiative', () => {
    expect(ADMIRAL).toEqual({ shipsOfTheLine: 5, name: '1st Admiral', initiativeBonus: 1 });
  });

  it('FR-1194 at 5: a free flagship Ship-of-the-Line joins the home squadron, which gets the Admiral; once a game', () => {
    const s = withFleets(continent(), [squadron(N1, sols(5))]);
    const { state, events } = run(s);
    const home = state.fleets.find(f => f.ownerNationId === N1)!;
    expect(home.ships).toHaveLength(6);
    expect(home.ships.filter(ship => ship.flagship).map(ship => [ship.type, ship.hull])).toEqual([[ShipType.ShipOfTheLine, 65]]);
    expect(home.admiral).toEqual({ name: '1st Admiral', initiativeBonus: 1, experience: 0 });
    expect(state.nations.find(n => n.id === N1)!.admiralAwarded).toBe(true);
    expect(events).toEqual([{ type: 'admiral-awarded', nationId: N1, fleetId: home.id, name: '1st Admiral' }]);
    // once: a sixth and seventh ship earn nothing more
    const again = run(state);
    expect(again.state).toBe(state);
    expect(again.events).toEqual([]);
  });

  it('FR-1194 four are not enough; frigates do not count', () => {
    const s = withFleets(continent(), [squadron(N1, [...sols(4), frigate('f1'), frigate('f2')])]);
    expect(run(s).events).toEqual([]);
  });

  it('FR-1194 ships at sea count; the flagship and the Admiral wait at the home berth (a squadron made there when none)', () => {
    const s = withFleets(continent(), [squadron(N1, sols(5), atSea)]);
    const { state } = run(s);
    const home = state.fleets.find(f => f.ownerNationId === N1 && !f.approach)!;
    expect(home.ships.map(ship => ship.flagship)).toEqual([true]);
    expect(home.admiral?.name).toBe('1st Admiral');
    expect(state.fleets.find(f => f.approach)!.admiral).toBeUndefined();
    expect(state.nations.find(n => n.id === N1)!.fleets).toEqual(state.fleets.filter(f => f.ownerNationId === N1).map(f => f.id));
  });

  it('FR-1198 a turn replayed under "j11" awards no Admiral', () => {
    const s = withFleets(continent(), [squadron(N1, sols(5))]);
    expect(run(s, 'j11').state).toBe(s);
  });
});

describe('FR-1195 the Admiral\'s squadron fires first on equal range', () => {
  const always = { next: () => 0 }; // every shot hits
  const killer = (id: string) => frigate(id, { firepower: 50 }); // one hit sinks a frigate (50 - 10 >= 35)
  it('FR-1195 without an Admiral equal ranges fire together and both sink; with one, his side sinks the other first', () => {
    const left = squadron(N1, [killer('a')], atSea);
    const right = squadron(N2, [killer('b')], atSea);
    const plain = seaBattle(left, right, always);
    expect([plain.afterLeft.ships.length, plain.afterRight.ships.length]).toEqual([0, 0]);
    const led = seaBattle({ ...left, admiral: { name: '1st Admiral', initiativeBonus: 1, experience: 0 } }, right, always);
    expect([led.afterLeft.ships.length, led.afterRight.ships.length]).toEqual([1, 0]);
    expect(led.winner?.ownerNationId).toBe(N1);
  });
});
