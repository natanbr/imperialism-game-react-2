// D1 (FR-926 to FR-929): the protected results of each difficulty level, measured in headless games on the continent.
// The human plays one of the frozen sim policies, planned on a Normal view of the state, so only the computer's level
// changes between the rows: the diplomat (FR-509, FR-545's 24 seeds), whose Council wins measure how hard the computer
// contests a peaceful human, and the idle human (seeds 1 to 8), whose first war and lost provinces measure how hard it
// presses a passive one. Each level's numbers are pinned: a change to a row of COMPUTER_SETTINGS moves them, on purpose
// and with the owner (docs/ai-tuning/BACKLOG.md T-020). B-A08: Testland as a computer player, measured on the same seeds.
import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '@/types/GameState';
import { runGame, type GameRecord } from './harness';
import { POLICIES } from './policies';
import type { HumanPolicy } from './humans';

const DIPLOMAT_SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const IDLE_SEEDS = Array.from({ length: 8 }, (_, i) => i + 1);
const TESTLAND = 'nation-1';
const VALDORIA = 'nation-2';
/** The measured games take about 15 s per level on one worker; a level measured alone also measures Normal. */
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
  /** Who won the game, and how ("council" by turn 40 for every recorded game). */
  winner: string;
}

interface LevelRecord {
  /** The seeds of the 24 on which the diplomat human won the Council by turn 40. */
  diplomatWins: number[];
  /** The computer's mean score at the end of those 24 games, rounded. */
  computerScoreVsDiplomat: number;
  idle: IdleGame[];
  /** FR-929: computer orders the engine refused, invariant violations of the idle games, regiments lost for want of pay. */
  unsound: number;
}

const councilWinBy40 = (game: GameRecord, nationId: string): boolean =>
  game.final.gameOver?.reason === 'council' && game.final.gameOver.turn <= 40 && game.final.gameOver.winnerId === nationId;
const lastTurn = (game: GameRecord) => game.turns[game.turns.length - 1];
const unsoundIn = (game: GameRecord): number => game.turns.reduce((n, t) =>
  n + t.ordersRejected.length + t.invariantViolations.length + t.disbands.filter(d => d.reason === 'no-pay').length, 0);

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

async function measure(difficulty: Difficulty): Promise<LevelRecord> {
  const diplomatWins: number[] = [];
  let computerScore = 0;
  let unsound = 0;
  for (const seed of DIPLOMAT_SEEDS) {
    const game = runGame({ seed, human: atNormal(POLICIES.diplomat), difficulty, checkInvariants: false });
    if (councilWinBy40(game, TESTLAND)) diplomatWins.push(seed);
    computerScore += lastTurn(game).score[VALDORIA];
    unsound += unsoundIn(game);
    await yieldToRunner();
  }
  const idle: IdleGame[] = [];
  for (const seed of IDLE_SEEDS) {
    const game = runGame({ seed, human: 'idle', difficulty });
    idle.push(idleGame(game, VALDORIA, TESTLAND));
    unsound += unsoundIn(game);
    await yieldToRunner();
  }
  return { diplomatWins, computerScoreVsDiplomat: Math.round(computerScore / DIPLOMAT_SEEDS.length), idle, unsound };
}

const measured = new Map<Difficulty, Promise<LevelRecord>>();
const record = (difficulty: Difficulty): Promise<LevelRecord> => {
  if (!measured.has(difficulty)) measured.set(difficulty, measure(difficulty));
  return measured.get(difficulty)!;
};
const meanWarTurn = (r: LevelRecord): number => r.idle.reduce((n, g) => n + (g.warOnHuman || 41), 0) / r.idle.length;

describe('FR-926 FR-927 the protected results of each level (continent, 24 diplomat games and 8 idle games)', () => {
  it('FR-927 Normal: the computer before D1; the diplomat wins 17 of 24, and the idle human is attacked on turns 27 to 34', async () => {
    const normal = await record('normal');
    expect(normal).toEqual(PINNED.normal);
    // FR-545's floor, measured with the same policy
    expect(normal.diplomatWins.length).toBeGreaterThanOrEqual(14);
  }, MEASURE_MS);

  it('FR-926 FR-927 Easy is easier: the diplomat wins more Councils and the idle human is attacked later', async () => {
    const [easy, normal] = [await record('easy'), await record('normal')];
    expect(easy).toEqual(PINNED.easy);
    expect(easy.diplomatWins.length).toBeGreaterThan(normal.diplomatWins.length);
    expect(meanWarTurn(easy)).toBeGreaterThan(meanWarTurn(normal));
  }, 2 * MEASURE_MS);

  it('FR-926 FR-927 Hard is harder: the diplomat wins fewer Councils; the idle games are Normal\'s (no Hard knob binds there)', async () => {
    const [hard, normal] = [await record('hard'), await record('normal')];
    expect(hard).toEqual(PINNED.hard);
    expect(hard.diplomatWins.length).toBeLessThan(normal.diplomatWins.length);
    expect(hard.idle).toEqual(normal.idle);
  }, 2 * MEASURE_MS);

  it('FR-929 every level plays sound games: no computer order refused, no invariant broken, no regiment lost for want of pay', async () => {
    for (const level of ['easy', 'normal', 'hard'] as const) expect({ level, unsound: (await record(level)).unsound }).toEqual({ level, unsound: 0 });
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
    const valdoria = (await record('normal')).idle;
    expect(testland.every(g => g.winner === `${TESTLAND} by council on 40`)).toBe(true);
    expect(valdoria.every(g => g.winner === `${VALDORIA} by council on 40`)).toBe(true);
    const mean = (games: IdleGame[]) => Math.round(games.reduce((n, g) => n + g.score, 0) / games.length);
    expect([mean(testland), mean(valdoria)]).toEqual([1197, 1132]);
  }, MEASURE_MS);
});

// The measured records (2026-12-07, D1). Re-record only with the change that moves them and its BACKLOG entry (T-020).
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
const PINNED: Record<'normal' | 'easy' | 'hard', LevelRecord> & { testlandAsComputer: IdleGame[] } = {
  normal: { diplomatWins: [3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 20, 21, 22, 23, 24], computerScoreVsDiplomat: 1053, idle: NORMAL_IDLE, unsound: 0 },
  easy: {
    diplomatWins: DIPLOMAT_SEEDS,
    computerScoreVsDiplomat: 1058,
    idle: [
      idleRow(1, 36, 1125, VALDORIA),
      idleRow(2, 31, 1136, VALDORIA),
      idleRow(3, 36, 1155, VALDORIA),
      idleRow(4, 31, 1090, VALDORIA),
      idleRow(5, 32, 1084, VALDORIA),
      idleRow(6, 31, 1105, VALDORIA),
      idleRow(7, 31, 1060, VALDORIA),
      idleRow(8, 32, 1094, VALDORIA),
    ],
    unsound: 0,
  },
  // Seeds 7 and 24 lost to the computer; the idle games are Normal's, game for game
  hard: { diplomatWins: [3, 4, 5, 6, 8, 11, 12, 13, 14, 15, 16, 20, 21, 22, 23], computerScoreVsDiplomat: 1040, idle: NORMAL_IDLE, unsound: 0 },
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
