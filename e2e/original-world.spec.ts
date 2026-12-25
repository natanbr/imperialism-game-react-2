// FR-1149, FR-1152 (J3, FR-1122; OC-01, OC-02): New game's defaults start the original's world, 7 Great Powers of 8
// provinces and 16 minors of 4, on an 84 x 52 map (FR-1451). The map, Stats, the Diplomacy screen's list and world map and the mini
// map hold its 23 countries, and it plays an End Turn. At 1440x900, where the mini map shows (FR-1096).
// Screenshots: j3-*.png in the test's output folder, or in SCREENSHOT_DIR when that is set.
import type { TestInfo } from '@playwright/test';
import { SAVE_KEY, type SavedGame } from '../src/app/store/persistence';
import { expect, startFreshSeededGame, test, type Locator, type Page } from './seededGame';

const POWERS = ['Testland', 'Valdoria', 'Corvenia', 'Estmoor', 'Rosvenia', 'Aldmere', 'Kalderon'];

async function capture(target: Page | Locator, testInfo: TestInfo, name: string) {
  const path = process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name);
  await target.screenshot({ path, animations: 'disabled' });
}

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

test('FR-1149 FR-1152 New game\'s defaults start the original\'s world: 84 x 52 tiles, 23 capitals, Stats, Diplomacy, mini map, End Turn', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startFreshSeededGame(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  await expect(panel.getByLabel('Map', { exact: true }).locator('option:checked')).toHaveText('Original world');
  await expect(panel.getByLabel('Seed', { exact: true })).toBeVisible();
  for (const label of ['Random size', 'Great Powers', 'Minor nations']) await expect(panel.getByLabel(label, { exact: true })).toHaveCount(0);
  await expect(panel.getByLabel('You play', { exact: true }).locator('option')).toHaveText(POWERS);
  await capture(page, testInfo, 'j3-new-game-panel.png');
  await panel.getByRole('button', { name: 'Start new game', exact: true }).click();

  const tiles = page.getByTestId('tile');
  await expect(tiles).toHaveCount(84 * 52, { timeout: 30_000 });
  await expect(tiles.and(page.locator('[data-terrain="capital"]'))).toHaveCount(7 + 16);
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const saved = await page.evaluate(key => {
    const game = (JSON.parse(localStorage.getItem(key)!) as SavedGame).game;
    return { worldId: game.worldId, randomMapSize: game.randomMapSize, seed: game.seed, turn: game.turn,
      counts: [game.nations.length, game.minorNations.length, game.provinces.length] };
  }, SAVE_KEY);
  expect(saved).toEqual({ worldId: 'random', randomMapSize: 'original', seed: 1, turn: 1, counts: [7, 16, 120] });
  await capture(page, testInfo, 'j3-original-map.png');

  // FR-1096: the mini map draws the whole world and frames the view, our capital marked
  const mini = page.getByTestId('mini-map');
  await expect(mini).toBeVisible();
  await expect(mini.getByTestId('mini-map-our-capital')).toHaveCount(1);
  await expect(page.getByTestId('mini-map-frame')).toHaveCount(1);
  await capture(mini, testInfo, 'j3-mini-map.png');

  await page.getByRole('button', { name: 'Stats', exact: true }).click();
  const stats = page.getByRole('dialog', { name: 'Stats' });
  await expect(stats.locator('dt:text-is("Random size") + dd')).toHaveText('Original');
  await expect(stats.locator('dt:text-is("Great Powers") + dd')).toHaveText('7');
  await expect(stats.locator('dt:text-is("Minor nations") + dd')).toHaveText('16');
  await stats.getByRole('button', { name: 'Close stats' }).click();

  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: /^Diplomacy/ });
  const countries = diplomacy.getByRole('tablist', { name: 'Countries' });
  await expect(countries.getByRole('tab')).toHaveCount(23);
  const map = diplomacy.getByRole('group', { name: 'Information map' });
  await expect(map).toBeVisible();
  for (const id of ['nation-7', 'minor-16']) await expect(map.locator(`[data-country="${id}"]`).first()).toBeVisible();
  // A click on a minor's name selects it, as on the continent (FR-1107)
  await map.getByText('Gallmora', { exact: true }).click();
  await expect(countries.getByRole('tab', { selected: true })).toContainText('Gallmora');
  const box = (await diplomacy.boundingBox())!;
  expect(box.y >= 0 && box.y + box.height <= 900).toBe(true);
  await capture(page, testInfo, 'j3-diplomacy.png');
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();

  await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41', { timeout: 30_000 });
  expect(errors).toEqual([]);
});
