// D1 (FR-926 to FR-929): the protected results of each difficulty level, measured in headless games on the continent.
// The human plays one of the frozen sim policies, planned on a Normal view of the state and on the computer before
// tuning 1 (FR-943), so only the computer's level changes between the rows: the diplomat (FR-509, FR-545's 24 seeds),
// whose Council wins measure how hard the computer contests a peaceful human, and the idle human (seeds 1 to 8), whose
// first war and lost provinces measure how hard it presses a passive one. Each level's numbers are pinned: a change to a
// row of COMPUTER_SETTINGS moves them, on purpose and with the owner (docs/ai-tuning/BACKLOG.md T-020, T-022).
// Tuning 1 (FR-945): the levels are measured on the app's game (the land of CURRENT_LAND_EDITION with the level's start
// advantages, FR-944). Tuning 2 (FR-992 to FR-995): Normal is tuned too and every protected sim plays the app's game, so
// the original land's Normal record (FR-927) is gone with the engine baselines it kept; B-A08, Testland as a computer
// player, plays the app's game as well. T5 (FR-1292 to FR-1295): the app's game holds the original Council (one meeting,
// turn 41) and lasts 41 turns, so a Council win counts by turn 41.
import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '@/types/GameState';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { ORIGINAL_COUNCIL_TURN_LIMIT } from '@/engine/newGame';
import { runGame, type GameRecord } from './harness';
import { POLICIES } from './policies';
import type { HumanPolicy } from './humans';

const DIPLOMAT_SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const IDLE_SEEDS = Array.from({ length: 8 }, (_, i) => i + 1);
const TESTLAND = 'nation-1';
const VALDORIA = 'nation-2';
/** FR-945, FR-992: every level is measured on the game New game builds (FR-944), as the harness plays by default. */
const APP_GAME = { landEdition: CURRENT_LAND_EDITION, levelStart: true } as const;
/** The measured games take about 20 to 23 s per level (2026-12-08) and land on one worker; a level measured alone also measures Normal. */
const MEASURE_MS = 90_000;
/** T5 (FR-1292): the app's game lasts 41 turns with the original Council, whose one meeting is its last turn (was 40). */
const LAST = ORIGINAL_COUNCIL_TURN_LIMIT;

/** The policy, planned on the state at Normal: the human side plays the same whatever the computer's level. */
const atNormal = (policy: HumanPolicy): HumanPolicy => ({ ...policy, orders: (state, context) => policy.orders({ ...state, difficulty: 'normal' }, context) });

/** What one computer did in one game against an idle human. */
interface IdleGame {
  seed: number;
  /** The turn it declared war on the human; 0 when it never did. */
  warOnHuman: number;
  /** The human's provinces it took over the game. */
  humanProvincesLost: number;
  /** Its score after the last turn played. */
  score: number;
  /** Who won the game, and how (a Council, on its last turn, 41 since T5). */
  winner: string;
}

interface LevelRecord {
  /** The seeds of the 24 on which the diplomat human won the Council by the last turn (41). */
  diplomatWins: number[];
  /** The computer's mean score at the end of those 24 games, rounded. */
  computerScoreVsDiplomat: number;
  idle: IdleGame[];
  /**
   * FR-929: orders the engine refused, invariant violations of the idle games, regiments lost for want of pay: the
   * computer's only (FR-945: the frozen diplomat's own are its policy's, BACKLOG T-024).
   */
  unsound: number;
}

const councilWinBy40 = (game: GameRecord, nationId: string): boolean =>
  game.final.gameOver?.reason === 'council' && game.final.gameOver.turn <= LAST && game.final.gameOver.winnerId === nationId;
const lastTurn = (game: GameRecord) => game.turns[game.turns.length - 1];
/** FR-929: the unsound events of a game, every nation's, or with `computerId` (FR-945, T-024) that nation's only. */
const unsoundIn = (game: GameRecord, computerId?: string): number => {
  const counted = (nationId: string) => computerId === undefined || nationId === computerId;
  return game.turns.reduce((n, t) => n + t.ordersRejected.filter(r => counted(r.nationId)).length
    + t.invariantViolations.length + t.disbands.filter(d => d.reason === 'no-pay' && counted(d.nationId)).length, 0);
};

