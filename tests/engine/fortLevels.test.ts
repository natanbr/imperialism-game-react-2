// J2 (OC-04; rules 03 §6, 08 §4, 09): the fort ladder (FR-1130), the fort's free guns in battle (FR-1131), the rules
// revision "j2" (FR-1132) and the technology texts (FR-1134).
import { describe, it, expect } from 'vitest';
import { newGame } from '@/engine/newGame';
import { tryApplyOrder } from '@/engine/orders/apply';
import { validateOrder } from '@/engine/orders/validate';
import type { Order } from '@/engine/orders/Order';
import { resolveTurn } from '@/engine/turn/resolveTurn';
import type { GameEvent, TurnContext } from '@/engine/turn/context';
import type { Rng } from '@/engine/rng';
import { combatSystem } from '@/engine/systems/combatSystem';
import { battleEstimate, defenceOf, fortGunsOf, fortLevelOf } from '@/engine/army/combat';
import { battleFrames } from '@/engine/army/battleReport';
import { FORT_LEVEL_TECHNOLOGY, nextFortLevel } from '@/engine/orders/queries';
import { FORT_COST } from '@/definisions/workPrices';
import { technologyById } from '@/definisions/technologies';
import { settlementRevision, type GameState, type RulesRevision } from '@/types/GameState';
import type { BattleReport } from '@/types/Battle';
import { WorkerStatus } from '@/types/Workers';
import { N1, setPair, setTechnologies, setTile, setTreasury, tileAt, treasury } from './fixtures';
import { ARVELIA, ARVELIA_P, clearArmy, continent, NE1, relocate, SE1, SW1 } from './armyFixtures';

const ENGINEER = 'worker-nation-1-7';
const CAPITAL = '2-9'; // Testland South-West, its level-1 fort (FR-203)
const SE_SEAT = '7-10'; // Testland South-East, no fort
const ARVELIA_SEAT = '11-4';

const fort = (tileId: string): Order => ({ kind: 'startConstruction', nationId: N1, workerId: ENGINEER, tileId, structure: 'fort' });

/** The engineer moved (hand-built) onto `tileId`, available (a second engineer, where the first holds a job). */
function engineerOn(s: GameState, tileId: string): GameState {
  const engineer = s.map.tiles.flat().flatMap(t => t.workers).find(w => w.id === ENGINEER)!;
  const from = s.map.tiles.flat().find(t => t.workers.some(w => w.id === ENGINEER))!;
  let next = setTile(s, from.id, { workers: from.workers.filter(w => w.id !== ENGINEER) });
  next = setTile(next, tileId, { workers: [...tileAt(next, tileId).workers, { ...engineer, assignedTileId: tileId, status: WorkerStatus.Available }] });
  return next;
}

function applied(s: GameState, order: Order): GameState {
  const { state, result } = tryApplyOrder(s, order);
  if (!result.ok) throw new Error(`${order.kind} refused: ${result.reason}`);
  return state;
}

const rich = (s: GameState) => setTreasury(s, N1, 50_000);

