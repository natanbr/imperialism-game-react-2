import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { readSave, type SavedGame } from '../src/app/store/persistence';
import { replaySession } from '../src/app/store/sessionReplay';
import { continueSavedGame, test, expect, Page, expectFreshGameSeed, chooseMenu, startFromMenu } from './seededGame';

// M12 lane L3 in the running app: the game is saved in the browser and offered back (FR-357 to FR-363), and How to play
// opens on a browser's first new game (FR-430, FR-431).
// FR-357 FR-360: a new game is written at once and End Turn writes the new turn. FR-359: a reload offers the "Saved game"
// dialog with Continue focused; Continue restores turn 2, New game starts turn 1. FR-362: a slot the game cannot load
// says why and offers New game only. FR-430: the shared storage state of playwright.config.ts sets the How to play flag;
// the describe below clears it, as a first visit has none.

test.use({ viewport: { width: 1280, height: 720 } });

const SAVE_KEY = 'imperialism-remake.save';
const HOW_TO_PLAY_KEY = 'imperialism-remake.howto-seen';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function ready(page: Page) {
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
}

/** The turn of the game in the slot, or null for an empty slot. */
const savedTurn = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw).game?.turn ?? 'unreadable');
  }, SAVE_KEY);

const savedGame = (page: Page) => page.getByRole('dialog', { name: 'Saved game' });
const turnLine = (page: Page) => page.getByTestId('turn-indicator');

test('FR-357 FR-359 FR-360 End Turn saves; a reload offers the saved game; Continue restores turn 2, New game starts turn 1', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await ready(page);
  await expect(savedGame(page)).toHaveCount(0);
  await expect.poll(() => savedTurn(page)).toBe(1);
  await expectFreshGameSeed(page);

  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(turnLine(page)).toHaveAttribute('data-turn', '2');
  await expect.poll(() => savedTurn(page)).toBe(2);

  // The slot is up to date, so the reload does not ask (FR-363)
  await page.reload();
  await expect(savedGame(page)).toBeVisible({ timeout: 15000 });
  await expect(savedGame(page).getByTestId('saved-game-text')).toHaveText(/^Testland, turn 2 of 41, /);
  await expect(savedGame(page).getByRole('button', { name: 'Continue' })).toBeFocused();
  await savedGame(page).getByRole('button', { name: 'Continue' }).click();
  await expect(savedGame(page)).toHaveCount(0);
  await expect(turnLine(page)).toHaveAttribute('data-turn', '2');

  await page.reload();
  await savedGame(page).getByRole('button', { name: 'New game' }).click();
  await expect(savedGame(page)).toHaveCount(0);
  await expectFreshGameSeed(page);
  await expect(turnLine(page)).toHaveAttribute('data-turn', '1');
  await expect.poll(() => savedTurn(page)).toBe(1);
  expect(errors).toEqual([]);
});

test('FR-626 FR-627 Continue and End Turn autosave the M18d campaign at its paid Order boundary and replay the next settlement', async ({ page }) => {
  const raw = gunzipSync(readFileSync(join(__dirname, '../tests/store/fixtures/m18d-turn-15-midturn.json.gz'))).toString();
  const original: SavedGame = JSON.parse(raw);
  expect(original.game.rulesRevision).toBe('m18d');
  // FR-626/627: (turn 10, 0 paid Orders) -> (turn 15, 1 paid Order) preserves the five historical settlements and the consulate payment.
  expect(original.replayBoundary).toMatchObject({ turn: 10, appliedOrders: 0 });
  expect(original.ordersThisTurn).toEqual([expect.objectContaining({ kind: 'proposeOverture', overture: 'consulate' })]);
  await continueSavedGame(page, original);
  await expect(turnLine(page)).toHaveAttribute('data-turn', '15');
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect.poll(() => savedTurn(page)).toBe(16);

  const autosave = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY);
  const slot = readSave({ getItem: () => autosave });
  if (slot.kind !== 'usable') throw new Error('Expected a usable End Turn autosave');
  const { save } = slot;
  expect(save.version).toBe(1);
  // FR-627 / FR-628, Task 60: provincial games settle under their own revision, so an older save keeps its own replay
  // rules. FR-641 / FR-642: the Developer's revision follows. Chain m18h -> m18i -> m18j: the autosave's marker moves
  // 'm18h' -> 'm18i' (FR-627 / FR-628), then 'm18i' -> 'm18j' (FR-641 / FR-642), then 'm18q' (FR-662), 'm18r' (FR-671) 'm18t' (FR-748), 'medals' (FR-713), 'conquest' (FR-688), 'ports' (FR-830) and 'j9' (FR-1123, a province map settles as 'j9'); the boundary and replay are unchanged.
  expect(save.game.rulesRevision).toBe('sqn'); // FR-1665; FR-1245: j18 since J18; FR-1266: j21 since J21
  expect(save.replayBoundary).toEqual({ turn: 15, appliedOrders: 1, checkpoint: original.game });
  expect(save.eventLog.slice(0, -1)).toEqual(original.eventLog);
  expect(save.eventLog.at(-1)?.turn).toBe(15);
  expect(save.orderLog.filter(entry => entry.turn === 15 && entry.nationId === original.activeNationId))
    .toEqual([{ turn: 15, nationId: original.activeNationId, orders: original.ordersThisTurn }]);
  expect(save.ordersThisTurn).toEqual([]);
  expect(replaySession(save)).toEqual(save.game);

  await page.reload();
  await savedGame(page).getByRole('button', { name: 'Continue' }).click();
  await expect(turnLine(page)).toHaveAttribute('data-turn', '16');
});

