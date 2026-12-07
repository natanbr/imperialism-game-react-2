// D1 (FR-926 to FR-929): the protected results of each difficulty level, measured in headless games on the continent.
// The human plays one of the frozen sim policies, planned on a Normal view of the state and on the computer before
// tuning 1 (FR-943), so only the computer's level changes between the rows: the diplomat (FR-509, FR-545's 24 seeds),
// whose Council wins measure how hard the computer contests a peaceful human, and the idle human (seeds 1 to 8), whose
// first war and lost provinces measure how hard it presses a passive one. Each level's numbers are pinned: a change to a
// row of COMPUTER_SETTINGS moves them, on purpose and with the owner (docs/ai-tuning/BACKLOG.md T-020, T-022).
// Tuning 1 (FR-945): the levels are measured on the app's game (the land of CURRENT_LAND_EDITION with the level's start
// advantages, FR-944); Normal, left untuned (T-023), is also measured on the original land, where the engine baselines
// stay until FR-934 moves them. B-A08: Testland as a computer player, on the original land.
import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '@/types/GameState';
import { CURRENT_LAND_EDITION } from '@/types/World';
import { runGame, type GameRecord } from './harness';
import { POLICIES } from './policies';
import type { HumanPolicy } from './humans';

const DIPLOMAT_SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const IDLE_SEEDS = Array.from({ length: 8 }, (_, i) => i + 1);
const TESTLAND = 'nation-1';
const VALDORIA = 'nation-2';
/** FR-945: where a level is measured: the original land (edition 1) or the game New game builds (FR-944). */
type Land = 'original' | 'app';
const LAND_OPTIONS = { original: {}, app: { landEdition: CURRENT_LAND_EDITION, levelStart: true } } as const;
/** The measured games take about 15 to 17 s per level and land on one worker; a level measured alone also measures Normal. */
const MEASURE_MS = 90_000;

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
  /** Who won the game, and how (a Council, on turn 40, or 30 on Hard's app game). */
  winner: string;
}

interface LevelRecord {
  /** The seeds of the 24 on which the diplomat human won the Council by turn 40. */
  diplomatWins: number[];
  /** The computer's mean score at the end of those 24 games, rounded. */
  computerScoreVsDiplomat: number;
  idle: IdleGame[];
  /**
   * FR-929: orders the engine refused, invariant violations of the idle games, regiments lost for want of pay; on the
   * original land every nation's, as D1 counted them; on the app's game the computer's only (FR-945: the frozen
   * diplomat's own are its policy's, BACKLOG T-024).
   */
  unsound: number;
}

const councilWinBy40 = (game: GameRecord, nationId: string): boolean =>
  game.final.gameOver?.reason === 'council' && game.final.gameOver.turn <= 40 && game.final.gameOver.winnerId === nationId;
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

async function measure(difficulty: Difficulty, land: Land): Promise<LevelRecord> {
  const diplomatWins: number[] = [];
  let computerScore = 0;
  let unsound = 0;
  for (const seed of DIPLOMAT_SEEDS) {
    const game = runGame({ seed, human: atNormal(POLICIES.diplomat), difficulty, checkInvariants: false, ...LAND_OPTIONS[land] });
    if (councilWinBy40(game, TESTLAND)) diplomatWins.push(seed);
    computerScore += lastTurn(game).score[VALDORIA];
    unsound += unsoundIn(game, land === 'app' ? VALDORIA : undefined);
    await yieldToRunner();
  }
  const idle: IdleGame[] = [];
  for (const seed of IDLE_SEEDS) {
    const game = runGame({ seed, human: 'idle', difficulty, ...LAND_OPTIONS[land] });
    idle.push(idleGame(game, VALDORIA, TESTLAND));
    unsound += unsoundIn(game, land === 'app' ? VALDORIA : undefined);
    await yieldToRunner();
  }
  return { diplomatWins, computerScoreVsDiplomat: Math.round(computerScore / DIPLOMAT_SEEDS.length), idle, unsound };
}

const measured = new Map<string, Promise<LevelRecord>>();
const record = (difficulty: Difficulty, land: Land = 'app'): Promise<LevelRecord> => {
  const key = `${difficulty} ${land}`;
  if (!measured.has(key)) measured.set(key, measure(difficulty, land));
  return measured.get(key)!;
};

