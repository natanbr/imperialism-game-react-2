// FR-1570 to FR-1574 (roadmap R4): the player chooses the capital's site on Normal and above.
import { describe, expect, test } from "vitest";
import {
  applyOrder, capitalSiteRefusal, capitalTileOf, isChoosingCapital, newGame, resolveTurn, siteFood, validateOrder, NEW_GAME_ORIGINAL_RULES,
  type NewGameOptions,
} from "@/engine";
import { armiesOf, capitalProvinceOf } from "@/engine/army/armies";
import { getAdjacentTiles, isAdjacentToOcean } from "@/engine/map/mapHelpers";
import { homeApproach } from "@/engine/navy/approaches";
import { computeLogisticsTransport } from "@/engine/systems/logisticsSystem";
import { initializeRailroadNetworks } from "@/engine/systems/railroadSystem";
import type { Difficulty, GameState } from "@/types/GameState";
import { ResourceType } from "@/types/Resource";
import { TerrainType, type Tile } from "@/types/Tile";

const me = "nation-1";
const start = (options: Partial<NewGameOptions> = {}): GameState =>
  newGame({ seed: 5, world: "random", randomMapSize: "original", landEdition: 7, difficulty: "normal", chooseCapital: true, originalRules: NEW_GAME_ORIGINAL_RULES, ...options });
const tilesOf = (state: GameState) => state.map.tiles.flat();
const tileOf = (state: GameState, id: string) => tilesOf(state).find((t) => t.id === id)!;
const sites = (state: GameState): Tile[] => tilesOf(state).filter((t) => capitalSiteRefusal(state, me, t) === undefined);
const choose = (state: GameState, tileId: string) => applyOrder(state, { kind: "chooseCapitalSite", nationId: me, tileId });

describe("who chooses (FR-1570)", () => {
  test.each<[Difficulty, "choosing" | undefined]>([["introductory", undefined], ["easy", undefined], ["demo", undefined], ["normal", "choosing"], ["hard", "choosing"], ["nighOnImpossible", "choosing"]])(
    "%s: %s", (difficulty, mark) => expect(start({ difficulty }).capitalSite).toBe(mark));
  test("the hand-made worlds, and a game not begun so, keep their capital", () => {
    expect(start({ world: "continent", landEdition: 1 }).capitalSite).toBeUndefined();
    expect(start({ world: "two-islands", landEdition: 1 }).capitalSite).toBeUndefined();
    expect(start({ chooseCapital: false }).capitalSite).toBeUndefined();
  });
  test("the world is the same but for the mark", () => {
    const { capitalSite, ...rest } = start();
    expect(capitalSite).toBe("choosing");
    expect(rest).toEqual(start({ chooseCapital: false }));
  });
});

describe("before the choice (FR-1571)", () => {
  test("a turn that carries the choice plays it, as if ordered first", () => {
    const state = start();
    const to = sites(state).find((t) => t.id !== capitalTileOf(state, me)!.id)!.id;
    const { state: next, events } = resolveTurn(state, { [me]: [{ kind: "chooseCapitalSite", nationId: me, tileId: to }] });
    expect(events.filter((e) => e.type === "order-rejected" && e.nationId === me)).toEqual([]);
    expect([capitalTileOf(next, me)!.id, next.capitalSite]).toEqual([to, "chosen"]);
  });
  test("our other orders wait, a computer nation's do not", () => {
    const state = start();
    expect(validateOrder(state, { kind: "setTransportAllocations", nationId: me, allocations: {} })).toEqual({ ok: false, reason: "capital-first" });
    expect(validateOrder(state, { kind: "setTransportAllocations", nationId: "nation-2", allocations: {} })).toEqual({ ok: true });
    expect(validateOrder(state, { kind: "chooseCapitalSite", nationId: "nation-2", tileId: capitalTileOf(state, "nation-2")!.id })).toEqual({ ok: false, reason: "capital-chosen" });
  });
  test("the suggested site changes nothing but the mark, and is chosen once", () => {
    const state = start();
    const site = capitalTileOf(state, me)!.id;
    const chosen = choose(state, site);
    expect(chosen).toEqual({ ...state, capitalSite: "chosen" });
    expect(isChoosingCapital(chosen, me)).toBe(false);
    expect(validateOrder(chosen, { kind: "chooseCapitalSite", nationId: me, tileId: site })).toEqual({ ok: false, reason: "capital-chosen" });
  });
  test("a turn resolved without a choice keeps the suggested site", () => {
    const state = start();
    const next = resolveTurn(state, {}).state;
    expect(next.capitalSite).toBe("chosen");
    expect(capitalTileOf(next, me)!.id).toBe(capitalTileOf(state, me)!.id);
  });
});

describe("where a capital may stand (FR-1572)", () => {
  test("our own flat land by the sea or on a river, in a province with a coast", () => {
    for (const seed of [1, 2, 3]) {
      const state = start({ seed });
      const allowed = sites(state);
      expect(allowed.map((t) => t.id)).toContain(capitalTileOf(state, me)!.id);
      expect(allowed.length).toBeGreaterThan(5);
      for (const tile of allowed) {
        expect(tile.ownerNationId).toBe(me);
        expect([TerrainType.BarrenHills, TerrainType.FertileHills, TerrainType.Mountains, TerrainType.HardwoodForest, TerrainType.ScrubForest, TerrainType.Swamp]).not.toContain(tile.terrain);
        expect(tile.hasRiver || isAdjacentToOcean(state.map, tile.x, tile.y)).toBe(true);
      }
    }
  });
  test("each refusal says why", () => {
    const state = start();
    const refusals = new Set(tilesOf(state).map((t) => capitalSiteRefusal(state, me, t)));
    expect(refusals).toContain("not-owner");
    expect(refusals).toContain("site-not-flat");
    expect(refusals).toContain("site-no-water");
    const dry = tilesOf(state).find((t) => capitalSiteRefusal(state, me, t) === "site-no-water")!;
    expect(validateOrder(state, { kind: "chooseCapitalSite", nationId: me, tileId: dry.id })).toEqual({ ok: false, reason: "site-no-water" });
    expect(validateOrder(state, { kind: "chooseCapitalSite", nationId: me, tileId: "nowhere" })).toEqual({ ok: false, reason: "invalid-target" });
  });
});