test('FR-362 a slot the game cannot load says why and offers New game only; New game overwrites it', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await page.goto('/');
  await ready(page);
  await expect.poll(() => savedTurn(page)).toBe(1);
  await page.evaluate((key) => localStorage.setItem(key, '{"version":99}'), SAVE_KEY);

  await page.reload();
  await expect(savedGame(page)).toBeVisible({ timeout: 15000 });
  await expect(savedGame(page).getByTestId('saved-game-text')).toHaveText(
    'The saved game could not be loaded (it was made by another version of the game).'
  );
  await expect(savedGame(page).getByRole('button')).toHaveText(['New game']);
  await expect(savedGame(page).getByRole('button', { name: 'New game' })).toBeFocused();
  await savedGame(page).getByRole('button', { name: 'New game' }).click();
  await expect.poll(() => savedTurn(page)).toBe(1);
  await expectFreshGameSeed(page);
  expect(errors).toEqual([]);
});

test.describe('FR-430 a browser that has not seen How to play', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('FR-430 FR-431 the first new game opens How to play with Close focused; closing records the flag; About opens it again; Continue opens it only until it was closed', async ({ page }) => {
    test.setTimeout(90000);
    const errors = collectErrors(page);
    const howTo = page.getByRole('dialog', { name: 'How to play' });
    const flag = () => page.evaluate((key) => localStorage.getItem(key), HOW_TO_PLAY_KEY);

    await page.goto('/');
    await startFromMenu(page);
    await expect(howTo).toBeVisible({ timeout: 15000 });
    await expect(howTo.getByRole('button', { name: 'Close' })).toBeFocused();
    // FR-503/506: the old score-or-nine-votes goal became a seven-vote threshold and a forced last vote.
    // T5 (FR-1291): the first game holds the original Council, one meeting on turn 41 (was turns 10, 20, 30 and 40)
    await expect(howTo.getByTestId('howto-goal')).toHaveText(
      'The Council of Governors meets on turn 41. 7 of 12 votes wins at any meeting. At the last meeting (turn 41) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).'
    );
    await expect(howTo.getByTestId('howto-money')).toContainText('Open a consulate with a minor nation in Diplomacy ($500).');
    await expect(howTo.getByTestId('howto-first-turn').getByRole('listitem')).toHaveCount(3);
    expect(await flag()).toBeNull();

    // M12 review (L3-03): a reload before Close offers the autosaved first game; Continue opens How to play again, as
    // this browser has still not closed it
    await page.reload();
    await savedGame(page).getByRole('button', { name: 'Continue' }).click();
    await expect(savedGame(page)).toHaveCount(0);
    await expect(howTo).toBeVisible();
    expect(await flag()).toBeNull();

    await howTo.getByRole('button', { name: 'Close' }).click();
    await expect(howTo).toHaveCount(0);
    expect(await flag()).not.toBeNull();

    // About holds a "How to play" button at any time; Escape closes it
    await chooseMenu(page, 'About');
    await page.getByRole('dialog', { name: 'About' }).getByRole('button', { name: 'How to play' }).click();
    await expect(page.getByRole('dialog', { name: 'About' })).toHaveCount(0);
    await expect(howTo).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(howTo).toHaveCount(0);

    // Once closed, a continued game does not open it
    await page.reload();
    await savedGame(page).getByRole('button', { name: 'Continue' }).click();
    await expect(savedGame(page)).toHaveCount(0);
    await expect(howTo).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
