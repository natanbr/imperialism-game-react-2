import type { TestInfo } from '@playwright/test';
import { SAVE_KEY, type SavedGame } from '../src/app/store/persistence';
import { expect, startFreshSeededGame, test, type Locator, type Page, chooseMenu, menuButton, takeSuggestedSite } from './seededGame';

async function stageLargeMap(page: Page, seed: string) {
  await chooseMenu(page, 'New game');
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  await panel.getByLabel('Map', { exact: true }).selectOption({ label: 'Random' });
  await panel.getByLabel('Random size', { exact: true }).selectOption({ label: 'Large' });
  await panel.getByLabel('Seed', { exact: true }).fill(seed);
  return panel;
}

async function expectPanelFits(panel: Locator) {
  const fit = await panel.evaluate(el => {
    const box = el.getBoundingClientRect();
    return {
      left: box.left, right: window.innerWidth - box.right, top: box.top, bottom: window.innerHeight - box.bottom,
      panelOverflow: el.scrollWidth - el.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  for (const edge of [fit.left, fit.right, fit.top, fit.bottom]) expect(edge).toBeGreaterThanOrEqual(0);
  expect(fit.panelOverflow).toBeLessThanOrEqual(0);
  expect(fit.pageOverflow).toBeLessThanOrEqual(0);
}

async function readSettingsSeed(page: Page) {
  await chooseMenu(page, 'Status');
  const stats = page.getByRole('dialog', { name: 'Status' });
  const text = await stats.innerText();
  expect(text).toMatch(/\bRandom\b/);
  expect(text).toMatch(/\bLarge\b/);
  expect(text).toMatch(/\bNormal\b/);
  const decimal = text.match(/\bSeed\s*:?\s*(\d+)\b/i)?.[1] ?? '';
  expect(decimal).toBe('2813929771'); // FR-588's pinned hash of Brete.
  // The value spans a grid column; double-click its first digit as a player would to copy the seed.
  await stats.getByText(decimal, { exact: true }).dblclick({ position: { x: 4, y: 8 } });
  const selection = await page.evaluate(() => window.getSelection()?.toString() ?? '');
  expect(selection).toBe(decimal);
  await stats.getByRole('button', { name: 'Close status' }).click();
  return selection;
}

// Read the persisted game and events, including deposits and province seats that the map does not display.
async function savedPosition(page: Page) {
  return page.evaluate(key => {
    const { game, eventLog, orderLog } = JSON.parse(localStorage.getItem(key)!) as SavedGame;
    return { game, eventLog, orderLog };
  }, SAVE_KEY);
}

async function openConsulateAndAdvance(page: Page) {
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  // G12 (FR-1067): the overtures stand on their own file card
  await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map
  await diplomacy.getByTestId('action-Consulate').click();
  await diplomacy.getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
  return savedPosition(page);
}

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const path = process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name);
  await page.screenshot({ path, animations: 'disabled' });
}

test.describe('FR-598 at 1366x768', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('FR-1328 a Large random map opens on the capital at 63 px tiles; zoomed out it lies wholly between the top bar and the HUD', async ({ page }, testInfo) => {
    await startFreshSeededGame(page);
    const panel = await stageLargeMap(page, 'Brete');
    await panel.getByRole('button', { name: 'Start new game', exact: true }).click();
    await takeSuggestedSite(page);
    const tiles = page.getByTestId('tile');
    await expect(tiles).toHaveCount(40 * 24);
    await expect(page.getByTestId('map-viewport')).toHaveAttribute('data-zoom', '1.5');
    await expect(page.locator('[data-tile-id]').filter({ has: page.getByTestId('worker-stack') })).toBeInViewport();
    for (let step = 0; step < 2; step++) await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect(page.getByTestId('map-viewport')).toHaveAttribute('data-zoom', String(27 / 42));
    const margins = await tiles.evaluateAll(elements => {
      const area = document.querySelector('[data-testid="map-scroll"]')!.getBoundingClientRect();
      const hud = document.querySelector('.hud-container')!.getBoundingClientRect();
      const boxes = elements.map(tile => tile.getBoundingClientRect());
      return {
        left: Math.min(...boxes.map(box => box.left)) - area.left,
        top: Math.min(...boxes.map(box => box.top)) - area.top,
        right: hud.left - Math.max(...boxes.map(box => box.right)),
        bottom: area.bottom - Math.max(...boxes.map(box => box.bottom)),
      };
    });
    for (const [edge, margin] of Object.entries(margins)) {
      expect(margin, `whole-map ${edge} margin in pixels`).toBeGreaterThanOrEqual(0);
    }
    await expect(page.getByTestId('map-viewport')).toHaveAttribute('data-zoom', String(27 / 42));
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
    await capture(page, testInfo, 'fr598-large-map-1366x768.png');
  });
});

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport });

    test('FR-595 FR-596 Continue a Random/Large game and recreate it from the decimal seed in Stats', async ({ page }, testInfo) => {
      await startFreshSeededGame(page);
      const panel = await stageLargeMap(page, 'Brete');
      await expectPanelFits(panel);
      await capture(page, testInfo, `new-game-panel-${size}.png`);
      const start = panel.getByRole('button', { name: 'Start new game', exact: true });
      await start.click();
      await takeSuggestedSite(page);
      const tiles = page.getByTestId('tile');
      const capitalTiles = tiles.and(page.locator('[data-terrain="capital"]'));
      const capitalIds = () => capitalTiles.evaluateAll(elements => elements.map(el => el.getAttribute('data-tile-id')));
      await expect(tiles).toHaveCount(40 * 24);
      await expect(capitalTiles).toHaveCount(6);
      const capitals = await capitalIds();
      const original = await savedPosition(page);
      expect(original.game).toMatchObject({ worldId: 'random', randomMapSize: 'large', difficulty: 'normal', turn: 1 });
      await capture(page, testInfo, `random-map-${size}.png`);
      const seed = await readSettingsSeed(page);

      const nextTurn = await openConsulateAndAdvance(page);
      expect(nextTurn.game.turn).toBe(2);
      await page.reload();
      await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
      expect(await readSettingsSeed(page)).toBe(seed);

      await stageLargeMap(page, seed);
      await start.click();
      await takeSuggestedSite(page);
      await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
      expect(await capitalIds()).toEqual(capitals);
      expect(await savedPosition(page)).toEqual(original);
      expect(await openConsulateAndAdvance(page)).toEqual(nextTurn);
    });

    test('FR-595 stage by keyboard, keep or cancel invalid settings, start the defaults, then start Two islands on Demo', async ({ page }) => {
      await startFreshSeededGame(page);
      await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
      await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
      const readSlot = () => page.evaluate(key => localStorage.getItem(key), SAVE_KEY);
      const before = await readSlot();
      // FR-1401, FR-1409: New game is the Game menu's first entry, its question a card that gives the focus back to Game
      const newGame = menuButton(page, 'New game');
      const panel = page.getByRole('group', { name: 'Confirm new game' });
      const map = panel.getByLabel('Map', { exact: true });
      const randomSize = panel.getByLabel('Random size', { exact: true });
      // FR-806: the Great Powers choice follows the size on the Random map
      const greatPowers = panel.getByLabel('Great Powers', { exact: true });
      const seed = panel.getByLabel('Seed', { exact: true });
      // FR-813: "You play" after the seed
      const playAs = panel.getByLabel('You play', { exact: true });
      const difficulty = panel.getByLabel('Difficulty', { exact: true });
      const start = panel.getByRole('button', { name: 'Start new game', exact: true });
      const keep = panel.getByRole('button', { name: 'Keep playing' });
      const demo = panel.getByRole('button', { name: 'Start Demo game' });

      await newGame.press('Enter');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog', { name: 'New game' })).toBeFocused();
      for (const control of [page.getByRole('button', { name: 'Close new game' }), map]) {
        await page.keyboard.press('Tab');
        await expect(control).toBeFocused();
      }
      await page.keyboard.press('End');
      await expect(map.locator('option:checked')).toHaveText('Random');
      for (const control of [randomSize, greatPowers, seed, playAs, difficulty, start, keep, demo]) {
        await page.keyboard.press('Tab');
        await expect(control).toBeFocused();
      }
      await seed.fill('4294967296');
      await expect(seed).toHaveAttribute('aria-invalid', 'true');
      await expect(seed).toHaveAttribute('aria-describedby', /\S/);
      await expect(seed).toHaveAccessibleDescription(/4294967295.*at least one letter/i);
      await expect(start).toBeDisabled();
      await expect(demo).toBeDisabled();
      await keep.click();
      await expect(panel).toHaveCount(0);
      await expect(newGame).toBeFocused();
      expect(await readSlot()).toBe(before);
      await newGame.press('Enter');
      await page.keyboard.press('Enter');
      await map.selectOption({ label: 'Two islands' });
      await map.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(newGame).toBeFocused();
      expect(await readSlot()).toBe(before);

      await newGame.press('Enter');
      await page.keyboard.press('Enter');
      // FR-1149 (J3) old -> new: the defaults are the original's world (was the continent), its seed drawn at Start
      await expect(map.locator('option:checked')).toHaveText('Original world');
      await expect(difficulty.locator('option:checked')).toHaveText('Normal');
      await start.press('Enter');
      await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
      expect((await savedPosition(page)).game).toMatchObject({ worldId: 'random', randomMapSize: 'original', seed: 1, difficulty: 'normal' });

      await takeSuggestedSite(page);
      await chooseMenu(page, 'New game');
      await map.selectOption({ label: 'Two islands' });
      await panel.getByText('Set replay seed', { exact: true }).click();
      await seed.fill('0000');
      await difficulty.selectOption({ label: 'Demo' });
      await start.click();
      await newGame.click();
      await expect(page.getByRole('menuitem', { name: 'Dashboard', exact: true })).toBeVisible();
      const islands = (await savedPosition(page)).game;
      expect(islands).toMatchObject({ worldId: 'two-islands', seed: 0, difficulty: 'demo' });
      expect(islands).not.toHaveProperty('randomMapSize');
    });
  });
}
