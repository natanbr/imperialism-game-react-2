// FR-652 under FR-497 (Codex task 70): the computer's meal reservation when towns offer freight. The requirement, from
// Codex: when the supply at the settlement differs from the computer's forecast, in either direction (a rival's private
// order that opens or closes a port, a tile that loses its resource: the computer may not foresee them), the computer must
// not starve a worker that `priorityPlan`'s Order (the rule of base 0751455, no reservation) keeps alive.
// The trap (Codex task 70): base 0751455 sets a town's Lumber to the one unit it ships after the mill's Timber, a limit. The
// reservation takes that unit's car for a Fish, and an Order lists no commodity that ships nothing on the forecast, so the
// Lumber turned automatic. When the Timber then failed to arrive, both towns' Lumber took the cars it freed before the Fish.
// Every test runs an End Turn: the computer plans on the turn's start, the supply changes, the turn settles, and the meal is
// compared with the one under `priorityPlan`'s freight Order in its place (`settle`, which passes the towns' offers).
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { shippingWants } from '@/engine/ai/economy';
import { computerOrders } from '@/engine/ai/players';
import { homeApproach, withFleets } from '@/engine/navy/fleets';
import type { Order } from '@/engine/orders/Order';
import { freightAtLogistics, ownWork } from '@/engine/systems/freightForecast';
import { RAW_FOOD, mealNeeds } from '@/engine/systems/foodSystem';
import { transportShipments } from '@/engine/systems/logisticsSystem';
import { transportConnectivitySystem } from '@/engine/systems/transportConnectivitySystem';
import { createTurnContext } from '@/engine/turn/context';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { baseFreightOrder, afterPrivateOrder, settle, withComputer, withWorkers } from './mealSettle';
import { blockadedPort, deliveredAtLogistics, fleetOf, frigate, SOUTH_EAST } from './blockadeFixture';
import { deepFreeze, emptyWarehouse, N1, N2, setBuilding, setTile } from './fixtures';
import { beforeUpgrade } from './townFixture';

describe('FR-652 FR-497 a rival Frigate holds or closes the port while two towns offer Lumber (Codex task 70)', () => {
  const NORTH_WEST = 'province-nation-1-nw';
  const NORTH_EAST = 'province-nation-1-ne';
  /**
   * Turn 1 of the continent, seed 1, at war, with Valdoria's Frigate on its own home approach, so Testland's port 10-7 is
   * open. Four untrained workers, three cars, one Grain and one Fruit in stock, no cash. The capital's tiles hold no
   * resource, and two of them (2-8, 3-8) are rivers: Fish 1 -> 3 at the capital, 7 with the port. The port reaches two
   * hardwood forests (Timber 2). Furniture Factory 4, Clothing Factory 0: the North-West and North-East provinces, whose
   * seats sit beside the capital (2-10, 3-10) and stay connected when the port closes, each offer one Lumber.
   */
  function portAndTowns(): GameState {
    let state = blockadedPort();
    state = withFleets(state, [frigate(N2, homeApproach(state, N2)!)]);
    for (const id of ['9-7', '2-8', '3-8', '3-9', '2-10', '3-10']) state = setTile(state, id, { resource: undefined });
    for (const id of ['2-8', '3-8']) state = setTile(state, id, { hasRiver: true });
    state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 4 }), N1, 'clothingFactory', { capacity: 0 });
    const seats: Record<string, string> = { [NORTH_WEST]: '2-10', [NORTH_EAST]: '3-10' };
    state = {
      ...state,
      provinces: state.provinces.map(p => seats[p.id] ? { ...p, seatTileId: seats[p.id] } : p),
      townProgress: Object.fromEntries(Object.keys(seats).map(id => [id, {
        ownerId: N1, connectedSettlements: 7,
        matured: { textile: 0, wood: 1, metal: 0 }, upgradeSettlements: { textile: 0, wood: 1, metal: 0 },
      }])),
    };
    // The network at the turn's start shows the port open, as the last settlement left it, so the wants that the computer reads
    // at the start (`shippingWants`) include the port's Timber.
    state = transportConnectivitySystem(state, createTurnContext({ turn: state.turn }));
    return withWorkers(withComputer(emptyWarehouse(state, N1, { grain: 1, fruit: 1 }), 3), 4);
  }
  const station: Order = { kind: 'setFleetMission', nationId: N2, fleetId: fleetOf(N2), mission: 'station' };
  const sailToPort: Order = { ...station, mission: 'sail', provinceId: SOUTH_EAST };
  /** What the hubs and towns deliver to Testland in this turn's logistics phase with cars to spare. */
  const delivered = (state: GameState) => deliveredAtLogistics(withComputer(state, 40));

  // Base 0751455 ships Timber 2 and the first town's Lumber: 2 fed, 2 starved. The reservation carries one Fish instead of the Lumber.
  it('the rival stays home (the port stays open, Fish 7, Timber 2): no worker starves whom priorityPlan feeds (base 0751455: 2 fed, 2 starved)', () => {
    const start = portAndTowns();
    const open = afterPrivateOrder(start, station);
    expect(delivered(open)).toEqual({ fish: 7, timber: 2, lumber: 2 });
    const { computer, priority } = settle(start, open);
    expect(priority).toEqual({ fed: 2, sick: 0, starved: 2 });
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
  });

  // The improvement FR-652 delivers (it fails on base 0751455 by design): a fix for the closing port must keep it.
  it('the rival stays home: the reserved Fish feeds one worker more than priorityPlan does (3 fed, 1 starved)', () => {
    const start = portAndTowns();
    expect(settle(start, afterPrivateOrder(start, station)).computer).toEqual({ fed: 3, sick: 0, starved: 1 });
  });

  // Base 0751455 sets Lumber to 1 after the Timber, so the freed cars carry that Lumber and two Fish: 3 fed, 1 sick. M18m set
  // Fish to 1 and left the Lumber automatic, so both towns' Lumber took the freed cars: 3 fed, 1 starved.
  it('the rival\'s Frigate sails to Testland South-East and closes the port (Timber 2 -> 0, Fish 7 -> 3): the freed cars carry Fish, and no worker starves (base 0751455: 3 fed, 1 sick, 0 starved)', () => {
    const start = portAndTowns();
    const closed = afterPrivateOrder(start, sailToPort);
    expect(delivered(closed)).toEqual({ fish: 3, lumber: 2 });
    const { computer, priority } = settle(start, closed);
    expect(priority).toEqual({ fed: 3, sick: 1, starved: 0 });
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
    expect(computer.starved).toBe(0);
  });
});