describe('FR-1130 the fort ladder', () => {
  it('FR-1130 costs $5,000 / $7,500 / $10,000; level 2 needs the Bessemer Converter, level 3 Large Artillery', () => {
    expect(FORT_COST).toEqual({ 1: 5000, 2: 7500, 3: 10000 });
    expect(FORT_LEVEL_TECHNOLOGY).toEqual({ 2: 'bessemerConverter', 3: 'largeArtillery' });
  });

  it('FR-1130 a province without a fort builds level 1 for $5,000, as before', () => {
    const s = engineerOn(rich(continent()), SE_SEAT);
    expect(nextFortLevel(s, tileAt(s, SE_SEAT))).toBe(1);
    expect(validateOrder(s, fort(SE_SEAT))).toEqual({ ok: true });
    const after = applied(s, fort(SE_SEAT));
    expect(treasury(s, N1) - treasury(after, N1)).toBe(5000);
    expect(tileAt(after, SE_SEAT).constructionJob).toMatchObject({ kind: 'fort', fortLevel: 1, durationTurns: 3 });
  });

  it('FR-1130 the capital\'s province (level 1) offers level 2: refused without the Bessemer Converter, $7,500 with it', () => {
    const s = rich(continent());
    expect(nextFortLevel(s, tileAt(s, CAPITAL))).toBe(2);
    expect(validateOrder(s, fort(CAPITAL))).toEqual({ ok: false, reason: 'missing-technology', techId: 'bessemerConverter' });
    const able = setTechnologies(s, N1, 'bessemerConverter');
    expect(validateOrder(able, fort(CAPITAL))).toEqual({ ok: true });
    const after = applied(able, fort(CAPITAL));
    expect(treasury(able, N1) - treasury(after, N1)).toBe(7500);
    expect(tileAt(after, CAPITAL).constructionJob).toMatchObject({ kind: 'fort', fortLevel: 2 });
  });

  it('FR-1130 any tile of the province counts: a farm in the capital\'s province offers level 2 too', () => {
    const s = engineerOn(rich(continent()), '3-9');
    expect(tileAt(s, '3-9').provinceId).toBe(SW1);
    expect(nextFortLevel(s, tileAt(s, '3-9'))).toBe(2);
    expect(validateOrder(s, fort('3-9'))).toMatchObject({ ok: false, reason: 'missing-technology', techId: 'bessemerConverter' });
  });

  it('FR-1130 level 3 needs Large Artillery and costs $10,000; level 3 is the last', () => {
    const s = setTile(rich(continent()), CAPITAL, { fortLevel: 2 });
    expect(nextFortLevel(s, tileAt(s, CAPITAL))).toBe(3);
    expect(validateOrder(setTechnologies(s, N1, 'bessemerConverter'), fort(CAPITAL))).toEqual({ ok: false, reason: 'missing-technology', techId: 'largeArtillery' });
    const able = setTechnologies(s, N1, 'bessemerConverter', 'largeArtillery');
    const after = applied(able, fort(CAPITAL));
    expect(treasury(able, N1) - treasury(after, N1)).toBe(10000);
    const top = setTile(able, CAPITAL, { fortLevel: 3 });
    expect(nextFortLevel(top, tileAt(top, CAPITAL))).toBeUndefined();
    expect(validateOrder(top, fort(CAPITAL))).toEqual({ ok: false, reason: 'invalid-site' });
  });

  it('FR-1130 one fort job a province: a second engineer\'s fort elsewhere in it is refused', () => {
    const s = setTechnologies(rich(continent()), N1, 'bessemerConverter');
    const building = applied(s, fort(CAPITAL));
    const second = engineerOn(setTile(building, CAPITAL, { constructionJob: { ...tileAt(building, CAPITAL).constructionJob!, workerId: 'someone-else' } }), '3-9');
    expect(validateOrder(second, fort('3-9'))).toEqual({ ok: false, reason: 'invalid-site' });
  });

  it('FR-1130 the finished job raises its tile to its level; a cancel this turn refunds that level\'s price', () => {
    const s = setTechnologies(rich(continent()), N1, 'bessemerConverter');
    const ordered = applied(s, fort(CAPITAL));
    const cancelled = applied(ordered, { kind: 'cancelWorkerAction', nationId: N1, workerId: ENGINEER, tileId: CAPITAL });
    expect(treasury(cancelled, N1)).toBe(treasury(s, N1));

    let game = ordered;
    for (let i = 0; i < 3; i++) game = resolveTurn(game, {}, game.seed).state;
    expect(tileAt(game, CAPITAL).fortLevel).toBe(2);
    expect(tileAt(game, CAPITAL).constructionJob).toBeUndefined();
    expect(fortLevelOf(game, SW1)).toBe(2);
  });

  it('FR-1130 a job saved without a level builds level 1, as before', () => {
    const s = engineerOn(rich(continent()), SE_SEAT);
    const ordered = applied(s, fort(SE_SEAT));
    const job = { ...tileAt(ordered, SE_SEAT).constructionJob! };
    delete job.fortLevel;
    let game = setTile(ordered, SE_SEAT, { constructionJob: job });
    for (let i = 0; i < 3; i++) game = resolveTurn(game, {}, game.seed).state;
    expect(tileAt(game, SE_SEAT).fortLevel).toBe(1);
    expect(fortLevelOf(game, SE1)).toBe(1);
  });
});

// --- FR-1131 fort guns -------------------------------------------------------------------------

const R1 = 'regiment-1';
const R2 = 'regiment-2';
const A1 = 'regiment-3';

