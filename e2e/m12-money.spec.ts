import { buyOnBoard, test, expect, Page, fillOffersFromBids } from './seededGame';

// M12 lane L1 in the running app, on a new continent game (seed of the default game).
// FR-1693 (was FR-397's "Repeat last turn's trades"): turn 1, a consulate with Arvelia and a purchase of 2 coal; End Turn; on
// turn 2 the purchase of 2 coal stands.
// FR-394: on turn 2, with the consulate held, a 10% subsidy toward Arvelia set in Diplomacy shows under the coal's board
// price "Arvelia charges $N with our 10%", N = floor(P x 1.1) of the price on the row.
// FR-1693: the Details starts with "Buy and sell orders stand until we change them; each turn orders what our stock, holds and cash allow."

test.use({ viewport: { width: 1280, height: 720 } });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const board = (page: Page) => page.getByRole('dialog', { name: 'Board of Trade' });
const row = (page: Page, commodity: string) => board(page).getByTestId(`trade-row-${commodity}`);

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
}

async function openBoard(page: Page) {
  await page.getByRole('button', { name: /Open Market/ }).click();
  await expect(board(page)).toBeVisible();
}

async function closeBoard(page: Page) {
  await board(page).getByRole('button', { name: 'Close Board of Trade' }).click();
  await expect(board(page)).toHaveCount(0);
}

/** Opens Diplomacy on `screen`, picks the action `label` on our side and applies it to Arvelia on the map, then closes. */
async function inArvelia(page: Page, label: string, screen = 'Diplomatic') {
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  // G12 (FR-1067): the overtures and the trade policies stand on their own file cards
  await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: screen, exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map
  await diplomacy.getByTestId(`action-${label}`).click();
  await diplomacy.getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await expect(diplomacy).toHaveCount(0);
}

test('FR-1693 FR-394 bid 2 coal, End Turn: the purchase stands; a 10% subsidy shows the deal price under the board price', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);

  // Turn 1: a consulate with Arvelia and 2 coal bid; 
  await inArvelia(page, 'Consulate');
  await openBoard(page);
  // Re-targeted by M18c FR-575 and FR-906: the duration line opens the Details under the Board's table (it stood under the title)
  await expect(board(page).getByTestId('board-duration')).toHaveText('Buy and sell orders stand until we change them; each turn orders what our stock, holds and cash allow.');
  await buyOnBoard(page, 'Coal', 2);
  await expect(row(page, 'coal').getByTestId('bid')).toHaveText('2');
  await closeBoard(page);

  await page.getByRole('button', { name: /Advance Turn/ }).click();
  // FR-1524, FR-1526: the offer waits for an answer, then the Deal Book opens
  await (await fillOffersFromBids(page)).getByRole('button', { name: 'Close Deal Book' }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');

  // Turn 2: the purchase stands (FR-1693; was gone, and "Repeat last turn's trades" brought it back)
  await openBoard(page);
  await expect(row(page, 'coal').getByTestId('bid')).toHaveText('2');
  // Re-recorded by M18c FR-573: old "Buying: 1 of 4"
  await expect(board(page).getByTestId('market-bids')).toHaveText('Goods we buy 1 of 4');
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await closeBoard(page);

  // A 10% subsidy toward Arvelia (the consulate is held now): the coal row shows the deal price under the board price
  // FR-1073: a subsidy step sends its order at once
  await inArvelia(page, 'Subsidy 10%', 'Trade');
  await openBoard(page);
  const price = Number((await row(page, 'coal').getByTestId('price').evaluate((el) => el.firstChild?.textContent ?? '')).replace(/[^\d]/g, ''));
  // Re-targeted by M18c FR-575 and FR-906: the deal price stood under the board price; it is in the row's Notes in the Details
  await expect(board(page).getByTestId('detail-row-coal').getByTestId('deal-price')).toHaveText(`Arvelia charges $${Math.floor((price * 110) / 100).toLocaleString('en-US')} with our 10%`);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m12-board-subsidy.png` });
  await closeBoard(page);
  expect(errors).toEqual([]);
});
