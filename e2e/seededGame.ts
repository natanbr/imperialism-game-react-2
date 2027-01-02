import { expect, test as base, type Page } from '@playwright/test';
import { createGameStore } from '../src/app/store/rootStore';
import { SAVE_KEY, saveOf, type SavedGame } from '../src/app/store/persistence';
import type { GameState } from '../src/app/types/GameState';

export { expect, type Locator, type Page } from '@playwright/test';

/** The store draws a new game's seed from Math.random (0 gives seed 1), then the engine uses its own seeded RNG.
 * Install before the app loads. It also covers a later New Game click and every reload of this test page. */
export const test = base.extend({
  page: async ({ page }, runWithPage) => {
    await page.addInitScript(() => { Math.random = () => 0; });
    await runWithPage(page);
  },
});

/** Read what the browser actually saved after creating a game or starting over. */
export async function expectFreshGameSeed(page: Page) {
  await expect.poll(() => page.evaluate(key => {
    const raw = localStorage.getItem(key);
    const game = raw && JSON.parse(raw).game;
    return game && { seed: game.seed, turn: game.turn };
  }, SAVE_KEY)).toEqual({ seed: 1, turn: 1 });
}

/** A true empty-slot startup for first-paint measurements. */
export async function startFreshSeededGame(page: Page) {
  await page.goto('/');
  await expectFreshGameSeed(page);
}

/** FR-1456: a first visit's start menu, then the continent on the form's other defaults. */
export async function startFromMenu(page: Page) {
  await page.getByRole('dialog', { name: 'Imperialism' }).getByRole('button', { name: 'New game' }).click();
  const choices = page.getByRole('dialog', { name: 'New game' });
  await choices.getByLabel('Map', { exact: true }).selectOption({ label: 'Continent' });
  await choices.getByRole('button', { name: 'Start new game' }).click();
}

/** FR-1576, FR-1578: a Random map on Normal opens on the choice of the capital's site; this takes the suggested one, where the capital always stood. */
export async function takeSuggestedSite(page: Page) {
  await page.getByRole('dialog', { name: 'Choose the city site' }).getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: 'Use the suggested site' }).click();
  await expect(page.getByTestId('site-pane')).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as SavedGame).game.capitalSite, SAVE_KEY)).toBe('chosen');
}

/**
 * T5 (FR-1291): the app's game holds the original Council (one meeting, on turn 41) and lasts 41 turns. A spec written for
 * the old calendar (meetings on turns 10, 20, 30 and 40, 40 turns) passes this to `startSeededGame` to play the game as an
 * older save does, which still replays unchanged.
 */
export function oldCouncilCalendar(game: GameState) {
  const mutable = game as { originalCouncil?: true; turnLimit?: number };
  delete mutable.originalCouncil;
  mutable.turnLimit = 40;
}

/**
 * FR-1561: a prepared save that jumps to a later turn is a game begun before the small original rules: with the credit line
 * open from the start, the save would need the sales of the turns it skipped (`validSavedCredit`).
 */
export function beforeOriginalRules(game: GameState): GameState {
  return { ...game, originalRules: undefined, nations: game.nations.map((nation) => ({ ...nation, creditAccount: undefined })) };
}

/** On seed 1 an idle continent game reaches the last Council, which elects Valdoria on its last turn. */
export async function startSeededGame(page: Page, prepare?: (game: GameState) => void) {
  const save = saveOf(createGameStore({ seed: 1 }).getState());
  prepare?.(save.game);
  await continueSavedGame(page, save);
}