describe('FR-652 FR-497 the smallest case: two connected towns, and the Timber that the plan counted on does not arrive (Codex task 70)', () => {
  /**
   * `beforeUpgrade(3)`: West and East, whose seats (2-1, 1-0) touch the capital. Furniture Factory 4, Clothing Factory 0:
   * each offers one Lumber. West's seat is a level-1 Timber tile with a river (Timber 2), East's seat is a river: Fish 2.
   * Four untrained workers, three cars, one Grain and one Fruit in stock, no cash.
   */
  function twoTowns(): GameState {
    let state = beforeUpgrade(3, 'scripted');
    state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: 4 }), N1, 'clothingFactory', { capacity: 0 });
    state = setTile(state, '2-1', { resource: { type: ResourceType.Timber, level: 1 }, hasRiver: true });
    return withWorkers(emptyWarehouse(state, N1, { grain: 1, fruit: 1 }), 4);
  }
  const timberLost = (state: GameState) => setTile(state, '2-1', { resource: undefined });

  it('the Timber arrives as forecast: no worker starves whom priorityPlan feeds (base 0751455: 2 fed, 2 starved)', () => {
    const start = twoTowns();
    expect(deliveredAtLogistics(withComputer(start, 40))).toEqual({ timber: 2, fish: 2, lumber: 2 });
    const { computer, priority } = settle(start, start);
    expect(priority).toEqual({ fed: 2, sick: 0, starved: 2 });
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
  });

  // The improvement FR-652 delivers (it fails on base 0751455 by design): a fix for the missing Timber must keep it.
  it('the Timber arrives as forecast: the reserved Fish feeds one worker more than priorityPlan does (3 fed, 1 starved)', () => {
    const start = twoTowns();
    expect(settle(start, start).computer).toEqual({ fed: 3, sick: 0, starved: 1 });
  });

  // Codex's fix: priorityPlan's Order sets the Lumber to the one unit it ships after the mill's Timber. The reserved Fish
  // takes that unit's car on the forecast, and the computer's Order keeps the limit, so the Lumber does not turn automatic.
  it('the computer\'s Order keeps priorityPlan\'s Lumber limit, which ships nothing on the forecast: one Fish and two Timber ship', () => {
    const start = twoTowns();
    const final = computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'setTransportAllocations').at(-1);
    const base = baseFreightOrder(start);
    if (final?.kind !== 'setTransportAllocations' || base.kind !== 'setTransportAllocations') throw new Error('no freight Order');
    expect(base.allocations).toMatchObject({ timber: 2, lumber: 1 });
    expect(final).toMatchObject({ allocations: { fish: 1, timber: 2, lumber: 1 }, mealFloor: 1 });
    const { collected, collectionOrder } = freightAtLogistics(ownWork(start, N1), N1);
    expect(transportShipments(3, collected, final.allocations, collectionOrder, final.mealFloor)).toEqual({ fish: 1, timber: 2 });
  });

  it('the Timber does not arrive (2 -> 0): the cars it frees carry the Fish, not both towns\' Lumber, and no worker starves (base 0751455: 3 fed, 1 sick, 0 starved)', () => {
    const start = twoTowns();
    const actual = timberLost(start);
    expect(deliveredAtLogistics(withComputer(actual, 40))).toEqual({ fish: 2, lumber: 2 });
    const { computer, priority } = settle(start, actual);
    expect(priority).toEqual({ fed: 3, sick: 1, starved: 0 });
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
    expect(computer.starved).toBe(0);
  });
});

