// FR-981 (Nathan 2026-12-08: "food requierment (livestock and fish are interchangeable therefore is one item)"): the City
// HUD's food items follow the engine's meal (foodSystem.ts): each worker slot prefers grain, fruit, grain, then livestock or
// fish; canned food covers a slot whose food is missing.
import { describe, it, expect } from 'vitest';
import { cityFood } from '@/components/city/cityFood';
import { foodSystem, mealNeeds } from '@/engine/systems/foodSystem';
import type { Nation } from '@/types/Nation';
import { MaterialType, ResourceType } from '@/types/Resource';
import { game, N1, nationOf } from '../engine/fixtures';

function nationWith(workers: { untrained: number; trained: number; expert: number }, stock: Partial<Record<string, number>>): Nation {
  const nation = nationOf(game(), N1);
  return { ...nation, industry: { ...nation.industry, workers }, warehouse: { ...nation.warehouse, grain: 0, fruit: 0, livestock: 0, fish: 0, cannedFood: 0, ...stock } as Nation['warehouse'] };
}

const byId = (nation: Nation) => Object.fromEntries(cityFood(nation).map((f) => [f.id, f]));

describe('FR-981 the City HUD\'s food items', () => {
  it('FR-981 needed is the meal\'s preference for the workers; livestock and fish are one item, held as their sum', () => {
    const nation = nationWith({ untrained: 6, trained: 3, expert: 1 }, { grain: 7, fruit: 3, livestock: 1, fish: 2, cannedFood: 4 });
    const items = byId(nation);
    expect(mealNeeds(10)).toEqual({ grain: 5, fruit: 3, meat: 2 });
    expect(cityFood(nation).map((f) => f.id)).toEqual(['grain', 'fruit', 'meat', 'cannedFood']);
    expect(items.grain).toMatchObject({ held: 7, needed: 5, short: false, commodities: [ResourceType.Grain] });
    expect(items.fruit).toMatchObject({ held: 3, needed: 3, short: false });
    expect(items.meat).toMatchObject({ name: 'Livestock or fish', held: 3, needed: 2, short: false, commodities: [ResourceType.Livestock, ResourceType.Fish] });
    // Every slot has its own food: no can is needed
    expect(items.cannedFood).toMatchObject({ held: 4, needed: 0, short: false, commodities: [MaterialType.CannedFood] });
  });

  it('FR-981 the cans are needed for the slots the raw food leaves uncovered; each kind short when fewer are held than needed', () => {
    const nation = nationWith({ untrained: 8, trained: 0, expert: 0 }, { grain: 1, fruit: 2, fish: 0, cannedFood: 2 });
    const items = byId(nation);
    // 8 workers: grain 4, fruit 2, meat 2; uncovered grain 3 and meat 2
    expect(items.grain).toMatchObject({ held: 1, needed: 4, short: true });
    expect(items.fruit).toMatchObject({ held: 2, needed: 2, short: false });
    expect(items.meat).toMatchObject({ held: 0, needed: 2, short: true });
    expect(items.cannedFood).toMatchObject({ held: 2, needed: 5, short: true });
  });

  it('FR-981 agrees with the meal: when no item is short every worker is fed well, and when the cans are short someone is not', () => {
    const fedWell = (nation: Nation) => {
      const state = game();
      const events: { type: string; fed?: number; sick?: number; starved?: number; nationId?: string }[] = [];
      foodSystem({ ...state, nations: state.nations.map((n) => (n.id === N1 ? nation : n)) }, { emit: (e: never) => events.push(e) } as never);
      const meal = events.find((e) => e.type === 'workers-fed' && e.nationId === N1)!;
      return meal.sick === 0 && meal.starved === 0;
    };
    const covered = nationWith({ untrained: 8, trained: 0, expert: 0 }, { grain: 1, fruit: 2, fish: 0, cannedFood: 5 });
    expect(cityFood(covered).some((f) => f.id === 'cannedFood' && f.short)).toBe(false);
    expect(fedWell(covered)).toBe(true);
    const shortOfCans = nationWith({ untrained: 8, trained: 0, expert: 0 }, { grain: 1, fruit: 2, fish: 0, cannedFood: 4 });
    expect(byId(shortOfCans).cannedFood.short).toBe(true);
    expect(fedWell(shortOfCans)).toBe(false);
  });

  it('FR-981 no workers need nothing', () => {
    const items = cityFood(nationWith({ untrained: 0, trained: 0, expert: 0 }, {}));
    expect(items.map((f) => [f.needed, f.short])).toEqual([[0, false], [0, false], [0, false], [0, false]]);
  });
});