function idleGame(game: GameRecord, computerId: string, humanId: string): IdleGame {
  const wars = game.turns.flatMap(t => t.warsDeclared);
  return {
    seed: game.seed,
    warOnHuman: wars.find(w => w.byId === computerId && w.onId === humanId)?.turn ?? 0,
    humanProvincesLost: game.turns.flatMap(t => t.provincesTaken).filter(p => p.byId === computerId && p.fromId === humanId).length,
    score: lastTurn(game).score[computerId],
    winner: `${game.final.gameOver?.winnerId ?? 'none'} by ${game.final.gameOver?.reason ?? 'none'} on ${game.final.gameOver?.turn ?? lastTurn(game).turn}`,
  };
}

/** The level's 24 diplomat games: the wins, the computer's mean score and its unsound events. */
async function measureDiplomat(difficulty: Difficulty): Promise<Omit<LevelRecord, 'idle'>> {
  const diplomatWins: number[] = [];
  let computerScore = 0;
  let unsound = 0;
  for (const seed of DIPLOMAT_SEEDS) {
    const game = runGame({ seed, human: atNormal(POLICIES.diplomat), difficulty, checkInvariants: false, ...APP_GAME });
    if (councilWinBy40(game, TESTLAND)) diplomatWins.push(seed);
    computerScore += lastTurn(game).score[VALDORIA];
    unsound += unsoundIn(game, VALDORIA);
    await yieldToRunner();
  }
  return { diplomatWins, computerScoreVsDiplomat: Math.round(computerScore / DIPLOMAT_SEEDS.length), unsound };
}

/** The level's 8 idle games and the computer's unsound events in them. */
async function measureIdle(difficulty: Difficulty): Promise<{ idle: IdleGame[]; unsound: number }> {
  const idle: IdleGame[] = [];
  let unsound = 0;
  for (const seed of IDLE_SEEDS) {
    const game = runGame({ seed, human: 'idle', difficulty, ...APP_GAME });
    idle.push(idleGame(game, VALDORIA, TESTLAND));
    unsound += unsoundIn(game, VALDORIA);
    await yieldToRunner();
  }
  return { idle, unsound };
}

const diplomatParts = new Map<Difficulty, ReturnType<typeof measureDiplomat>>();
const idleParts = new Map<Difficulty, ReturnType<typeof measureIdle>>();
/** Tuning 2: the idle games are measured apart, so a test that awaits them first keeps each test at about 20-30 s (timeout 90 s). */
const idleRecord = (difficulty: Difficulty) => {
  if (!idleParts.has(difficulty)) idleParts.set(difficulty, measureIdle(difficulty));
  return idleParts.get(difficulty)!;
};
const record = async (difficulty: Difficulty): Promise<LevelRecord> => {
  if (!diplomatParts.has(difficulty)) diplomatParts.set(difficulty, measureDiplomat(difficulty));
  const [diplomat, idle] = [await diplomatParts.get(difficulty)!, await idleRecord(difficulty)];
  return { ...diplomat, idle: idle.idle, unsound: diplomat.unsound + idle.unsound };
};

