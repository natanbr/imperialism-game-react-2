// M18b readability in the running app, from the seed 1 save (e2e/seededGame.ts), at 1366x768 and at 390 px wide:
// FR-563 the Board of Trade says Buy and Sell; FR-568 the top bar has no score or Council line and Stats opens them;
// FR-569 a refused order (Expand Steel mill with no lumber or steel) is a toast over the page, not a line in the dialog.
// No sideways page scroll. Screenshots go to the test's output folder (testInfo.outputPath), or SCREENSHOT_DIR when set.
import type { TestInfo } from '@playwright/test';
import { continueSavedGame, expect, startSeededGame, test, type Page, chooseMenu, menuButton } from './seededGame';
import { createGameStore } from '../src/app/store/rootStore';
import { saveOf } from '../src/app/store/persistence';
import { newGame } from '../src/app/engine/newGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

async function expectNoSidewaysScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

async function expectInsideWindow(page: Page, box: { x: number; y: number; width: number; height: number }) {
  const size = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height + 0.5);
}

test('FR-404 scrolling a focused score out of Overview hides its parts until the score returns', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await startSeededGame(page);
  await chooseMenu(page, 'Status');
  const overview = page.getByRole('tabpanel', { name: 'Overview' });
  const score = overview.getByTestId('hud-score');
  const parts = overview.getByTestId('score-parts');
  await score.focus();
  await expect(parts).toBeVisible();

  await overview.evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
  await expect(score).not.toBeInViewport();
  await expect(score).toBeFocused();
  await expect(parts).toBeHidden();

  await overview.evaluate(panel => { panel.scrollTop = 0; });
  await expect(score).toBeInViewport();
  await expect(score).toBeFocused();
  await expect(parts).toBeVisible();
  await expectInsideWindow(page, (await parts.boundingBox())!);
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  const at = `${viewport.width}x${viewport.height}`;
  test.describe(`M18b at ${at}`, () => {
    test.use({ viewport });

    test(`FR-563 at ${at} the Board of Trade says Buy and Sell, never Bid or Offer`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page);
      await page.getByRole('button', { name: 'Open Market' }).click();
      const board = page.getByRole('dialog', { name: /^Board of Trade/ });
      await expect(board).toBeVisible();
      await expect(board.getByRole('button', { name: 'Buy one more Coal' })).toBeAttached();
      // Re-targeted by M18c FR-574 FR-575: a row shows the stepper of the side chosen (Clothing opens on Buy here), and the
      // duration line is in the Details under the table (FR-906); every tab is read for the old words
      // M18c review round: Buy and Sell are radios (were toggle buttons)
      await board.getByRole('radio', { name: 'Sell Clothing', exact: true }).click();
      await expect(board.getByRole('button', { name: 'Sell one more Clothing' })).toBeAttached();
      const words = () =>
        board.evaluate((el) => {
          const names = [...el.querySelectorAll('[aria-label], [title]')].map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''}`);
          return [el.textContent ?? '', ...names].join(' ');
        });
      expect(await words()).not.toMatch(/\b(bid|bids|bidder|offer|offers|offered)\b/i);
      await expect(board.getByTestId('board-duration')).toHaveText('Buy and sell orders last one turn; production orders in the Capital stay.');
      expect(await words()).not.toMatch(/\b(bid|bids|bidder|offer|offers|offered)\b/i);
      await board.getByRole('tab', { name: 'Trade policies', exact: true }).click();
      expect(await words()).not.toMatch(/\b(bid|bids|bidder|offer|offers|offered)\b/i);
      await expectNoSidewaysScroll(page);
      await board.getByRole('button', { name: 'List', exact: true }).click();
      expect(await words()).not.toMatch(/\b(bid|bids|bidder|offer|offers|offered)\b/i);
      await expectNoSidewaysScroll(page);
      expect(errors).toEqual([]);
    });

    test(`FR-568 at ${at} the top bar shows no score or Council line; Stats shows the score, standing and votes`, async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page);
      const bar = page.getByTestId('topbar');
      await expect(bar.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
      await expect(bar.locator('.nation-stats')).toContainText('$');
      for (const id of ['hud-score', 'score-rank', 'next-council']) await expect(page.getByTestId(id), id).toHaveCount(0);
      await chooseMenu(page, 'Status');
      const stats = page.getByRole('dialog', { name: 'Status' });
      await expect(stats.getByTestId('hud-score')).toHaveText(/^Score: \d+$/);
      await expect(stats.getByTestId('score-rank')).toHaveText(/^(1st|2nd) of 2$/);
      await expect(stats.getByTestId(/^score-row-/)).toHaveCount(2);
      await expect(stats.getByTestId('next-council')).toContainText('7 of 12 votes wins · Council: turn 41 (Spring 1825)'); // T5 (FR-1291): the original Council, one meeting
      await expect(stats.getByTestId('council-projection')).toHaveText(/^If it met now: Testland \d+, Valdoria \d+, abstain \d+ of 12; (7 needed|(Testland|Valdoria) reaches the 7-vote threshold)$/); // T5: the Council Projection can give 7 at the start
      await expectInsideWindow(page, (await stats.boundingBox())!);
      await expectNoSidewaysScroll(page);
      await page.screenshot({ path: shotPath(testInfo, `m18b-stats-${at}.png`) });
      await stats.getByRole('button', { name: 'Close status' }).click();
      await expect(stats).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test(`FR-610 FR-611 at ${at} settled rankings have equal bars for ties and a keyboard-readable history`, async ({ page }, testInfo) => {
      const game = newGame({ seed: 1, world: 'continent' });
      const [human, rival] = game.nations;
      // Give just the human's expansion: a scripted rival also expands before the first settlement.
      rival.controller = 'human';
      human.industry.buildings = structuredClone(rival.industry.buildings);
      human.warehouse.lumber = 10;
      human.warehouse.steel = 10;
      const store = createGameStore({ game });
      for (let turn = 1; turn <= 5; turn++) {
        if (turn === 3) expect(store.getState().submitOrder({ kind: 'expandBuilding', nationId: human.id, building: 'steelMill' }).ok).toBe(true);
        store.getState().advanceTurn();
      }
      expect(store.getState().rankHistory?.[0].places.industry).toEqual([{ nationId: human.id, place: 1 }, { nationId: rival.id, place: 1 }]);
      expect(store.getState().rankHistory?.[2].places.industry).toEqual([{ nationId: human.id, place: 1 }, { nationId: rival.id, place: 2 }]);
      await continueSavedGame(page, saveOf(store.getState()));
      const opener = menuButton(page, 'Status');
      await chooseMenu(page, 'Status');
      const stats = page.getByRole('dialog', { name: 'Status' });
      await stats.getByRole('tab', { name: 'Overview' }).focus();
      await page.keyboard.press('ArrowRight');
      const rankings = stats.getByRole('tabpanel', { name: 'Rankings' });
      await expect(stats.getByRole('tab', { name: 'Rankings' })).toBeFocused();
      const measure = rankings.getByLabel('Measure', { exact: true });
      await expect(measure.locator('option')).toHaveText([
        'Council standing', 'Council Projection', 'Interior Strength', 'Army strength (land)', 'Industry (installed capacity)', 'Labour (available output)',
        'Transport (freight cars)', 'Merchant marine (cargo capacity)', 'World exports (units sold this turn)',
      ]);
      const turn = rankings.getByLabel('Resolved turn', { exact: true });
      await expect(turn).toHaveValue('5');
      await measure.selectOption({ label: 'Industry (installed capacity)' });
      await turn.focus();
      await turn.press('Home');
      await expect(turn).toHaveValue('1');
      const placings = rankings.getByRole('list', { name: 'Placings on turn 1' });
      await expect(placings.getByRole('listitem')).toHaveText([/1st.*Testland/, /1st.*Valdoria/]);
      await expect(placings.getByTestId('nation-flag')).toHaveCount(2);
      const bars = await placings.getByTestId('rank-bar').evaluateAll(els => els.map(el => el.getBoundingClientRect().width));
      expect(bars[0]).toBeGreaterThan(0);
      expect(bars).toEqual([bars[0], bars[0]]);
      const markers = rankings.locator('svg circle');
      await expect(markers).toHaveCount(2);
      for (const marker of await markers.all()) {
        const box = (await marker.boundingBox())!;
        expect(box.width).toBeGreaterThan(0);
        expect(box.width, 'the selected-turn marker is round').toBeCloseTo(box.height, 2);
      }
      const history = rankings.getByRole('table', { name: 'Industry (installed capacity) by turn' });
      await expect(history.getByRole('columnheader')).toHaveText(['Turn', 'Testland', 'Valdoria']);
      await expect(history.getByRole('row')).toHaveCount(6);
      await expect(history.getByRole('row').nth(1)).toHaveText(/1.*1st.*1st/);
      await expect(history.getByRole('row').nth(3)).toHaveText(/3.*1st.*2nd/);
      await expectInsideWindow(page, (await stats.boundingBox())!);
      expect(await rankings.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expectNoSidewaysScroll(page);
      await page.screenshot({ path: shotPath(testInfo, `m18g-rankings-${at}.png`) });
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });

    test(`FR-569 at ${at} a refused order is a toast over the page, not a line in the dialog; Close takes it away`, async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page, (game) => {
        const warehouse = game.nations.find((n) => n.id === 'nation-1')!.warehouse as unknown as Record<string, number>;
        warehouse.lumber = 0;
        warehouse.steel = 0;
      });
      await chooseMenu(page, 'Capital');
      const capital = page.getByRole('dialog', { name: /Capital/ });
      await expect(capital).toBeVisible();
      const top = (await capital.boundingBox())!.y;
      await capital.getByRole('button', { name: 'Expand Steel mill' }).click();
      const toast = page.getByTestId('toast');
      await expect(toast).toHaveCount(1);
      await expect(toast.getByTestId('toast-text')).toHaveText(/refused: not enough goods in the warehouse\.$/);
      await expect(page.getByTestId('toast-alerts')).toHaveAttribute('aria-live', 'assertive');
      await expect(page.getByTestId('capital-refusal')).toHaveCount(0);
      // Over the page: fixed, inside the window, and the dialog did not move down
      expect(await page.getByTestId('toasts').evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
      await expectInsideWindow(page, (await toast.boundingBox())!);
      // Review 2026-11-23: clear of the map's zoom buttons and its status line (MapView.module.css, bottom of the map area)
      const toastBox = (await toast.boundingBox())!;
      const overlaps = (a: typeof toastBox, b: typeof toastBox) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      // FR-1403: the zoom steps are the pane's now; below 700 px the toasts span the window, the pane too
      const zoom = (await page.getByRole('group', { name: 'Map zoom' }).boundingBox())!;
      if (page.viewportSize()!.width >= 700) expect(overlaps(toastBox, zoom), 'the toast covers the zoom buttons').toBe(false);
      const status = await page.getByTestId('map-status').boundingBox();
      if (status) expect(overlaps(toastBox, status), 'the toast covers the map status line').toBe(false);
      expect((await capital.boundingBox())!.y).toBe(top);
      await expectNoSidewaysScroll(page);
      // WCAG AA: the text on the toast's own background, once the slide-in is over (the first screenshot caught it half faded)
      await toast.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const contrast = await toast.evaluate((el) => {
        const rgb = (c: string) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
        const lum = (c: string) => {
          const [r, g, b] = rgb(c).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const text = lum(getComputedStyle(el.querySelector('[data-testid="toast-text"]')!).color);
        const back = lum(getComputedStyle(el).backgroundColor);
        return { ratio: (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05), opacity: getComputedStyle(el).opacity };
      });
      expect(contrast.opacity).toBe('1');
      expect(contrast.ratio).toBeGreaterThanOrEqual(4.5);
      await page.screenshot({ path: shotPath(testInfo, `m18b-toast-${at}.png`) });
      await toast.getByRole('button', { name: 'Close message' }).click();
      await expect(toast).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  });
}
