// FR-806: a Random map with 4 Great Powers, started from the New game panel, plays, saves and comes back.
import type { TestInfo } from '@playwright/test';
import { SAVE_KEY, type SavedGame } from '../src/app/store/persistence';
import { expect, startFreshSeededGame, test, type Page, chooseMenu, takeSuggestedSite, openCountryList } from './seededGame';

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const path = process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name);
  await page.screenshot({ path, animations: 'disabled' });
}

async function stageFourPowers(page: Page) {
  await chooseMenu(page, 'New game');
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  await panel.getByLabel('Map', { exact: true }).selectOption({ label: 'Random' });
  await panel.getByLabel('Great Powers', { exact: true }).selectOption({ label: '4 (you and 3 rivals)' });
  await panel.getByLabel('Seed', { exact: true }).fill('Brete');
  return panel;
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport });

    test('FR-806 FR-800 four Great Powers on a Random map: start, Stats, Diplomacy, End Turn, save and continue', async ({ page }, testInfo) => {
      await startFreshSeededGame(page);
      const panel = await stageFourPowers(page);
      const fit = await panel.evaluate(el => {
        const box = el.getBoundingClientRect();
        return { edges: [box.left, window.innerWidth - box.right, box.top, window.innerHeight - box.bottom],
          pageOverflow: document.documentElement.scrollWidth - window.innerWidth };
      });
      for (const edge of fit.edges) expect(edge).toBeGreaterThanOrEqual(0);
      expect(fit.pageOverflow).toBeLessThanOrEqual(0);
      await capture(page, testInfo, `four-powers-panel-${size}.png`);
      await panel.getByRole('button', { name: 'Start new game', exact: true }).click();
      await takeSuggestedSite(page);

      const tiles = page.getByTestId('tile');
      await expect(tiles).toHaveCount(36 * 22);
      await expect(tiles.and(page.locator('[data-terrain="capital"]'))).toHaveCount(8);
      await capture(page, testInfo, `four-powers-map-${size}.png`);

      await chooseMenu(page, 'Status');
      const stats = page.getByRole('dialog', { name: 'Status' });
      await expect(stats.getByText('Great Powers', { exact: true })).toBeVisible();
      await expect(stats.locator('dt:text-is("Great Powers") + dd')).toHaveText('4');
      await stats.getByRole('button', { name: 'Close status' }).click();

      await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
      const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
      const countries = await openCountryList(page);
      for (const name of ['Valdoria', 'Corvenia', 'Estmoor']) await expect(countries.getByRole('tab', { name, exact: true })).toBeVisible();
      await capture(page, testInfo, `four-powers-diplomacy-${size}.png`);
      await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();

      await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
      await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2');
      const saved = await page.evaluate(key => (JSON.parse(localStorage.getItem(key)!) as SavedGame).game.nations.map(n => n.name), SAVE_KEY);
      expect(saved).toEqual(['Testland', 'Valdoria', 'Corvenia', 'Estmoor']);
      await page.reload();
      await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2');
      await expect(tiles.and(page.locator('[data-terrain="capital"]'))).toHaveCount(8);
    });
  });
}
