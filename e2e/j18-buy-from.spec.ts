import { test, expect, startSeededGame, type Page } from './seededGame';
import { pairKey } from '../src/app/engine/diplomacy/relations';

// J18 (FR-1115, FR-1247): the store's first game (seed 1) with Testland's consulates in Arvelia, Sundmark and Pellis. A
// 2-unit cotton bid on the Board of Trade would be filled by Arvelia and Sundmark (minors in id order); on the Trade Book
// the player picks 2 from Pellis, ends the turn, and the Deal Book shows the purchase from Pellis.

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

test('FR-1247 2 cotton picked from Pellis on the Trade Book: the Deal Book shows them bought from Pellis', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await startSeededGame(page, (game) => {
    for (const minorId of ['minor-1', 'minor-2', 'minor-4']) {
      const key = pairKey('nation-1', minorId);
      game.diplomacy[key] = { ...game.diplomacy[key], consulates: [...new Set([...game.diplomacy[key].consulates, 'nation-1'])].sort() };
    }
  });
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });

  await page.getByRole('button', { name: /Open Market/ }).click();
  const row = board(page).getByTestId('trade-row-cotton');
  await row.getByRole('radio', { name: 'Buy Cotton' }).click();
  const plus = row.getByRole('button', { name: 'Buy one more Cotton', exact: true });
  await plus.click();
  await plus.click();
  await expect(row.getByTestId('bid')).toHaveText('2');

  await board(page).getByRole('tab', { name: 'Trade Book', exact: true }).click();
  const current = board(page).getByRole('region', { name: 'Current turn 1' });
  await expect(current.getByTestId('pick-line')).toHaveText('No seller chosen: the sellers serve the bid in their order.');
  const fromPellis = current.getByRole('button', { name: 'Buy one more Cotton from Pellis', exact: true });
  await fromPellis.click();
  await fromPellis.click();
  await expect(current.getByTestId('pick-minor-4')).toHaveText('2');
  await expect(current.getByTestId('pick-line')).toHaveText('Chosen: 2 of 2 units.');
  await board(page).getByRole('button', { name: 'Close Board of Trade' }).click();

  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(market(page)).toBeVisible();
  await market(page).getByRole('button', { name: 'Deal Book', exact: true }).click();
  const bought = page.getByRole('dialog', { name: /^Deal Book/ }).getByRole('list', { name: 'Bought' });
  await expect(bought).toContainText('Bought 2 Cotton from Pellis');
  await expect(bought).not.toContainText(/Cotton from (Arvelia|Sundmark)/);
  expect(errors).toEqual([]);
});
