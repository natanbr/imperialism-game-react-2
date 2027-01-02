import { test, expect, continueSavedGame, startSeededGame, type Page } from './seededGame';
import { saveOf } from '../src/app/store/persistence';
import { createGameStore } from '../src/app/store/rootStore';
import { pairKey } from '../src/app/engine/diplomacy/relations';
import type { TradeCommodity } from '../src/app/types/Market';

// FR-1524 to FR-1526 (rules 11 section 1.1): the store's first game (seed 1) with Testland's consulates in Arvelia, Sundmark
// and Pellis and 4 coal bid. End Turn opens an Offer Sheet for each seller: lower the units and accept with Enter, reject
// with Escape, then the turn ends in the Deal Book. Set SCREENSHOT_DIR to save the sheets there.

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Offer Sheet' });
const shot = async (page: Page, name: string) => {
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/offer-sheet-${name}.png` });
};

async function startWithBid(page: Page, bids: Partial<Record<TradeCommodity, number>>) {
  await startSeededGame(page, (game) => {
    for (const minor of ['minor-1', 'minor-2', 'minor-4']) {
      const key = pairKey('nation-1', minor);
      game.diplomacy[key] = { ...game.diplomacy[key], consulates: [...new Set([...game.diplomacy[key].consulates, 'nation-1'])].sort() };
    }
    game.market!.orders['nation-1'] = { sell: {}, buy: bids };
    // a bid is paid when placed (FR-062)
    for (const [commodity, n] of Object.entries(bids)) game.nations[0].treasury -= n * game.market!.prices[commodity as TradeCommodity];
  });
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
}

// The answers wait a moment on a new sheet (SHEET_LOCK_MS), as a player reads it
const READ_MS = 450;

test('FR-1524 a double click on Advance Turn answers nothing; the key N opens the sheet too', async ({ page }) => {
  test.setTimeout(60000);
  await startWithBid(page, { coal: 4 });
  await page.getByTestId('end-turn').dblclick();
  await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Arvelia offers');
  await page.waitForTimeout(READ_MS);
  await sheet(page).getByRole('button', { name: 'Accept' }).dblclick();
  await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Sundmark offers');
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.keyboard.press('n');
  await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Arvelia offers');
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('FR-1524 FR-1525 FR-1526 answer each seller after End Turn, then the Deal Book', async ({ page }) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('pageerror', (err) => errors.push(err.message));
      await startWithBid(page, { coal: 4 });

      await page.getByTestId('end-turn').click();
      await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Arvelia offers');
      await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('2 units of Coal');
      await expect(sheet(page).getByTestId('offer-sheet-holds')).toHaveText('Free holds 4');
      await expect(sheet(page).getByTestId('market-commodity')).toHaveText('Coal');
      const units = sheet(page).getByRole('spinbutton', { name: 'Purchase' });
      await expect(units).toBeFocused();
      await expect(units).toHaveValue('2');
      // all of it fits the window: the answers and the advice are on screen, nothing scrolls
      for (const name of ['Reject', 'Accept', 'Fill the rest from my bids']) await expect(sheet(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      await expect(sheet(page).getByTestId('offer-sheet-advice')).toBeInViewport({ ratio: 1 });
      await shot(page, `${viewport.width}`);

      // the number is selected, so typing replaces it; Enter accepts
      await page.keyboard.type('1');
      await expect(units).toHaveValue('1');
      await page.waitForTimeout(READ_MS);
      await page.keyboard.press('Enter');
      await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Sundmark offers');
      await expect(sheet(page).getByTestId('offer-sheet-holds')).toHaveText('Free holds 3');
      await shot(page, `${viewport.width}-second`);
      await page.waitForTimeout(READ_MS);
      await page.keyboard.press('Escape');
      await expect(sheet(page).getByTestId('offer-sheet-text')).toContainText('Pellis offers');
      await page.waitForTimeout(READ_MS);
      await sheet(page).getByRole('button', { name: 'Accept' }).click();

      const dealBook = page.getByRole('dialog', { name: /^Deal Book/ });
      await expect(sheet(page)).toHaveCount(0);
      await expect(dealBook.getByRole('list', { name: 'Bought' }).getByRole('listitem')).toHaveText([/Bought 1 Coal from Arvelia/, /Bought 1 Coal from Pellis/]);
      await expect(dealBook).toContainText('Arvelia wanted to sell us 1 Coal (we declined)');
      await expect(dealBook).toContainText('Sundmark wanted to sell us 1 Coal (we declined)');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2');
      expect(errors).toEqual([]);
    });
  });
}

test('FR-1525 on the original\'s world, 16 sellers of a good: the whole sheet shows without scrolling at every window size', async ({ page }) => {
  test.setTimeout(90000);
  const save = saveOf(createGameStore({ seed: 1, world: 'random', randomMapSize: 'original' }).getState());
  for (const { id } of save.game.minorNations) {
    const key = pairKey('nation-1', id);
    save.game.diplomacy[key] = { ...save.game.diplomacy[key], consulates: ['nation-1'] };
  }
  save.game.market!.orders['nation-1'] = { sell: {}, buy: { timber: 4 } };
  await continueSavedGame(page, save);
  await page.getByTestId('end-turn').click();
  await expect(sheet(page).getByTestId('market-offers').locator(':scope > li')).toHaveCount(16);
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1600, 860], [1600, 900], [1920, 900], [1920, 1080], [2400, 1200], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    await expect(sheet(page).getByTestId('offer-sheet-advice'), `${width}x${height}`).toBeInViewport({ ratio: 1 });
    const scrolling = await sheet(page).evaluate((dialog) => [...dialog.querySelectorAll('*')]
      .filter((el) => el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)).map((el) => el.className));
    expect(scrolling, `${width}x${height}`).toEqual([]);
    if (height === 900) await shot(page, `original-${width}x${height}`);
  }
});