describe("the capital moves with all it has (FR-1573)", () => {
  // Every allowed site of three worlds: the start is as whole as the one the game places
  test.each([1, 2, 3])("every site of seed %i", (seed) => {
    const state = start({ seed });
    const before = capitalTileOf(state, me)!;
    const regiments = (s: GameState) => armiesOf(s, me).flatMap((a) => a.regiments).map((r) => r.id).sort();
    for (const site of sites(state)) {
      const next = choose(state, site.id);
      const capital = capitalTileOf(next, me)!;
      expect(capital.id).toBe(site.id);
      expect(capital).toMatchObject({ terrain: TerrainType.Capital, fortLevel: before.fortLevel });
      expect(capital.resource).toBeUndefined();
      expect(tilesOf(next).filter((t) => t.terrain === TerrainType.Capital)).toHaveLength(tilesOf(state).filter((t) => t.terrain === TerrainType.Capital).length);
      expect(capital.workers.map((w) => [w.id, w.assignedTileId])).toEqual(before.workers.map((w) => [w.id, site.id]));
      // one seat a province, each a town but the capital, and no town without a province
      const seats = next.provinces.filter((p) => p.ownerId === me).map((p) => tileOf(next, p.seatTileId));
      expect(seats.filter((t) => t.id !== capital.id).every((t) => t.terrain === TerrainType.Town && !t.resource)).toBe(true);
      expect(tilesOf(next).filter((t) => t.ownerNationId === me && t.terrain === TerrainType.Town)).toHaveLength(seats.length - 1);
      expect(capitalProvinceOf(next, me)!.seatTileId).toBe(site.id);
      // the field army stands in the capital's province, four Minutemen in each
      expect(regiments(next)).toEqual(regiments(state));
      for (const army of armiesOf(next, me)) {
        const home = army.provinceId === site.provinceId;
        expect(army.regiments.filter((r) => r.type === "minutemen")).toHaveLength(4);
        expect(army.regiments).toHaveLength(home ? 7 : 4);
      }
      expect(homeApproach(next, me)?.provinceId).toBe(site.provinceId);
      expect(next.transportNetwork.railroadNetworks).toEqual(initializeRailroadNetworks(next.map, next.nations));
      // the land round it is worked, the rest is not
      const ring = new Set(getAdjacentTiles(next.map, site.x, site.y).map((t) => t.id));
      const worked = tilesOf(next).filter((t) => t.ownerNationId === me && t.resource && t.resource.level > 0);
      expect(worked.every((t) => ring.has(t.id))).toBe(true);
      // every other country's land is untouched
      expect(tilesOf(next).filter((t) => t.ownerNationId !== me)).toEqual(tilesOf(state).filter((t) => t.ownerNationId !== me));
    }
  });
  test("the input state is left alone and a game goes on from another site", () => {
    const state = start();
    const copy = structuredClone(state);
    const site = sites(state).find((t) => t.provinceId !== capitalTileOf(state, me)!.provinceId)!;
    let game = choose(state, site.id);
    expect(state).toEqual(copy);
    for (let i = 0; i < 3; i++) game = resolveTurn(game, {}).state;
    expect(game.turn).toBe(4);
    expect(capitalTileOf(game, me)!.id).toBe(site.id);
    expect(game.nations.find((n) => n.id === me)!.warehouse[ResourceType.Grain]).toBeGreaterThan(0);
  });
});

test("FR-1574: the food shown is the food the capital there collects, and the people it feeds well", () => {
  const state = start();
  for (const site of sites(state)) {
    const next = choose(state, site.id);
    const supply = computeLogisticsTransport(next.map, me, next.transportNetwork.railroadNetworks![me]);
    const { food, workers, fed, feeds } = siteFood(state, me, site.id);
    const by = Object.fromEntries(food.map(({ type, amount }) => [type, amount]));
    for (const type of [ResourceType.Grain, ResourceType.Fruit, ResourceType.Livestock, ResourceType.Fish]) expect(by[type] ?? 0).toBe(supply[type] ?? 0);
    const total = food.reduce((sum, f) => sum + f.amount, 0);
    expect(feeds).toBeLessThanOrEqual(total);
    expect(fed).toBeLessThanOrEqual(workers);
    // the most people who all eat well says the same of our own
    expect(fed === workers).toBe(feeds >= workers);
  }
  // By hand: 4 grain, 2 fruit and 2 livestock feed 8 well (each four take 2 grain, 1 fruit, 1 meat); a ninth wants a fifth grain
  const at = capitalTileOf(state, me)!;
  const { food, workers, fed, feeds } = siteFood(state, me, at.id);
  const amount = (type: ResourceType) => food.find((f) => f.type === type)?.amount ?? 0;
  expect([amount(ResourceType.Grain), amount(ResourceType.Fruit), amount(ResourceType.Livestock), workers, fed, feeds]).toEqual([4, 2, 2, 7, 7, 8]);
});
