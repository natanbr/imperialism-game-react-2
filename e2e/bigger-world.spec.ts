// FR-846: a Large Random map with 7 Great Powers and 16 minor nations, started from the New game panel, plays a turn,
// saves and comes back. Desktop only (the phone layout is parked, roadmap F2).
import type { TestInfo } from '@playwright/test';
import { SAVE_KEY, type SavedGame } from '../src/app/store/persistence';
import { expect, startFreshSeededGame, test, type Page, chooseMenu, takeSuggestedSite, openCountryList } from './seededGame';

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const path = process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name);
  await page.screenshot({ path, animations: 'disabled' });
}

const POWERS = ['Testland', 'Valdoria', 'Corvenia', 'Estmoor', 'Rosvenia', 'Aldmere', 'Kalderon'];

test.use({ viewport: { width: 1366, height: 768 } });

test('FR-846 FR-840 FR-843 seven Great Powers and sixteen minors on a Large Random map: start, Stats, Diplomacy, End Turn, save and continue', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await startFreshSeededGame(page);
  await chooseMenu(page, 'New game');
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  await panel.getByLabel('Map', { exact: true }).selectOption({ label: 'Random' });
  await expect(panel.getByLabel('Minor nations', { exact: true })).toHaveCount(0);
  await panel.getByLabel('Random size', { exact: true }).selectOption({ label: 'Large' });
  await panel.getByLabel('Great Powers', { exact: true }).selectOption({ label: '7 (you and 6 rivals)' });
  await panel.getByLabel('Minor nations', { exact: true }).selectOption({ label: '16' });
  await expect(panel.getByLabel('You play', { exact: true }).locator('option')).toHaveText(POWERS);
  await panel.getByLabel('Seed', { exact: true }).fill('Brete');
  const fit = await panel.evaluate(el => {
    const box = el.getBoundingClientRect();
    return { edges: [box.left, window.innerWidth - box.right, box.top, window.innerHeight - box.bottom],
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  for (const edge of fit.edges) expect(edge).toBeGreaterThanOrEqual(0);
  expect(fit.pageOverflow).toBeLessThanOrEqual(0);
  await capture(page, testInfo, 'bigger-world-panel.png');
  await panel.getByRole('button', { name: 'Start new game', exact: true }).click();
  await takeSuggestedSite(page);

  const tiles = page.getByTestId('tile');
  await expect(tiles).toHaveCount(76 * 48);
  await expect(tiles.and(page.locator('[data-terrain="capital"]'))).toHaveCount(7 + 16);
  await capture(page, testInfo, 'bigger-world-map.png');

  await chooseMenu(page, 'Status');
  const stats = page.getByRole('dialog', { name: 'Status' });
  await expect(stats.locator('dt:text-is("Great Powers") + dd')).toHaveText('7');
  await expect(stats.locator('dt:text-is("Minor nations") + dd')).toHaveText('16');
  await stats.getByRole('button', { name: 'Close status' }).click();

  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  const countries = await openCountryList(page);
  for (const name of [...POWERS.slice(1), 'Halvane', 'Gallmora']) await expect(countries.getByRole('tab', { name, exact: true })).toBeVisible();
  await capture(page, testInfo, 'bigger-world-diplomacy.png');
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();

  await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2', { timeout: 30_000 });
  const saved = await page.evaluate(key => {
    const game = (JSON.parse(localStorage.getItem(key)!) as SavedGame).game;
    return [game.nations.map(n => n.name), game.minorNations.length];
  }, SAVE_KEY);
  expect(saved).toEqual([POWERS, 16]);
  await page.reload();
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2', { timeout: 30_000 });
  await expect(tiles.and(page.locator('[data-terrain="capital"]'))).toHaveCount(7 + 16);
});
