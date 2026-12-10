// FR-1075 to FR-1077 (roadmap G11, owner feedback 2026-12-09 "Idea to explore (G11)") in the running app: the railyard
// building is the Transport Office (Transport Orders), the train is the Railyard (freight cars), at 1440x900 and on a phone.
// Screenshots go to the test's output folder, or SCREENSHOT_DIR when set: g11-city-train-focus-1440.png,
// g11-transport-office-1440.png, g11-railyard-1440.png, g11-city-390.png.
import type { TestInfo } from '@playwright/test';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute('data-art-ready', 'true');
  return scene;
}

/** A point on the canvas (1536 x 1024 source px) in page px. */
async function at(page: Page, x: number, y: number) {
  const box = (await page.getByTestId('city-scene').boundingBox())!;
  return { x: box.x + (x / 1536) * box.width, y: box.y + (y / 1024) * box.height };
}

/** What the pointer reaches at a canvas point: the button's name, or the click area's plot. */
const reached = (page: Page, p: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return el?.closest('button')?.getAttribute('aria-label') ?? el?.closest('button')?.querySelector('[class*="name"]')?.textContent ?? el?.getAttribute('data-hit') ?? null;
  }, p);

test.describe('FR-1075 FR-1076 the Transport Office and the Railyard at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

  test('FR-1075 FR-1076 the station opens Transport Orders, the train the Railyard; the train keyboard-focusable, no hover tint', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page);
    await openCity(page);
    await page.mouse.move(5, 895);

    // FR-1075: the station's label and picture are the Transport Office
    const label = page.getByTestId('city-transportOffice');
    await expect(label).toHaveText(/Transport Office/);
    await expect(label).toHaveAttribute('title', 'Open Transport Office');
    const station = await at(page, 180, 480);
    expect(await reached(page, station)).toBe('transportOffice');
    await page.mouse.click(station.x, station.y);
    const transport = page.getByRole('dialog', { name: 'Transportation of Commodities' });
    await expect(transport).toBeVisible();
    await page.screenshot({ path: shotPath(testInfo, 'g11-transport-office-1440.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // FR-1076: the train is the Railyard: the engine, a wagon and the platform edge it covers; the lumber mill's yard above
    // the train stays the lumber mill's (the manifest's wide outline would have taken it)
    for (const [x, y] of [[420, 600], [80, 630], [300, 620]] as const) expect(await reached(page, await at(page, x, y)), `${x},${y}`).toBe('Railyard');
    expect(await reached(page, await at(page, 530, 562))).toBe('lumberMill');
    const engine = await at(page, 420, 600);
    expect(await page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, engine)).toBe('pointer');
    // FR-1051: the pointer on the train changes no pixel of the scene (FR-1090's name plate, shown on hover by design, hidden here)
    await page.addStyleTag({ content: '[data-testid^="city-label-"] { visibility: hidden !important; }' });
    const before = await page.getByTestId('city-scene').screenshot();
    await page.mouse.move(engine.x, engine.y);
    expect((await page.getByTestId('city-scene').screenshot()).equals(before)).toBe(true);
    await page.mouse.click(engine.x, engine.y);
    const railyard = page.getByRole('dialog', { name: 'Railyard' });
    await expect(railyard).toBeVisible();
    await expect(railyard.getByTestId('popup-banner').locator('img').first()).toBeVisible();
    await expect(railyard.getByTestId('freight-cars')).toBeVisible();
    await page.screenshot({ path: shotPath(testInfo, 'g11-railyard-1440.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // FR-1076: the keyboard reaches the train after the Transport Office, named Railyard, its outline shown on focus
    await label.focus();
    await page.keyboard.press('Tab');
    const train = page.getByRole('button', { name: 'Railyard' });
    await expect(train).toBeFocused();
    await expect(train).toHaveAttribute('title', 'Open Railyard');
    expect(await train.evaluate((b) => [getComputedStyle(b).outlineStyle, getComputedStyle(b).clipPath])).toEqual(['solid', 'none']);
    await page.screenshot({ path: shotPath(testInfo, 'g11-city-train-focus-1440.png') });
    await page.keyboard.press('Enter');
    await expect(railyard).toBeVisible();
    await page.keyboard.press('Escape');
    // The dialog gives the focus back to the train
    await expect(train).toBeFocused();
    expect(errors).toEqual([]);
  });
});

test.describe('FR-1077 the Transport Office and the Railyard at 390x844 (cards under the picture, FR-963)', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

  test('FR-1077 one card each, named Transport Office and Railyard, opening Transport Orders and the freight cars', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    const list = page.getByRole('list', { name: 'Buildings' });
    for (const [id, name, dialog] of [['transportOffice', 'Transport Office', 'Transportation of Commodities'], ['railyard', 'Railyard', 'Railyard']] as const) {
      const card = list.getByTestId(`city-${id}`);
      await card.scrollIntoViewIfNeeded();
      await expect(card, name).toBeVisible();
      await expect(card, name).toContainText(name);
      expect((await card.boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
      await card.click();
      await expect(page.getByRole('dialog', { name: dialog }), name).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog'), name).toHaveCount(0);
    }
    await list.getByTestId('city-transportOffice').scrollIntoViewIfNeeded();
    await page.screenshot({ path: shotPath(testInfo, 'g11-city-390.png') });
  });
});
