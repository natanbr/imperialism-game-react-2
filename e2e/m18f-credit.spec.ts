import type { TestInfo } from '@playwright/test';
import { SAVE_KEY, saveOf, type SavedGame } from '../src/app/store/persistence';
import { createGameStore } from '../src/app/store/rootStore';
import { continueSavedGame, expect, startSeededGame, test, type Locator, type Page, answerSheet, chooseMenu, menuButton } from './seededGame';

async function expectFits(surface: Locator) {
  const overflow = await surface.evaluate(el => {
    const box = el.getBoundingClientRect();
    const panes = Array.from(el.querySelectorAll<HTMLElement>('*')).filter(child =>
      ['auto', 'scroll'].includes(getComputedStyle(child).overflowX) && child.scrollWidth > child.clientWidth);
    return { withinWindow: box.left >= 0 && box.right <= innerWidth, surface: el.scrollWidth - el.clientWidth,
      page: document.documentElement.scrollWidth - innerWidth, panes: panes.map(child => child.className) };
  });
  expect(overflow).toEqual({ withinWindow: true, surface: 0, page: 0, panes: [] });
}

async function capture(page: Page, info: TestInfo, name: string) {
  const path = process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}.png` : info.outputPath(`${name}.png`);
  await page.screenshot({ path, animations: 'disabled' });
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport });

    test('FR-607 FR-608 the Transport screen fits, and buy world Fuel without horizontal scrolling', async ({ page }) => {
      const save = saveOf(createGameStore({ seed: 1, world: 'two-islands' }).getState());
      save.game.transportAllocationsByNation = { [save.activeNationId]: { oil: 0 } };
      await continueSavedGame(page, save);
      await page.getByRole('button', { name: /Transportation of Commodities/ }).click();
      const freight = page.getByRole('dialog', { name: 'Transportation of Commodities' });
      // FR-1720: nothing to carry, so Oil is its faint picture; the saved 0 has no control of its own
      await expect(freight.getByRole('slider', { name: 'Oil' })).toHaveCount(0);
      await expect(freight.getByTestId('transport-row-oil')).toHaveText('Oil');
      await expectFits(freight);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: /Open Market/ }).click();
      const market = page.getByRole('dialog', { name: /World market/ });
      const fuel = market.getByTestId('trade-row-fuel');
      await expect(fuel).toContainText(/world market sells this/i);
      await expect(market.getByRole('button', { name: 'Buy one more Oil' })).toBeDisabled();
      await fuel.getByRole('button', { name: 'Buy one more Fuel' }).press('Enter');
      await expect(fuel.getByTestId('buy')).toHaveText('1');
      await expectFits(market);
    });

    test('FR-604–608 open credit, buy past cash, settle and Continue with the dated statement', async ({ page }, info) => {
      // A low-cash continent start. Wool is the first available stock for liquidation.
      await startSeededGame(page, game => {
        const nation = game.nations.find(n => n.controller === 'human')!;
        nation.treasury = 550;
        for (const key of Object.keys(nation.warehouse) as (keyof typeof nation.warehouse)[]) {
          nation.warehouse[key] = key === 'wool' ? 10 : 0;
        }
      });
      await chooseMenu(page, 'Warehouse');
      const warehouse = page.getByRole('dialog', { name: /Warehouse/ });
      const wool = warehouse.getByTestId('stock-wool');
      await expect(wool).toContainText('10');
      await expect(warehouse).not.toContainText(/no known local source/i);
      await expectFits(warehouse);
      await page.keyboard.press('Escape');
      // FR-930 re-recorded (land edition 5): each Great Power island has a wool pasture, so Wool has a local source and
      // no source note; old "no known local source ... open a consulate" (FR-563, FR-585, still in tests/ui/goodsSources.test.ts).
      // FR-1066 (G7): the notes are the Diplomacy screen's now
      await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
      const foreignOffice = page.getByRole('dialog', { name: /Diplomacy/ });
      await expect(foreignOffice).toBeVisible();
      await expect(foreignOffice.getByTestId('supply-wool')).toHaveCount(0);
      // ...while the region stands and lists other goods, so the absence is the Wool note's, not the region's
      const abroad = foreignOffice.getByRole('region', { name: 'Goods from abroad' });
      await expect(abroad).toBeVisible();
      await expect(abroad.getByTestId(/^supply-(?!wool$)/).first()).toBeVisible();
      await page.keyboard.press('Escape');

      const bookButton = menuButton(page, 'Deal Book');
      const book = page.getByRole('dialog', { name: /Deal Book/ });
      await chooseMenu(page, 'Deal Book');
      // FR-1561: the line is open from the start (was: a press of "Open credit line")
      await expect(book.getByRole('button', { name: 'Open credit line' })).toHaveCount(0);
      const account = book.getByRole('region', { name: 'Current credit line' });
      await expect(account).toContainText(/buying power\D*750/i);
      await page.keyboard.press('Escape');
      await expect(bookButton).toBeFocused();

      await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
      const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
      // G12 (FR-1067): the overtures stand on their own file card
      await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
      // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map
      await diplomacy.getByTestId('action-Consulate').click();
      await diplomacy.getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Open Market/ }).click();
      const board = page.getByRole('dialog', { name: 'Board of Trade' });
      // FR-585 re-recorded: Pellis sells Wool on land edition 2; old /another power may sell/
      // FR-1679: in the Details (was in the row)
      await expect(board.getByTestId('detail-row-wool')).toContainText(/open a consulate/i);
      await expect(board.getByTestId('trade-row-fish')).toHaveCount(0);
      await expect(board.getByTestId('market-power')).toContainText('$250');
      await board.getByRole('button', { name: 'Buy Coal', exact: true }).press('Enter');
      await board.getByRole('button', { name: 'Buy one more Coal', exact: true }).press('Enter');
      await expect(board.getByTestId('market-cash')).toContainText('$50');
      await expect(board.getByTestId('market-committed')).toContainText('$200');
      await expect(board.getByTestId('market-power')).toContainText('$50');
      await expectFits(board);
      await page.keyboard.press('Escape');
      const cash = page.getByTestId('topbar-cash');
      await expect(cash).toContainText('-$150');
      await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
      // FR-1524, FR-1526: the offer waits for an answer, then the Deal Book opens; closed here, it is opened again below
      // FR-1581, FR-1585: over the limit, the bank's first warning comes before the book (was: a forced sale at once)
      await answerSheet(page);
      const bank = async (title: string, text: RegExp) => {
        const card = page.getByRole('dialog', { name: title });
        await expect(card.getByTestId('reward-text')).toContainText(text);
        await expectFits(card);
        await capture(page, info, `bank-${title.replace(/\W+/g, '-')}-${size}`);
        await card.getByRole('button', { name: 'OK' }).click();
      };
      await bank('A Warning from the Bank', /We owe the bank \$265, more than our limit of \$200\./);
      await book.getByRole('button', { name: 'Close Deal Book' }).click();
      await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2');
      await expect.poll(() => page.evaluate(key =>
        (JSON.parse(localStorage.getItem(key)!) as SavedGame).game.turn, SAVE_KEY)).toBe(2);
      // $550 - $500 consulate - $198 purchase - $100 upkeep - $17 interest, half of 13% (FR-1580; was $15 at 6% and a forced sale). T2
      // (FR-1125, rules "j25"): the 2 coal at this turn's clearing price, $99
      const debt = 265;
      await expect(cash.locator('.nation-stats')).toContainText(`-$${debt}`);
      await expect(cash.getByTestId('cash-change')).toHaveText(`-$${550 + debt} last turn`);
      // The credit flow and cash require no horizontal movement
      await expectFits(page.getByTestId('topbar-status'));
      await expect(cash).toBeInViewport({ ratio: 1 });
      await capture(page, info, `top-bar-${size}`);

      await chooseMenu(page, 'Deal Book');
      await expect(book.getByTestId('deal-book-turn')).toHaveText('Turn 1, Spring 1815');
      await expect(book.getByRole('list', { name: 'Bought' })).toContainText('Bought 2 Coal from Arvelia @ $99'); // T2 (FR-1125): was @ $100
      const treasury = book.getByRole('table', { name: 'Treasury', exact: true });
      await expect(treasury.getByRole('row', { name: /interest \(13%, half each turn\)/i })).toContainText('-$17');
      await expect(treasury.getByRole('row', { name: /forced sale/i })).toHaveCount(0);
      await expect(treasury.getByRole('row', { name: /closing debt/i })).toContainText(`$${debt}`);
      await expect(treasury.getByRole('row', { name: /credit limit/i })).toContainText('$200');
      await expectFits(book);
      const statement = await treasury.innerText();
      await treasury.scrollIntoViewIfNeeded();
      await capture(page, info, `deal-book-${size}`);

      await page.reload();
      await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
      await expect(cash.locator('.nation-stats')).toContainText(`-$${debt}`);
      await chooseMenu(page, 'Deal Book');
      await expect(treasury).toHaveText(statement, { useInnerText: true });
      await page.keyboard.press('Escape');

      // FR-1581, FR-1582: the last warning, then the auction of all the wool
      await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
      await bank("The Bank's Last Warning", /by next season, the bank will sell our goods/);
      await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
      await bank('The Bank Sells Our Goods', /It sold them for \$\d+: .*10 Wool\./);
      await chooseMenu(page, 'Deal Book');
      await expect(treasury.getByRole('row', { name: /forced sale of 10 wool/i }).getByRole('rowheader')).toHaveText(/^Forced sale of 10 Wool @ \$\d+$/);
    });
  });
}