describe('FR-926 FR-945 the protected results of each level (continent, 24 diplomat games and 8 idle games)', () => {
  // Re-recorded by tuning 2 (FR-993, FR-995; T-021 and T-023 resolved): the original land's Normal record (FR-927: 17 of
  // 24, the idle human attacked on turns 27 to 34) is dropped with the engine baselines it kept (FR-992); Normal on the
  // app's game, untuned, was 16 of 24 with 2 unsound idle-game events (seed 7 lost regiments for want of pay).
  it('FR-993 FR-1292 Normal against the idle human (8 games): every game a war on it and the Council won on the last turn (41), no unsound event', async () => {
    const { idle, unsound } = await idleRecord('normal');
    expect(idle.map(g => g.warOnHuman > 0 && g.winner === `${VALDORIA} by council on ${LAST}`)).toEqual(IDLE_SEEDS.map(() => true));
    expect(unsound).toBe(0);
  }, MEASURE_MS);

  it('FR-945 FR-993 FR-994 FR-1277 FR-1294 Normal (tuning 2): the diplomat wins 10 to 14 of 24 (owner: about 12); FR-545\'s floor on Normal', async () => {
    const normal = await record('normal');
    expect(normal).toEqual(PINNED.normal);
    expect(normal.diplomatWins.length).toBeGreaterThanOrEqual(10);
    expect(normal.diplomatWins.length).toBeLessThanOrEqual(14);
  }, MEASURE_MS);

  it('FR-926 FR-945 FR-1277 FR-1293 Easy is easier: the diplomat wins 18 to 22 of 24 (owner: about 20), more than on Normal', async () => {
    const [easy, normal] = [await record('easy'), await record('normal')];
    expect(easy).toEqual(PINNED.easy);
    expect(easy.diplomatWins.length).toBeGreaterThanOrEqual(18);
    expect(easy.diplomatWins.length).toBeLessThanOrEqual(22);
    expect(easy.diplomatWins.length).toBeGreaterThan(normal.diplomatWins.length);
  }, 2 * MEASURE_MS);

  it('FR-926 FR-945 FR-1277 FR-1295 Hard is harder: the diplomat wins 3 to 7 of 24 (owner: about 5), fewer than on Normal', async () => {
    const [hard, normal] = [await record('hard'), await record('normal')];
    expect(hard).toEqual(PINNED.hard);
    expect(hard.diplomatWins.length).toBeGreaterThanOrEqual(3);
    expect(hard.diplomatWins.length).toBeLessThanOrEqual(7);
    expect(hard.diplomatWins.length).toBeLessThan(normal.diplomatWins.length);
  }, 2 * MEASURE_MS);

  // Re-recorded by tuning 2 (FR-995): Normal joins Easy and Hard on the app's game (was: Normal on the original land)
  it('FR-929 FR-945 FR-995 every level plays sound games on the app\'s game (the computer\'s count): no order refused, no invariant broken, no regiment lost for want of pay', async () => {
    for (const level of ['easy', 'normal', 'hard'] as const) expect({ level, unsound: (await record(level)).unsound }).toEqual({ level, unsound: 0 });
  }, 3 * MEASURE_MS);
});

// D4 review (FR-1023, BACKLOG T-036): the aggressor human (FR-481) declares war on the computer on turn 5 with 10
// regiments in Arvelia; FR-497 counts the idle games only, so nothing guarded these. With D4's war fleet wanted on turns
// 6 and 7, seed 11 on Normal lost 5 regiments for want of pay on turn 17 (none before D4).
const AGGRESSOR_SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
describe('FR-1023 the computer keeps its army paid against the aggressor human (12 games a level, the app\'s game)', () => {
  for (const level of ['easy', 'normal', 'hard'] as const) {
    it(`FR-1023 ${level}: no regiment of the computer's disbanded for want of pay in any aggressor game`, async () => {
      const lost: { seed: number; turn: number; regiments: number }[] = [];
      for (const seed of AGGRESSOR_SEEDS) {
        const game = runGame({ seed, human: atNormal(POLICIES.aggressor), difficulty: level, checkInvariants: false, ...APP_GAME });
        for (const t of game.turns) {
          const regiments = t.disbands.filter(d => d.reason === 'no-pay' && d.nationId === VALDORIA).reduce((n, d) => n + d.count, 0);
          if (regiments > 0) lost.push({ seed, turn: t.turn, regiments });
        }
        await yieldToRunner();
      }
      expect(lost).toEqual([]);
    }, MEASURE_MS);
  }
});