describe('FR-926 FR-927 FR-945 the protected results of each level (continent, 24 diplomat games and 8 idle games)', () => {
  it('FR-927 Normal on the original land: the computer before D1; the diplomat wins 17 of 24, and the idle human is attacked on turns 27 to 34', async () => {
    const normal = await record('normal', 'original');
    expect(normal).toEqual(PINNED.normal);
    // FR-545's floor, measured with the same policy
    expect(normal.diplomatWins.length).toBeGreaterThanOrEqual(14);
  }, MEASURE_MS);

  it('FR-945 Normal on the app\'s game, untuned (T-023): the diplomat wins 16 of 24 (owner: about 12); 2 unsound idle games, T-021', async () => {
    const normal = await record('normal');
    expect(normal).toEqual(PINNED.normalApp);
    expect(normal.diplomatWins.length).toBeGreaterThanOrEqual(14);
  }, MEASURE_MS);

  it('FR-926 FR-945 Easy is easier: the diplomat wins 18 to 22 of 24 (owner: about 20), more than on Normal', async () => {
    const [easy, normal] = [await record('easy'), await record('normal')];
    expect(easy).toEqual(PINNED.easy);
    expect(easy.diplomatWins.length).toBeGreaterThanOrEqual(18);
    expect(easy.diplomatWins.length).toBeLessThanOrEqual(22);
    expect(easy.diplomatWins.length).toBeGreaterThan(normal.diplomatWins.length);
  }, 2 * MEASURE_MS);

  it('FR-926 FR-945 Hard is harder: the diplomat wins 3 to 7 of 24 (owner: about 5), fewer than on Normal', async () => {
    const [hard, normal] = [await record('hard'), await record('normal')];
    expect(hard).toEqual(PINNED.hard);
    expect(hard.diplomatWins.length).toBeGreaterThanOrEqual(3);
    expect(hard.diplomatWins.length).toBeLessThanOrEqual(7);
    expect(hard.diplomatWins.length).toBeLessThan(normal.diplomatWins.length);
  }, 2 * MEASURE_MS);

  it('FR-929 FR-945 every tuned level plays sound games on the app\'s game (the computer\'s count), and Normal on the original land (every nation\'s): no order refused, no invariant broken, no regiment lost for want of pay', async () => {
    for (const level of ['easy', 'hard'] as const) expect({ level, unsound: (await record(level)).unsound }).toEqual({ level, unsound: 0 });
    expect((await record('normal', 'original')).unsound).toBe(0);
  }, 3 * MEASURE_MS);
});

describe('FR-928 B-A08 Testland as a computer player (FR-811: the human plays Valdoria)', () => {
  it('FR-928 against an idle Valdoria, the computer\'s Testland plays sound games and wins every Council, as Valdoria does in its seat, scoring more (mean 1,197 to 1,132)', async () => {
    const testland: IdleGame[] = [];
    let unsound = 0;
    for (const seed of IDLE_SEEDS) {
      const game = runGame({ seed, human: 'idle', playAs: VALDORIA });
      expect(game.final.nations.map(n => [n.id, n.controller])).toEqual([[TESTLAND, 'scripted'], [VALDORIA, 'human']]);
      testland.push(idleGame(game, TESTLAND, VALDORIA));
      unsound += unsoundIn(game);
      await yieldToRunner();
    }
    expect(unsound).toBe(0);
    expect(testland).toEqual(PINNED.testlandAsComputer);
    const valdoria = (await record('normal', 'original')).idle;
    expect(testland.every(g => g.winner === `${TESTLAND} by council on 40`)).toBe(true);
    expect(valdoria.every(g => g.winner === `${VALDORIA} by council on 40`)).toBe(true);
    const mean = (games: IdleGame[]) => Math.round(games.reduce((n, g) => n + g.score, 0) / games.length);
    expect([mean(testland), mean(valdoria)]).toEqual([1197, 1132]);
  }, MEASURE_MS);
});

