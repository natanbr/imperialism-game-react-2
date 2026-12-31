// FR-661, FR-662 (M18q): oil from our own wells (Drillers on swamp, desert and tundra, FR-584) feeds the refinery on a
// province map; the two-islands world, which has no drilling land, and every turn settled before M18q keep FR-525's
// closed refinery, so older saves replay as they settled (FR-641).
import { describe, expect, it } from 'vitest';
import { newGame } from '@/engine/newGame';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import { validateOrder } from '@/engine';
import { labourOf, refinesOil } from '@/engine/industry/productionPlan';
import { productionCards } from '@/components/capital/capitalView';
import { settlementRevision, type GameState } from '@/types/GameState';
import { MaterialType, ResourceType } from '@/types/Resource';
import { N1, nationOf, setBuilding, setWarehouse, stockOf } from './fixtures';

const continent = () => newGame({ world: 'continent', seed: 1 });
const withRefinery = (state: GameState, fuel = 0) =>
  setBuilding(setWarehouse(state, N1, { oil: 4 }), N1, 'refinery', { capacity: 2, orders: fuel ? { fuel } : {} });
const fuelOrder = { kind: 'setProduction', nationId: N1, building: 'refinery', amount: 1 } as const;

describe('FR-661 the refinery uses our own oil', () => {
  it('on the continent: an order for 1 fuel is accepted and the turn turns 2 oil into 1 fuel, with 2 labour', () => {
    const state = withRefinery(continent());
    expect(refinesOil(state)).toBe(true);
    expect(validateOrder(state, fuelOrder)).toEqual({ ok: true });
    const ordered = withRefinery(continent(), 1);
    expect(labourOf(nationOf(ordered, N1), true).committed - labourOf(nationOf(state, N1), true).committed).toBe(2);
    const next = resolveTurn(ordered, {}).state;
    expect([stockOf(next, N1, ResourceType.Oil), stockOf(next, N1, MaterialType.Fuel)]).toEqual([2, 1]);
  });

  it('on two islands (no drilling land): the refinery stays closed, as FR-525 tested', () => {
    const state = withRefinery(newGame({ world: 'two-islands', seed: 1 }));
    expect(refinesOil(state)).toBe(false);
    expect(validateOrder(state, fuelOrder)).toEqual({ ok: false, reason: 'insufficient-resources' });
    const next = resolveTurn(withRefinery(newGame({ world: 'two-islands', seed: 1 }), 1), {}).state;
    expect([stockOf(next, N1, ResourceType.Oil), stockOf(next, N1, MaterialType.Fuel)]).toEqual([4, 0]);
  });
});

describe('FR-661 the capital card', () => {
  it('the refinery card takes the oil in stock on the continent (up to 2 fuel) and none on two islands', () => {
    const card = (state: GameState) => productionCards(state, nationOf(state, N1)).find(c => c.building === 'refinery')!.outputs[0];
    const tech = (state: GameState) => ({ ...state, nations: state.nations.map(n => (n.id === N1 ? { ...n, technologies: [...(n.technologies ?? []), 'oilDrilling'] } : n)) });
    expect(card(tech(withRefinery(continent())))).toMatchObject({ acceptsInputs: true, max: 2 });
    expect(card(tech(withRefinery(newGame({ world: 'two-islands', seed: 1 }))))).toMatchObject({ acceptsInputs: false, max: 0 });
  });
});

describe('FR-662 the rules a turn settled under', () => {
  it('a province map settles under "m18q" or later ("m18r" since FR-671); a turn replayed under "m18j" leaves the oil in the warehouse', () => {
    const ordered = withRefinery(continent(), 1);
    expect(settlementRevision(ordered)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-748, FR-713; FR-830: ports since blockades loot and wear; FR-1202: j9 since the depot on the port tile; FR-1162: j11 since J5 and J11; FR-1198: j10 since J10; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(resolveTurn(ordered, {}).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-748: m18t since the standing offers; FR-713: medals since the Generals; FR-688: conquest since held capitals collect; FR-830: ports since blockades loot and wear; FR-1202: j9 since the depot on the port tile; FR-1162: j11 since J5 and J11; FR-1198: j10 since J10; FR-1231: j4 since J4; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    const q = resolveTurn(ordered, {}, ordered.seed, { rulesRevision: 'm18q' }).state;
    expect([stockOf(q, N1, ResourceType.Oil), stockOf(q, N1, MaterialType.Fuel)]).toEqual([2, 1]);
    const old = resolveTurn(ordered, {}, ordered.seed, { rulesRevision: 'm18j' }).state;
    expect([stockOf(old, N1, ResourceType.Oil), stockOf(old, N1, MaterialType.Fuel)]).toEqual([4, 0]);
  });

  it('a nation with the pre-M16 oil supply keeps its refinery on two islands', () => {
    const legacy = withRefinery(newGame({ world: 'two-islands', seed: 1 }), 1);
    const flagged = { ...legacy, nations: legacy.nations.map(n => (n.id === N1 ? { ...n, legacyOilSupply: true as const } : n)) };
    const next = resolveTurn(flagged, {}).state;
    expect(stockOf(next, N1, MaterialType.Fuel)).toBe(1);
    expect(nationOf(next, N1).legacyOilSupply).toBe(true);
  });
});
