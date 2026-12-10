// FR-1055 to FR-1059 (roadmap G4, G5, G6) in the running app at 1440x900: the Armoury, the University and the Trade School
// opened from the City share the unit grid: the banner flush at the top, the info panel at the left of the tiles, 80 px
// tile pictures, 48 px cost pictures with "N (M)", the price and "Training: N"; "+" orders one and the count and "N (M)"
// follow; nothing scrolls at 1440x900; at 700 px wide the info panel stands above the tiles.
// Screenshots go to the test's output folder, or SCREENSHOT_DIR when set: g4-<screen>.png (the page) and
// g4-<screen>-popup.png (the popup alone).
import type { TestInfo } from '@playwright/test';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

function prepare(game: Parameters<NonNullable<Parameters<typeof startSeededGame>[1]>>[0]) {
  const stock = game.nations[0].warehouse as Record<string, number>;
  Object.assign(stock, { armaments: 3, paper: 6, cannedFood: 2, clothing: 2, furniture: 2 });
}

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
}

const SCREENS: [string, string, string, string, string][] = [
  // City target, dialog, tiles list, a tile to order, the "+" of it
  ['armoury', 'Armoury', 'Regiments', 'Regulars', 'Recruit one more Regulars'],
  ['university', 'University', 'Civilians', 'Engineer', 'Train one more Engineer'],
  ['tradeSchool', 'Trade School', 'Workers', 'Trained worker', 'Train an untrained worker'],
];

test.describe('FR-1055 the unit grid at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('FR-1055 FR-1056 FR-1057 FR-1058 FR-1059 the Armoury, University and Trade School: info panel, tiles, "N (M)", "+" orders one', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, prepare);
    await openCity(page);
    for (const [target, name, list, item, more] of SCREENS) {
      await page.getByTestId(`city-${target}`).click();
      const dialog = page.getByRole('dialog', { name });
      await expect(dialog, name).toBeVisible();
      const banner = dialog.getByTestId('popup-banner');
      const [d, b] = [(await dialog.boundingBox())!, (await banner.boundingBox())!];
      expect(Math.abs(b.y - d.y), `${name} banner at the top`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.width - d.width), `${name} banner full width`).toBeLessThanOrEqual(1);
      const tiles = dialog.getByRole('list', { name: list });
      const info = dialog.getByTestId('unit-info');
      await tiles.getByRole('button', { name: item, exact: true }).click();
      await expect(info.getByRole('heading', { level: 3 })).toHaveText(item);
      // The info panel at the left of the tiles, both inside the window; every picture loaded
      const [i, t] = [(await info.boundingBox())!, (await tiles.boundingBox())!];
      expect(i.x + i.width, `${name} info left of the tiles`).toBeLessThanOrEqual(t.x + 1);
      expect(d.y + d.height).toBeLessThanOrEqual(900);
      await expect.poll(() => dialog.locator('img').evaluateAll((imgs) => imgs.filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
      expect(await tiles.locator('img').evaluateAll((imgs) => [...new Set(imgs.map((img) => Math.round(img.getBoundingClientRect().width)))]), name).toEqual([80]);
      expect(await info.getByRole('list', { name: 'Cost' }).locator('img').evaluateAll((imgs) => [...new Set(imgs.map((img) => Math.round(img.getBoundingClientRect().width)))]), name).toEqual([48]);
      // Nothing scrolls: the tiles and the info panel show whole
      expect(await tiles.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), `${name} tiles fit`).toBe(true);
      expect(await info.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), `${name} info fits`).toBe(true);
      await expect(dialog).not.toContainText('Cash:');
      await page.screenshot({ path: shotPath(testInfo, `g4-${target}.png`) });
      await dialog.screenshot({ path: shotPath(testInfo, `g4-${target}-popup.png`) });
      // "+" orders one: the tile's count, "Training: 1" (FR-1056)
      const before = await info.getByTestId('input-amount').allTextContents();
      await tiles.getByRole('button', { name: more }).click();
      await expect(info.getByTestId('unit-ordered')).toHaveText(/: 1$/);
      await expect(info.getByTestId('input-amount')).not.toHaveText(before);
      // The keyboard: Tab from "+" goes on to the next tile's select button
      await tiles.getByRole('button', { name: more }).focus();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-pressed'))).not.toBeNull();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name }), name).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('FR-1055 the unit grid in a narrow window', () => {
  test.use({ viewport: { width: 700, height: 900 } });

  test('FR-1055 at 700 px the info panel stands above the tiles', async ({ page }, testInfo) => {
    await startSeededGame(page, prepare);
    await page.getByRole('button', { name: /Open Capital/ }).click();
    await page.getByRole('dialog', { name: /Capital/ }).getByRole('button', { name: 'Armoury' }).click();
    const dialog = page.getByRole('dialog', { name: 'Armoury' });
    await expect(dialog).toBeVisible();
    const [i, t] = [(await dialog.getByTestId('unit-info').boundingBox())!, (await dialog.getByRole('list', { name: 'Regiments' }).boundingBox())!];
    expect(i.y + i.height).toBeLessThanOrEqual(t.y + 1);
    // The info panel shows whole (its price too); the grid scrolls as one
    await expect(dialog.getByTestId('unit-info')).toHaveJSProperty('scrollHeight', await dialog.getByTestId('unit-info').evaluate((el) => el.clientHeight));
    await dialog.getByTestId('unit-price').scrollIntoViewIfNeeded();
    await expect(dialog.getByTestId('unit-price')).toBeInViewport();
    await page.screenshot({ path: shotPath(testInfo, 'g4-armoury-700.png') });
  });
});