const atWar = (s: GameState) =>
  setPair(s, N1, ARVELIA, { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
const borderWar = (): GameState => atWar(relocate(continent('world'), [R1, R2, A1], NE1));
const attack = (s: GameState) => applied(s, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: [R1, R2, A1], toProvinceId: ARVELIA_P });

function stubContext(draws: number, rulesRevision?: RulesRevision) {
  const events: GameEvent[] = [];
  const stream: Rng = { next: () => draws };
  const ctx: TurnContext = {
    turn: 1,
    nextTurn: 2,
    rng: { next: () => { throw new Error('shared stream'); } },
    rngFor: () => stream,
    orders: [],
    emit: e => { events.push(e); },
    ...(rulesRevision && { rulesRevision }),
  };
  return { ctx, events };
}
const reportOf = (events: GameEvent[]): BattleReport =>
  events.find((e): e is Extract<GameEvent, { type: 'battle-resolved' }> => e.type === 'battle-resolved')!;

describe('FR-1131 a fort fields one free gun per level', () => {
  it('FR-1131 Arvelia behind a level-2 fort: two fort guns (Artillery, health 100) after its militia, fort protection, flagged', () => {
    const s = setTile(borderWar(), ARVELIA_SEAT, { fortLevel: 2 });
    const guns = fortGunsOf(s, ARVELIA_P);
    expect(guns.map(g => [g.regiment.type, g.regiment.name, g.regiment.health, g.protection, g.fortGun])).toEqual([
      ['artillery', 'Fort gun 1', 100, { kind: 'fort', level: 2, percent: 40 }, true],
      ['artillery', 'Fort gun 2', 100, { kind: 'fort', level: 2, percent: 40 }, true],
    ]);
    expect(fortGunsOf(borderWar(), ARVELIA_P)).toEqual([]);

    const { ctx, events } = stubContext(0.99);
    combatSystem(attack(s), ctx);
    const report = reportOf(events);
    const lines = report.regiments.filter(r => r.fortGun);
    expect(lines.map(l => [l.type, l.side, l.ownerId, l.name])).toEqual([
      ['artillery', 'defender', ARVELIA, 'Fort gun 1'],
      ['artillery', 'defender', ARVELIA, 'Fort gun 2'],
    ]);
    // every shot misses: the guns fired each round, as the militia did
    const gunIds = lines.map(l => l.id);
    expect(report.rounds[0].shots.filter(shot => gunIds.includes(shot.shooterId))).toHaveLength(2);
  });

  it('FR-1131 a fort without regiments is held by its guns; they never rout, are no regiment and leave no army', () => {
    const s = setTile(clearArmy(borderWar(), ARVELIA, ARVELIA_P), ARVELIA_SEAT, { fortLevel: 1 });
    const { ctx, events } = stubContext(0);
    const after = combatSystem(attack(s), ctx);
    const report = reportOf(events);
    expect(report.rounds.length).toBeGreaterThan(0);
    const gun = report.regiments.find(r => r.fortGun)!;
    expect(gun.fate === 'routed').toBe(false);
    expect(battleFrames(report).some(f => f.regiments.some(r => r.id === gun.id && r.status === 'routed'))).toBe(false);
    expect(after.armies.some(a => a.regiments.some(r => r.id === gun.id))).toBe(false);
  });

  it('FR-1131 the estimate counts the guns: 3 Minutemen and 1 gun behind a level-1 fort', () => {
    const s = setTile(borderWar(), ARVELIA_SEAT, { fortLevel: 1 });
    expect(defenceOf(s, ARVELIA_P)).toBeCloseTo((3 * 5 + 16) / 0.7, 9);
    expect(battleEstimate(s, [R1], ARVELIA_P).defence).toBeCloseTo((3 * 5 + 16) / 0.7, 9);
  });
});

describe('FR-1132 rules revision "j2"', () => {
  it('FR-1132 a province map settles as "j2"; a turn replayed under "ports" fields no fort gun', () => {
    const s = newGame({ seed: 1, world: 'continent' });
    expect(settlementRevision(s)).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2
    expect(resolveTurn(s, {}, s.seed).state.rulesRevision).toBe('sqn'); // FR-1665: sqn since several squadrons at sea; FR-1245: j18 since J18; FR-1266: j21 since J21; FR-1273: j25 since T2

    const fortified = attack(setTile(borderWar(), ARVELIA_SEAT, { fortLevel: 1 }));
    const old = stubContext(0.99, 'ports');
    combatSystem(fortified, old.ctx);
    expect(reportOf(old.events).regiments.some(r => r.fortGun)).toBe(false);
    const now = stubContext(0.99, 'j2');
    combatSystem(fortified, now.ctx);
    expect(reportOf(now.events).regiments.filter(r => r.fortGun)).toHaveLength(1);
  });
});

describe('FR-1134 technology texts name the fort levels', () => {
  it('FR-1134 Bessemer Converter: level 2 forts; Large Artillery: level 3 forts; no "planned"', () => {
    expect(technologyById('bessemerConverter')!.effect).toMatch(/level 2 forts/);
    expect(technologyById('largeArtillery')!.effect).toMatch(/level 3 forts/);
    for (const id of ['bessemerConverter', 'largeArtillery']) expect(technologyById(id)!.effect).not.toMatch(/forts are planned/i);
  });
});
