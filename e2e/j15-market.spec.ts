import { test, expect, startSeededGame, type Page } from './seededGame';
import { pairKey } from '../src/app/engine/diplomacy/relations';

// J15 (FR-1113, FR-1183 to FR-1185; card Q-28 "Between turns and a Trade tab"; rules 11 section 1.2): the store's first
// game (seed 1) with Testland's consulate in Arvelia; bid 2 coal on the Board of Trade and End Turn. The Market book opens
// on Coal: Arvelia among the Offering Nations, "Testland (us): 2 units" among the Bidding Nations; the arrow keys and the
// spine's tabs turn the pages; its "Deal Book" button goes on to the Deal Book with the purchase; the Board of Trade's
// "Market" tab shows the same round. Set SCREENSHOT_DIR to save j15-market.png there.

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
const market = (page: Page) => page.getByRole('dialog', { name: /^Market — / });

test('FR-1113 FR-1183 FR-1184 FR-1185 a coal bid, End Turn: the Market book shows who offered and who bid, then the Deal Book', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await startSeededGame(page, (game) => {
    const key = pairKey('nation-1', 'minor-1');
    game.diplomacy[key] = { ...game.diplomacy[key], consulates: [...game.diplomacy[key].consulates, 'nation-1'].sort() };
  });
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });

  await page.getByRole('button', { name: /Open Market/ }).click();
  const coalPlus = board(page).getByTestId('trade-row-coal').getByRole('button', { name: 'Buy one more Coal', exact: true });
  await coalPlus.click();
  await coalPlus.click();
  await expect(board(page).getByTestId('trade-row-coal').getByTestId('bid')).toHaveText('2');
  await board(page).getByRole('button', { name: 'Close Board of Trade' }).click();

  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(market(page)).toBeVisible();
  await expect(market(page).getByTestId('market-commodity')).toHaveText('Coal');
  await expect(market(page).getByTestId('market-date')).toHaveText('Turn 1, Spring 1815');
  await expect(market(page).getByTestId('market-offers')).toContainText(/Arvelia: \d+ units?/);
  await expect(market(page).getByTestId('market-bids').getByRole('listitem').first()).toHaveText('Testland (us): 2 units');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/j15-market.png` });

  // FR-1184: the book's keys and the spine's tabs
  // the focus is on the open page's tab, so the keys work right after opening (no click first)
  await expect(market(page).getByRole('tab', { name: 'Coal', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(market(page).getByTestId('market-commodity')).not.toHaveText('Coal');
  await page.keyboard.press('ArrowLeft');
  await expect(market(page).getByTestId('market-commodity')).toHaveText('Coal');

  // FR-1183: on to the Deal Book
  await market(page).getByRole('button', { name: 'Deal Book', exact: true }).click();
  await expect(market(page)).toHaveCount(0);
  const dealBook = page.getByRole('dialog', { name: /^Deal Book/ });
  await expect(dealBook.getByRole('list', { name: 'Bought' })).toContainText(/Bought \d Coal from Arvelia/);
  await page.keyboard.press('Escape');
  await expect(dealBook).toHaveCount(0);
  // the focus goes back where it was before the turn ended
  await expect(page.getByRole('button', { name: /Advance Turn/ })).toBeFocused();

  // FR-1185: the Board of Trade's Market tab, the same round
  await page.getByRole('button', { name: /Open Market/ }).click();
  await board(page).getByRole('tab', { name: 'Market', exact: true }).click();
  await expect(board(page).getByTestId('board-tab-market').getByTestId('market-commodity')).toHaveText('Coal');
  expect(errors).toEqual([]);
});