describe('FR-928 B-A08 Testland as a computer player (FR-811: the human plays Valdoria)', () => {
  // Re-recorded by tuning 2 (FR-992, FR-995): on the app's game (was the original land: Testland's mean 1,197 to
  // Valdoria's 1,132), still every Council won by the computer's seat
  // D4 (2026-12-09): the means 1,212 to 1,175 -> 1,212 to 1,176
  // T1 (FR-1271, militia regrowth): 1,212 to 1,176 -> 1,213 to 1,177 (seed 2 of each seat: the war on the human a turn later)
  // T2 (FR-1125, FR-1274, FR-1275): 1,213 to 1,177 -> 1,198 to 1,121
  // T5 (FR-1292 the original Council, 41 turns; FR-1293, FR-1294 Normal's row): 1,198 to 1,121 -> 1,254 to 1,192, every
  // Council won on turn 41
  it('FR-928 FR-995 FR-1292 against an idle Valdoria, the computer\'s Testland plays sound games and wins every Council, as Valdoria does in its seat, scoring more (mean 1,254 to 1,192)', async () => {
    const testland: IdleGame[] = [];
    let unsound = 0;
    for (const seed of IDLE_SEEDS) {
      const game = runGame({ seed, human: 'idle', playAs: VALDORIA, ...APP_GAME });
      expect(game.final.nations.map(n => [n.id, n.controller])).toEqual([[TESTLAND, 'scripted'], [VALDORIA, 'human']]);
      testland.push(idleGame(game, TESTLAND, VALDORIA));
      unsound += unsoundIn(game);
      await yieldToRunner();
    }
    expect(unsound).toBe(0);
    expect(testland).toEqual(PINNED.testlandAsComputer);
    const valdoria = (await record('normal')).idle;
    expect(testland.every(g => g.winner === `${TESTLAND} by council on ${LAST}`)).toBe(true);
    expect(valdoria.every(g => g.winner === `${VALDORIA} by council on ${LAST}`)).toBe(true);
    const mean = (games: IdleGame[]) => Math.round(games.reduce((n, g) => n + g.score, 0) / games.length);
    expect([mean(testland), mean(valdoria)]).toEqual([1254, 1192]);
  }, MEASURE_MS);
});

// The measured records (2026-12-07, D1 on the original land; tuning 1 on the app's game; 2026-12-08 tuning 2, every
// record on the app's game). Re-record only with the change that moves them and its BACKLOG entry (T-020, T-022, T-023).
/** An idle game as recorded: the human lost one province in each, and the computer won the Council on the last turn (41). */
const idleRow = (seed: number, warOnHuman: number, score: number, winnerId: string): IdleGame =>
  ({ seed, warOnHuman, humanProvincesLost: 1, score, winner: `${winnerId} by council on ${LAST}` });
/** An app's-game idle game: the Council's turn and the provinces lost as recorded. */
const appRow = (seed: number, warOnHuman: number, score: number, councilTurn = LAST, humanProvincesLost = 1): IdleGame =>
  ({ seed, warOnHuman, humanProvincesLost, score, winner: `${VALDORIA} by council on ${councilTurn}` });
