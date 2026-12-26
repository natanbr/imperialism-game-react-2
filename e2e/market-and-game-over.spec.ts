import { test, expect, Page, startSeededGame, expectFreshGameSeed, oldCouncilCalendar, openHelp, chooseMenu, takeSuggestedSite } from './seededGame';
import { closeWarScreens } from './idleWar';

// FR-078: the market and the end of the game in the running app. A new game starts with $10,000 and 4 holds, and lasts
// 41 turns (FR-068; T5, FR-1291: the original Council meets once, on turn 41). Since M7 the app's continent trades with partners (FR-242): nobody buys lumber any more and a minor
// buys only clothing, furniture and hardware, and only from a Great Power holding a consulate there (FR-184, FR-185), so
// the sale takes two turns: a consulate with Pellis and 1 furniture made on turn 1, the furniture offered on the Board of
// Trade (FR-194) on turn 2. Pellis because the scripted Valdoria opens a consulate only with a minor whose offer or demand
// it will use, the first such in id order (FR-245): Arvelia on turn 1 and not Pellis by turn 2, so Pellis buys our furniture.
// FR-106, FR-109: the game-over screen names both nations beside their colours and starts a new game.
// FR-304, FR-502: on seed 1 the Council opens after turns 10, 20, 30 and 40, then elects Valdoria (T5: that game plays the
// old calendar, as an older save does; FR-1291).
// Set SCREENSHOT_DIR to also save m3-market.png and m4-game-over.png there.

const cash = (page: Page) => page.locator('.nation-stats');
const advance = (page: Page) => page.getByRole('button', { name: /Advance Turn/ });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function expectStart(page: Page, turnLimit = 41) {
  // In view once the page is live and the first view has scrolled to the capital (FR-083)
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(page.locator('[data-tile-id="2-9"]')).toBeInViewport({ timeout: 15000 });
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: 1 of ${turnLimit}`);
}

/** The HUD's cash as a number. */
const cashOf = async (page: Page) => Number((await cash(page).innerText()).replace(/[^\d-]/g, ''));

test('FR-078 open the market, offer one furniture for sale, end the turn, see the sale and the cash', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expectStart(page);
  await expect(cash(page)).toContainText('Cash: $10,000');
  await chooseMenu(page, 'Status');
  await expect(page.getByTestId('hud-score')).toContainText(/Score: \d+/);
  await page.getByRole('button', { name: 'Close status' }).click();

  // Turn 1: a consulate with Pellis, and 1 furniture from 2 lumber in the capital
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  // G12 (FR-1067): the overtures stand on their own file card
  await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map
  await diplomacy.getByTestId('action-Consulate').click();
  await diplomacy.getByRole('group', { name: /map$/ }).getByText('Pellis', { exact: true }).click();
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await chooseMenu(page, 'Capital');
  const capital = page.getByRole('dialog', { name: 'Capital' });
  await capital.getByTestId('output-furniture').getByRole('button', { name: 'More Furniture' }).click();
  await expect(capital.getByTestId('order-furniture')).toHaveText(/^1 of/);
  await page.getByRole('button', { name: 'Close capital' }).click();
  await advance(page).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
  // the consulate's $500 and the start army's $100 upkeep (FR-202)
  await expect(cash(page)).toContainText('Cash: $9,400');

  // Turn 2: offer it on the Board of Trade; Pellis buys furniture and we hold a consulate there
  await page.getByRole('button', { name: /Open Market/ }).click();
  const market = page.getByRole('dialog', { name: 'Board of Trade' });
  const furniture = market.getByTestId('trade-row-furniture');
  await expect(furniture.getByTestId('available')).toHaveText('1');
  // M18c FR-574: on the Board tab Pellis is a flag, open to us; the row opens on Sell, the sale being open
  await expect(furniture.getByRole('list', { name: 'Buyers' }).getByRole('img', { name: 'Pellis', exact: true })).toBeVisible();
  // M18c review round: a radio, aria-checked (was a toggle button, aria-pressed)
  await expect(furniture.getByRole('radio', { name: 'Sell Furniture', exact: true })).toHaveAttribute('aria-checked', 'true');
  // Re-recorded by M18c FR-573: old "Holds: 4 of 4 free"
  // Re-recorded by J4 FR-1230: old "Holds: 0 of 4 used (1 Indiaman)"
  await expect(market.getByTestId('market-holds')).toHaveText('Holds: 0 of 4 for buying; selling up to 4 a row (1 Indiaman)');
  // Re-targeted by M18c FR-575: the buyers with their units and the favourites (FR-251, once, in the note) are in the Details under the Board (FR-906)
  await market.locator('summary').click(); // FR-1407: the Details are folded
  await expect(market.getByTestId('detail-row-furniture').getByRole('list', { name: 'Buyers' }).getByRole('listitem').last()).toHaveText('Pellis: 2 units');
  await expect(market.getByTestId('board-favourites')).toHaveText(/\bPellis\b.* favours? (Testland|Valdoria)/);
  await market.getByRole('tab', { name: 'Board', exact: true }).click();

  await furniture.getByRole('button', { name: 'Sell one more Furniture' }).click();
  await expect(furniture.getByTestId('offer')).toHaveText('1');
  await expect(furniture.getByTestId('available')).toHaveText('0');
  // Re-recorded by M18c FR-573: old "Holds: 3 of 4 free"
  // Re-recorded by J4 FR-1230: old "Holds: 1 of 4 used (1 Indiaman)"; a sale takes no hold when placed
  await expect(market.getByTestId('market-holds')).toHaveText('Holds: 0 of 4 for buying; selling up to 4 a row (1 Indiaman)');
  await expect(page.getByTestId('toast')).toHaveCount(0);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m3-market.png` });
  await page.getByRole('button', { name: 'Close Board of Trade' }).click();

  const before = await cashOf(page);
  await advance(page).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 3 of 41');
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  const news = page.getByTestId('news-panel');
  await expect(news).toContainText(/Sold 1 Furniture to Pellis for \$[\d,]+\./);
  const income = Number(/Sold 1 Furniture to Pellis for \$([\d,]+)\./.exec(await news.innerText())![1].replace(/,/g, ''));
  expect(income).toBeGreaterThan(0);
  // less the start army's $100 upkeep at End Turn (FR-202)
  expect(await cashOf(page)).toBe(before + income - 100);

  expect(errors).toEqual([]);
});