/**
 * The grid: 800 scenarios on the two-town map (`beforeUpgrade`), each planned on one supply and settled on another, with
 * deterministic seeds (a mulberry32 stream per seed, nothing from the clock). A scenario draws, around Testland's capital
 * (its eight neighbouring tiles): rivers (Fish), mill inputs (Timber, Cotton, Wool), Horses, which no want asks for
 * (an automatic commodity), and sometimes a food tile; the stock, the workers, the cars, the Furniture and Clothing
 * Factories (the towns' offers), the Lumber and Textile Mills (the wants) and which towns Testland holds. The settlement then
 * differs from the forecast in one of these ways: nothing, a mill input lost, a mill input redrawn, the rivers lost or more
 * of them, a food tile redrawn, the towns held changed, or any tile redrawn. Half the scenarios are the shape of Codex's
 * (Fish the only protein, 1 or 2 Timber tiles, 2 to 4 rivers, cars about the wants plus the reserved Fish, both towns),
 * the other half are unconstrained. In each, no worker starves whom `priorityPlan`'s Order (base 0751455) keeps alive.
 */
describe('FR-652 FR-497 a seeded grid of supplies that change up and down: the computer starves no worker that priorityPlan\'s Order keeps alive (Codex task 70)', () => {
  const SEEDS = 800;
  const RING = ['2-1', '1-0', '0-1', '1-2', '2-2', '0-0', '2-0', '0-2'];
  const FOOD = [ResourceType.Grain, ResourceType.Fruit, ResourceType.Livestock];
  const MILL_INPUTS = [ResourceType.Timber, ResourceType.Timber, ResourceType.Cotton, ResourceType.Wool];
  const MILL_INPUT_TYPES = [ResourceType.Timber, ResourceType.Cotton, ResourceType.Wool];
  type Plot = { resource?: { type: ResourceType; level: 0 | 1 | 2 }; river: boolean };
  type Change = 'none' | 'mill lost' | 'mill redrawn' | 'fish lost' | 'fish gained' | 'food redrawn' | 'towns' | 'any tile';
  const GENERAL: Change[] = ['none', 'mill lost', 'mill lost', 'mill lost', 'mill redrawn', 'mill redrawn', 'fish lost', 'fish gained', 'food redrawn', 'towns', 'any tile'];
  const FISHING: Change[] = ['mill lost', 'mill lost', 'mill lost', 'mill lost', 'mill lost', 'mill lost', 'mill redrawn', 'fish lost', 'fish gained', 'towns'];
  const TOWN_SETS = [['west'], ['east'], ['west', 'east'], ['west', 'east']];

  /** mulberry32: a small seeded stream, so a scenario is a pure function of its seed. */
  function stream(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function scenario(seed: number) {
    const next = stream(seed);
    const int = (n: number) => Math.floor(next() * n);
    const chance = (p: number) => next() < p;
    const pick = <T,>(options: readonly T[]) => options[int(options.length)];
    const level = () => int(3) as 0 | 1 | 2;
    const shape = chance(0.5) ? 'fish' : 'general';
    const fishing = shape === 'fish';

    const plots: Plot[] = RING.map(() => ({ river: false }));
    const free = RING.map((_, i) => i).sort(() => next() - 0.5);
    const place = (count: number, resource: () => NonNullable<Plot['resource']>) => {
      for (let i = 0; i < count; i++) {
        const at = free.pop();
        if (at !== undefined) plots[at].resource = resource();
      }
    };
    if (fishing) {
      place(1 + int(2), () => ({ type: ResourceType.Timber, level: (1 + int(2)) as 1 | 2 }));
      if (chance(0.3)) place(1, () => ({ type: pick([ResourceType.Cotton, ResourceType.Wool]), level: level() }));
      if (chance(0.15)) place(1, () => ({ type: pick(FOOD), level: level() }));
      if (chance(0.25)) place(1, () => ({ type: ResourceType.Horses, level: level() }));
      for (let i = 0; i < 2 + int(3); i++) plots[int(8)].river = true;
    } else {
      place(1 + int(2), () => ({ type: pick(MILL_INPUTS), level: level() }));
      if (chance(0.3)) place(1, () => ({ type: pick(FOOD), level: level() }));
      if (chance(0.3)) place(1, () => ({ type: ResourceType.Horses, level: level() }));
      for (const plot of plots) plot.river = chance(0.4);
      for (let i = 0; i < int(3); i++) plots[int(8)].river = true;
    }

    const change = pick(fishing ? FISHING : GENERAL);
    const isMill = (plot: Plot) => plot.resource !== undefined && MILL_INPUTS.includes(plot.resource.type);
    const changed = plots.map((plot): Plot => {
      switch (change) {
        case 'mill lost': return isMill(plot) ? { ...plot, resource: undefined } : plot;
        case 'mill redrawn': return isMill(plot) ? { ...plot, resource: { ...plot.resource!, level: level() } } : plot;
        case 'fish lost': return { ...plot, river: false };
        case 'fish gained': return chance(0.4) ? { ...plot, river: true } : plot;
        case 'food redrawn': return plot.resource && FOOD.includes(plot.resource.type) || (!plot.resource && chance(0.2))
          ? { ...plot, resource: { type: pick(FOOD), level: level() } } : plot;
        case 'any tile': return chance(0.4)
          ? { resource: chance(0.5) ? undefined : { type: pick([...FOOD, ...MILL_INPUTS, ResourceType.Horses]), level: level() }, river: chance(0.5) } : plot;
        default: return plot;
      }
    });

    const workers = fishing ? 4 + int(3) : 3 + int(6);
    const need = mealNeeds(workers);
    const stock = fishing
      ? { grain: int(3), fruit: int(2), livestock: 0, fish: 0, cannedFood: chance(0.15) ? 1 : 0, timber: chance(0.2) ? 1 : 0, cotton: chance(0.2) ? 1 : 0 }
      : { grain: int(need.grain + 1), fruit: int(need.fruit + 1), livestock: int(need.meat + 1), fish: int(2), cannedFood: int(2), timber: int(3), cotton: int(3) };
    const towns = fishing && chance(0.7) ? ['west', 'east'] : pick(TOWN_SETS);
    return {
      shape, change, plots, changed, workers, stock, towns,
      townsAtSettlement: change === 'towns' ? pick(TOWN_SETS) : towns,
      furniture: fishing ? pick([4, 8]) : pick([0, 4, 4, 8]), clothing: pick([0, 4]),
      lumberMill: 1 + int(3), textileMill: int(3),
      // the cars: the forecast's wants plus the reserved Fish, give or take (most scenarios), or any number
      carsAboveWants: fishing ? pick([-1, 0, 0, 0, 1, 2]) : int(5) - 1, carsAtRandom: 2 + int(5), carsFollowWants: chance(0.7),
    };
  }
  type Scenario = ReturnType<typeof scenario>;

  function build(sc: Scenario, plots: Plot[], towns: string[], cars: number): GameState {
    let state = beforeUpgrade(cars, 'scripted');
    RING.forEach((id, i) => { state = setTile(state, id, { resource: plots[i].resource, hasRiver: plots[i].river }); });
    state = setBuilding(setBuilding(state, N1, 'furnitureFactory', { capacity: sc.furniture }), N1, 'clothingFactory', { capacity: sc.clothing });
    state = setBuilding(setBuilding(state, N1, 'lumberMill', { capacity: sc.lumberMill }), N1, 'textileMill', { capacity: sc.textileMill });
    state = { ...state, provinces: state.provinces.filter(p => towns.includes(p.id)) };
    return withWorkers(emptyWarehouse(state, N1, sc.stock), sc.workers);
  }

  /** The turn planned on the forecast supply and settled on the supply that arrives. */
  function turnOf(seed: number) {
    const sc = scenario(seed);
    const probe = build(sc, sc.plots, sc.towns, 1);
    const collected = freightAtLogistics(ownWork(probe, N1), N1).collected;
    const carried = shippingWants(probe, N1).reduce((sum, [res, want]) => sum + Math.min(Math.floor(want), collected[res] ?? 0), 0);
    const cars = sc.carsFollowWants ? Math.max(1, carried + 1 + sc.carsAboveWants) : sc.carsAtRandom;
    return { sc, start: build(sc, sc.plots, sc.towns, cars), actual: build(sc, sc.changed, sc.townsAtSettlement, cars) };
  }

  const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
  it.each(seeds.map(seed => {
    const { shape, change } = scenario(seed);
    return [seed, `${shape}, ${change}`] as const;
  }))('seed %i (%s): no worker starves whom priorityPlan\'s Order keeps alive', seed => {
    const { start, actual } = turnOf(seed);
    const { computer, priority } = settle(start, actual);
    expect(computer.starved).toBeLessThanOrEqual(priority.starved);
  });

  // Codex's fix, the class: the computer's Order sets every commodity that priorityPlan's Order sets, and none but raw food
  // higher, so no use of a car other than the meal's food is looser than in the base; the floor's food alone comes first.
  it('in every seed the computer\'s freight Order sets every commodity that priorityPlan\'s Order sets, and none but raw food higher', () => {
    const looser: string[] = [];
    for (const seed of seeds) {
      const { start } = turnOf(seed);
      const final = computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'setTransportAllocations').at(-1);
      const base = baseFreightOrder(start);
      if (final?.kind !== 'setTransportAllocations' || base.kind !== 'setTransportAllocations') throw new Error(`seed ${seed}: no freight Order`);
      for (const [res, limit] of Object.entries(base.allocations)) {
        const set = final.allocations[res];
        if (set === undefined || (!(RAW_FOOD as readonly string[]).includes(res) && set > limit)) looser.push(`seed ${seed} ${res}: ${set} (base ${limit})`);
      }
    }
    expect(looser).toEqual([]);
  });

  // The grid must reach what it claims to: towns that offer, mills that want, a commodity no want names, and a supply that
  // grows as well as one that shrinks; and, apart, turns in which the reservation changes the freight Order. A change to the
  // generator that empties one of these fails here.
  const reach = { offers: 0, mills: 0, automatic: 0, foodUp: 0, foodDown: 0, reserving: 0 };
  const measure = () => {
    const food = (state: GameState) => RAW_FOOD.reduce((sum, res) => sum + (freightAtLogistics(ownWork(state, N1), N1).collected[res] ?? 0), 0);
    for (const seed of seeds) {
      const { start, actual } = turnOf(seed);
      const { collected, offers } = freightAtLogistics(ownWork(start, N1), N1);
      if (offers.length) reach.offers++;
      const wants = shippingWants(start, N1);
      if (wants.some(([res, want]) => MILL_INPUT_TYPES.includes(res as ResourceType) && want > 0 && (collected[res] ?? 0) > 0)) reach.mills++;
      const base = baseFreightOrder(start);
      if (base.kind === 'setTransportAllocations' && Object.keys(collected).some(res => !Object.hasOwn(base.allocations, res))) reach.automatic++;
      if (food(actual) > food(start)) reach.foodUp++;
      if (food(actual) < food(start)) reach.foodDown++;
      const final = computerOrders(deepFreeze(start))[N1].filter(o => o.kind === 'setTransportAllocations').at(-1);
      if (!isDeepStrictEqual(final, base)) reach.reserving++;
    }
  };
  it('reaches town offers, mill wants, automatic commodities, and supplies that go up and down', () => {
    measure();
    // measured on the 800 seeds: offers 736, mills 624, automatic 794, food up 97, food down 75
    expect(reach.offers).toBeGreaterThanOrEqual(600);
    expect(reach.mills).toBeGreaterThanOrEqual(500);
    expect(reach.automatic).toBeGreaterThanOrEqual(600);
    expect(reach.foodUp).toBeGreaterThanOrEqual(60);
    expect(reach.foodDown).toBeGreaterThanOrEqual(50);
  });

  // Measured on the 800 seeds: 430. Fails on base 0751455 by design: its freight Order is priorityPlan's.
  it('reaches turns in which the reservation changes the freight Order of the computer', () => {
    if (!reach.offers) measure();
    expect(reach.reserving).toBeGreaterThanOrEqual(300);
  });
});