const PINNED: Record<'normal' | 'easy' | 'hard', LevelRecord> & { testlandAsComputer: IdleGame[] } = {
  // Tuning 2 (FR-985 to FR-991, FR-993; 2026-12-08): was, untuned (tuning 1's normalApp), diplomat wins [1, 4, 6, 7, 8,
  // 9, 10, 11, 12, 13, 14, 16, 20, 21, 22, 23] (16), mean computer score 1047, idle wars [31, 31, 32, 0, 33, 34, 0, 34]
  // (seeds 4 and 7 never at war), scores [1140, 1056, 1075, 1250, 1124, 1150, 1250, 1245], 2 unsound (T-021). Now 13
  // wins; every seed goes to war (seed 6 on turn 40, too late to take a province); 0 unsound.
  // D4 (FR-1014 to FR-1021; 2026-12-09) moves the idle games only: scores
  // [1120, 1172, 1167, 1177, 1183, 1151, 1174, 1254] -> [1160, 1144, 1141, 1177, 1164, 1151, 1168, 1303], the same
  // wars; the diplomat's 13 wins and the mean 1106 unchanged (its war fleet waits while its army wants arms); 0 unsound.
  // T1 (FR-1270, FR-1271; 2026-12-12): the app's game regrows militia (FR-1191): still 13 wins, seeds 5, 17 -> 4, 16;
  // mean computer score 1106 -> 1113; idle seed 2: war on the human turn 32 -> 33, score 1144 -> 1151; 0 unsound.
  // T2 (FR-1125 deals at this turn's clearing price under "j25", FR-1274 the late standing bid, FR-1275 the $1,500 floor;
  // 2026-12-12): 13 -> 12 wins, [1, 2, 4, 6, 8, 9, 10, 12, 15, 16, 20, 21, 22] -> [1, 3, 5, 6, 8, 9, 10, 13, 16, 21, 22, 23]
  // (with the rule alone 17); mean computer score 1113 -> 1068; idle wars [31, 33, 30, 36, 30, 40, 30, 33] -> [32, 37, 30,
  // 30, 30, 30, 30, 33] (seed 6 now takes a province), scores [1160, 1151, 1141, 1177, 1164, 1151, 1168, 1303] -> [1145,
  // 1056, 1114, 1175, 1165, 1035, 1104, 1175]; every Council still the computer's on turn 40; 0 unsound.
  // T5 (FR-1292 the original Council: one meeting, turn 41, 41 turns; 2026-12-12): with the rule alone 11 wins [1, 2, 3, 6,
  // 7, 9, 12, 17, 18, 22, 23] (BACKLOG T-053); with FR-1293 (every scripted nation courts the first meeting from turn 11)
  // 9; with FR-1294 (FR-991's keepNeededOnly off, the crunch sales from 17 turns before the end) 11 wins [1, 5, 9, 10, 11,
  // 12, 16, 20, 21, 22, 23]; mean computer score 1068 -> 1116; idle wars [32, 37, 30, 30, 30, 30, 30, 33] -> [32, 37, 30, 30,
  // 30, 30, 30, 34], scores [1145, 1056, 1114, 1175, 1165, 1035, 1104, 1175] -> [1151, 1155, 1154, 1211, 1169, 1155, 1239,
  // 1299]; every Council the computer's, now on turn 41; 0 unsound.
  normal: {
    diplomatWins: [1, 5, 9, 10, 11, 12, 16, 20, 21, 22, 23],
    computerScoreVsDiplomat: 1116,
    idle: [appRow(1, 32, 1151), appRow(2, 37, 1155), appRow(3, 30, 1154), appRow(4, 30, 1211),
      appRow(5, 30, 1169), appRow(6, 30, 1155), appRow(7, 30, 1239), appRow(8, 34, 1299)],
    unsound: 0,
  },
  // FR-940: sells in a cash crunch (was 24 of 24 on this land, with 2 unsound diplomat games)
  // T2 (FR-1125 under "j25", FR-1276 rivalLead 5; 2026-12-12): still 20 wins (with the rule alone 22), [1, 2, 3, 4, 6, 9,
  // 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24] -> [1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20,
  // 22, 23, 24]; mean computer score 1069 -> 1058; idle wars [29, 32, 32, 31, 39, 30, 31, 34] -> [36, 38, 35, 29, 35, 30,
  // 32, 36], scores [1204, 1169, 1162, 1176, 1137, 1229, 1259, 1261] -> [1090, 1204, 1102, 1178, 1204, 1218, 1243, 1156];
  // every Council still the computer's on turn 40; 0 unsound.
  // T5 (FR-1292, 41 turns, one meeting on turn 41; 2026-12-12): with the rule alone 23 wins; with FR-1293 (courting the
  // first meeting from turn 11) 21 wins [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 17, 18, 19, 20, 22, 23, 24], no knob
  // of Easy's moved; mean computer score 1058 -> 1120; idle wars [36, 38, 35, 29, 35, 30, 32, 36] -> [34, 38, 29, 29, 35, 30,
  // 32, 36], scores [1090, 1204, 1102, 1178, 1204, 1218, 1243, 1156] -> [1207, 1204, 1189, 1233, 1196, 1251, 1245, 1285];
  // every Council the computer's, on turn 41; 0 unsound.
  easy: {
    diplomatWins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 17, 18, 19, 20, 22, 23, 24],
    computerScoreVsDiplomat: 1120,
    idle: [appRow(1, 34, 1207), appRow(2, 38, 1204), appRow(3, 29, 1189), appRow(4, 29, 1233),
      appRow(5, 35, 1196), appRow(6, 30, 1251), appRow(7, 32, 1245), appRow(8, 36, 1285)],
    unsound: 0,
  },
  // FR-940 to FR-942, FR-944, FR-946 to FR-948: 12 more relation points with every minor; against the idle human it
  // wins 5 of 8 Councils at the turn-30 meeting (was 16 of 24 for the diplomat on this land; 7 before FR-947 and FR-948)
  // D4 (FR-1014 to FR-1021; 2026-12-09): 6 -> 5 wins (seed 2 now the computer's), mean
  // computer score 916 -> 893, idle scores [1071, 737, 735, 731, 691, 1073, 1192, 700] -> [1021, 737, 734, 711, 691,
  // 1073, 1117, 700]; the same wars and Councils; 0 unsound.
  // D2 (FR-1031 to FR-1036; 2026-12-09): mean computer score 893 -> 894 (the computer's surplus offers and rival supply
  // change a few games' trade); the same wins, idle games and soundness. Review of D2 (2026-12-09: the surplus offers keep
  // the plan's reserves, FR-1032 counts only unsold offers): 894 -> 893, as before D2; the same wins, idle games, soundness.
  // T2 (FR-1125 under "j25", FR-1275 the $1,500 floor; 2026-12-12): still 5 wins (with the rule alone 9), [3, 6, 10, 11,
  // 22] -> [3, 8, 17, 18, 22]; mean computer score 893 -> 915; idle: the turn-30 Council on seeds 2, 3, 4, 5, 8 -> 1, 6, 7,
  // 8, wars [32, 29, 29, 29, 29, 38, 34, 29] -> [29, 31, 32, 30, 31, 29, 29, 29], scores [1021, 737, 734, 711, 691, 1073,
  // 1117, 700] -> [715, 1066, 1017, 1090, 935, 704, 706, 709]; 0 unsound.
  // T5 (FR-1292, 41 turns, one meeting on turn 41; 2026-12-12): with the rule alone 6 wins; with FR-1293 (courting the
  // first meeting from turn 11) 9; with FR-1295 (the push for the last meeting from 18 turns before it) 6 wins [2, 3, 5, 8,
  // 22, 24] (was [3, 8, 17, 18, 22]); mean computer score 915 -> 909; idle: no meeting before turn 41, so every Council there
  // (was turn 30 on seeds 1, 6, 7, 8), wars [29, 31, 32, 30, 31, 29, 29, 29] -> [29, 30, 32, 30, 32, 30, 31, 31], scores
  // [715, 1066, 1017, 1090, 935, 704, 706, 709] -> [1123, 1110, 1063, 1237, 983, 1022, 1264, 1130]; 0 unsound.
  hard: {
    diplomatWins: [2, 3, 5, 8, 22, 24],
    computerScoreVsDiplomat: 909,
    idle: [appRow(1, 29, 1123), appRow(2, 30, 1110), appRow(3, 32, 1063), appRow(4, 30, 1237),
      appRow(5, 32, 983), appRow(6, 30, 1022), appRow(7, 31, 1264), appRow(8, 31, 1130)],
    unsound: 0,
  },
  // B-A08: Testland's seat played by the computer against an idle Valdoria. Tuning 2 (FR-992): on the app's game, at
  // Normal; was, on the original land before tuning 2, wars [38, 31, 32, 30, 30, 33, 29, 27] and scores [1193, 1165,
  // 1177, 1127, 1173, 1304, 1225, 1214]. D4 (2026-12-09): the same wars, scores [1166, 1214, 1140, 1217, 1204, 1242,
  // 1216, 1296] -> [1148, 1188, 1153, 1217, 1219, 1216, 1212, 1345]. T1 (FR-1271, militia regrowth): seed 2 war on the
  // human 32 -> 33, score 1188 -> 1194; the other seeds unchanged. T2 (FR-1125, FR-1274, FR-1275; Normal's row): wars
  // [31, 33, 30, 36, 30, 30, 30, 33] -> [30, 33, 30, 30, 30, 33, 30, 33], scores [1148, 1194, 1153, 1217, 1219, 1216, 1212,
  // 1345] -> [1175, 1160, 1152, 1200, 1241, 1288, 1150, 1218]; every Council still won by the computer's seat.
  // T5 (FR-1292, FR-1293, FR-1294): wars [30, 33, 30, 30, 30, 33, 30, 33] -> [30, 32, 30, 30, 30, 32, 30, 34], scores
  // [1175, 1160, 1152, 1200, 1241, 1288, 1150, 1218] -> [1248, 1207, 1209, 1287, 1261, 1192, 1284, 1342]; every Council
  // won by the computer's seat on turn 41.
  testlandAsComputer: [
    idleRow(1, 30, 1248, TESTLAND),
    idleRow(2, 32, 1207, TESTLAND),
    idleRow(3, 30, 1209, TESTLAND),
    idleRow(4, 30, 1287, TESTLAND),
    idleRow(5, 30, 1261, TESTLAND),
    idleRow(6, 32, 1192, TESTLAND),
    idleRow(7, 30, 1284, TESTLAND),
    idleRow(8, 34, 1342, TESTLAND),
  ],
};