test('FR-078 FR-104 FR-109 end 40 turns, see the game-over screen with both nations\' final scores; Advance Turn is disabled; New game starts again', async ({ page }) => {
  test.setTimeout(240000);
  const errors = collectErrors(page);
  await startSeededGame(page, oldCouncilCalendar);
  await expectStart(page, 40);

  const council = page.getByRole('dialog', { name: 'Council of Governors' });
  for (let turn = 1; turn <= 40; turn++) {
    await advance(page).click();
    if (turn < 40) await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${turn + 1} of 40`);
    // M13 (FR-488, FR-489): the computer's war on an idle player opens Battle screens and peace offers; closed unanswered
    await closeWarScreens(page);
    // FR-304: the Council meets on turns 10, 20, 30 and 40 and its screen opens by itself; the last one comes before the
    // game-over screen (FR-299). FR-501/502: the former undecided last meeting now elects a winner.
    if (turn % 10 === 0) {
      await expect(council).toBeVisible();
      if (turn === 40) {
        await expect(council.getByTestId('council-result')).toHaveText('Valdoria wins. We lost.');
        await expect(page.getByRole('dialog', { name: 'Game over' })).toHaveCount(0);
      }
      await council.getByRole('button', { name: turn === 40 ? 'See the final scores' : 'Close' }).click();
      await expect(council).toHaveCount(0);
      // a peace offer waits for the Council screen (FR-409)
      await closeWarScreens(page);
    }
  }

  const over = page.getByRole('dialog', { name: 'Game over' });
  await expect(over).toBeVisible();
  await expect(over.getByTestId('game-over-date')).toHaveText('The game ended after Winter 1824 (turn 40).');
  // FR-104: both nations are ranked; the scripted nation 2 grows, so the idle player need not be first
  const row = over.getByTestId('final-score-nation-1');
  const rival = over.getByTestId('final-score-nation-2');
  await expect(row.getByTestId('nation')).toContainText('(you)');
  await expect(rival.getByTestId('nation')).toHaveText('Valdoria');
  expect([await row.getByTestId('rank').textContent(), await rival.getByTestId('rank').textContent()].sort()).toEqual(['1', '2']);
  for (const part of ['treasury', 'industry', 'development', 'total']) await expect(row.getByTestId(part)).toHaveText(/^\d+$/);
  // FR-106, FR-564: each nation's name beside its flag mark
  await expect(rival.getByTestId('nation-flag')).toBeVisible();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m4-game-over.png` });

  await over.getByRole('button', { name: 'Back to the map' }).click();
  await expect(over).toHaveCount(0);
  await expect(page.getByTestId('turn-indicator')).toContainText('Game over after turn 40 of 40');
  await expect(advance(page)).toBeDisabled();
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Game over at the end of Winter 1824.');

  // The "n" shortcut reaches the store's advanceTurn, which does nothing after the end (FR-077).
  await page.keyboard.press('n');
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('News from last turn (turn 40, Winter 1824)');

  await chooseMenu(page, 'Final scores');
  await expect(over).toBeVisible();

  // FR-109: New game on the game-over screen starts the next game at once
  await over.getByRole('button', { name: /New game/ }).click();
  await expectFreshGameSeed(page);
  await expect(over).toHaveCount(0);
  await takeSuggestedSite(page);
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
  await expect(advance(page)).toBeEnabled();
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel').getByRole('heading')).toHaveText('News for turn 1');
  await expect(page.getByTestId('news-list').getByRole('listitem')).toHaveText(['New Invention: Cotton Gin']);
  // M12b (FR-474): the score table is in the right pane's Nation group, closed by default (was always shown)
  await chooseMenu(page, 'Status');
  await expect(page.getByRole('table', { name: 'Scores' }).getByTestId(/^score-row-/)).toHaveCount(7); // FR-1122: New game starts the original's world, 7 Great Powers

  expect(errors).toEqual([]);
});