export async function continueSavedGame(page: Page, save: SavedGame) {
  await page.addInitScript(({ key, value }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { key: SAVE_KEY, value: JSON.stringify(save) });
  await page.goto('/');
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
}

/**
 * FR-1309: the alerts, the news and the groups sit in the right pane's Help tab; a new selection switches the pane back to
 * Orders, so call this after the last click on the map.
 */
export async function openHelp(page: Page) {
  const tab = page.getByTestId('hud-tab-help');
  if ((await tab.getAttribute('aria-selected')) === 'true') return;
  // A dialog that opened by itself after End Turn (the Market book, a battle) covers the pane; the specs read the news
  // under it as before, so the tab is switched without a pointer then
  if (await page.locator('[aria-modal="true"]').count()) await tab.dispatchEvent('click');
  else await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

/** FR-1305: a click on an army marker shows the army in the right pane; its Details action opens the Army card. */
export async function openArmyDetails(page: Page) {
  await page.getByTestId('army-details').click();
}

/** FR-1670: orders `amount` units of a good on the open Board of Trade: Buy (one unit), then "+" for the rest. */
export async function buyOnBoard(page: Page, good: string, amount: number) {
  const board = page.getByRole('dialog', { name: 'Board of Trade' });
  await board.getByRole('button', { name: `Buy ${good}`, exact: true }).click();
  for (let n = 1; n < amount; n++) await board.getByRole('button', { name: `Buy one more ${good}`, exact: true }).click();
}

/**
 * FR-1524, FR-1526: after End Turn with a bid that offers reach, the Offer Sheet waits. This takes what the bids ask for from
 * every offer, so the turn settles as the bids alone would, and returns with the Deal Book it opens.
 */
export async function fillOffersFromBids(page: Page) {
  await answerSheet(page);
  const dealBook = page.getByRole('dialog', { name: /^Deal Book/ });
  await expect(dealBook).toBeVisible();
  return dealBook;
}

/** The same without waiting for the Deal Book: a reward or a letter from the bank stands before it. */
export async function answerSheet(page: Page) {
  const sheet = page.getByRole('dialog', { name: 'Offer Sheet' });
  await expect(sheet).toBeVisible();
  // a new sheet takes no answer for a moment (SHEET_LOCK_MS)
  await page.waitForTimeout(450);
  await sheet.getByRole('button', { name: 'Fill the rest from my bids' }).click();
}

const GAME_MENU = ['New game', 'About', 'Dashboard', 'Final scores'];

/** FR-1401: the pane's Game or Help button, whichever menu holds `entry`; it has the focus once that screen closes. */
export const menuButton = (page: Page, entry: string) =>
  page.getByRole('group', { name: 'Views' }).getByRole('button', { name: GAME_MENU.includes(entry) ? 'Game' : 'Help', exact: true });

/** FR-1401: opens a screen from the pane's Game menu (New game, About, ...) or Help menu (Status, Deal Book, Warehouse, Capital, ...). */
export async function chooseMenu(page: Page, entry: string) {
  await menuButton(page, entry).click();
  await page.getByRole('menuitem', { name: entry, exact: true }).click();
}

/** FR-1414: a turn opens with a waiting civilian selected: Escape drops it, a second one its tile (also with Reports open). */
export async function dropSelection(page: Page) {
  const selected = page.locator('[data-tile-id][data-selected="true"]');
  for (let i = 0; i < 2 && (await selected.count()); i++) await page.keyboard.press('Escape');
  await expect(selected).toHaveCount(0);
}

/** The Diplomacy screen (FR-1760 to FR-1767). */
export const diplomacyOf = (page: Page) => page.getByRole('dialog', { name: /^Diplomacy/ });

/** FR-1760: the screens' tabs over the map. */
export const showDiplomacyTab = (page: Page, tab: 'Information' | 'Treaties' | 'Grants' | 'Trade' | 'Military') =>
  diplomacyOf(page).getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: tab, exact: true }).click();

/** A click on a country's name on the map, where a player clicks: its page (FR-1761), or the picked grant for it (FR-1764). */
export const clickCountry = (page: Page, name: string) =>
  diplomacyOf(page).getByRole('group', { name: /map$/ }).getByText(name, { exact: true }).click();

/** The page beside the map shows `name`. */
export async function showCountry(page: Page, name: string) {
  await clickCountry(page, name);
  await expect(diplomacyOf(page).getByTestId('band-title')).toHaveText(name);
}

/** FR-1761: the list of all countries, opened from the head of the page. */
export async function openCountryList(page: Page) {
  const button = diplomacyOf(page).getByTestId('country-list-button');
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  return diplomacyOf(page).getByRole('tablist', { name: 'Countries' });
}

/** FR-1763, on the open Treaties screen: a step of friendship offered to `country`, or war declared on it, the question answered. */
export async function orderTreaty(page: Page, treaty: string, country: string) {
  await showCountry(page, country);
  await diplomacyOf(page).getByTestId(`action-${treaty}`).click();
  if (treaty === 'Declare war') await diplomacyOf(page).getByRole('group', { name: `Confirm war on ${country}` }).getByRole('button', { name: 'Declare war' }).click();
  await expect(diplomacyOf(page).getByTestId(`step-${treaty}`)).toHaveAttribute('data-state', 'ordered');
}