// The measured records (2026-12-07, D1 on the original land; tuning 1 on the app's game). Re-record only with the change
// that moves them and its BACKLOG entry (T-020, T-022).
/** An idle game as recorded: the human lost one province in each, and the computer won the Council on turn 40. */
const idleRow = (seed: number, warOnHuman: number, score: number, winnerId: string): IdleGame =>
  ({ seed, warOnHuman, humanProvincesLost: 1, score, winner: `${winnerId} by council on 40` });
const NORMAL_IDLE: IdleGame[] = [
  idleRow(1, 34, 1171, VALDORIA),
  idleRow(2, 31, 1100, VALDORIA),
  idleRow(3, 32, 1134, VALDORIA),
  idleRow(4, 30, 1136, VALDORIA),
  idleRow(5, 30, 1110, VALDORIA),
  idleRow(6, 31, 1112, VALDORIA),
  idleRow(7, 29, 1157, VALDORIA),
  idleRow(8, 27, 1135, VALDORIA),
];
/** An app's-game idle game: the Council's turn and the provinces lost as recorded. */
const appRow = (seed: number, warOnHuman: number, score: number, councilTurn = 40, humanProvincesLost = 1): IdleGame =>
  ({ seed, warOnHuman, humanProvincesLost, score, winner: `${VALDORIA} by council on ${councilTurn}` });
const PINNED: Record<'normal' | 'normalApp' | 'easy' | 'hard', LevelRecord> & { testlandAsComputer: IdleGame[] } = {
  normal: { diplomatWins: [3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 20, 21, 22, 23, 24], computerScoreVsDiplomat: 1053, idle: NORMAL_IDLE, unsound: 0 },
  // Tuning 1 (2026-12-07), the app's game (edition 5): the computer before tuning, as D6 measured it (FR-934, T-021):
  // seeds 4 and 7 never go to war on the idle human; 2 unsound idle-game events (not met, T-021)
  normalApp: {
    diplomatWins: [1, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 20, 21, 22, 23],
    computerScoreVsDiplomat: 1047,
    idle: [appRow(1, 31, 1140), appRow(2, 31, 1056), appRow(3, 32, 1075), appRow(4, 0, 1250, 40, 0),
      appRow(5, 33, 1124), appRow(6, 34, 1150), appRow(7, 0, 1250, 40, 0), appRow(8, 34, 1245)],
    unsound: 2,
  },
  // FR-940: sells in a cash crunch (was 24 of 24 on this land, with 2 unsound diplomat games)
  easy: {
    diplomatWins: [1, 2, 3, 4, 6, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24],
    computerScoreVsDiplomat: 1069,
    idle: [appRow(1, 29, 1204), appRow(2, 32, 1169), appRow(3, 32, 1162), appRow(4, 31, 1176),
      appRow(5, 39, 1137), appRow(6, 30, 1229), appRow(7, 31, 1259), appRow(8, 34, 1261)],
    unsound: 0,
  },
  // FR-940 to FR-942, FR-944, FR-946 to FR-948: 12 more relation points with every minor; against the idle human it
  // wins 5 of 8 Councils at the turn-30 meeting (was 16 of 24 for the diplomat on this land; 7 before FR-947 and FR-948)
  hard: {
    diplomatWins: [2, 3, 6, 10, 11, 22],
    computerScoreVsDiplomat: 916,
    idle: [appRow(1, 32, 1071), appRow(2, 29, 737, 30), appRow(3, 29, 735, 30), appRow(4, 29, 731, 30),
      appRow(5, 29, 691, 30), appRow(6, 38, 1073), appRow(7, 34, 1192), appRow(8, 29, 700, 30)],
    unsound: 0,
  },
  // B-A08: Testland's seat played by the computer against an idle Valdoria
  testlandAsComputer: [
    idleRow(1, 38, 1193, TESTLAND),
    idleRow(2, 31, 1165, TESTLAND),
    idleRow(3, 32, 1177, TESTLAND),
    idleRow(4, 30, 1127, TESTLAND),
    idleRow(5, 30, 1173, TESTLAND),
    idleRow(6, 33, 1304, TESTLAND),
    idleRow(7, 29, 1225, TESTLAND),
    idleRow(8, 27, 1214, TESTLAND),
  ],
};
