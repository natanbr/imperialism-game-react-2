import { expect, startSeededGame, test, type Page, startFromMenu } from './seededGame';

// FR-790 to FR-795 (roadmap "New-player guidance", 2026-12-02): the tutorial walks a first turn in the real page.
// Set SCREENSHOT_DIR to also save tutorial-*.png there.

const card = (page: Page) => page.getByTestId('tutorial');
const atStep = (page: Page, id: string) => expect(card(page)).toHaveAttribute('data-step', id);

async function shot(page: Page, name: string) {
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png` });
}

/** The ring's box is around the control's box (4 px out, a pixel of rounding either way). */
async function expectRingAround(page: Page, control: ReturnType<Page['locator']>) {
  const ring = await page.getByTestId('tutorial-ring').boundingBox();
  const box = await control.boundingBox();
  expect(ring && box).toBeTruthy();
  expect(Math.abs(ring!.x - (box!.x - 4))).toBeLessThanOrEqual(1);
  expect(Math.abs(ring!.width - (box!.width + 8))).toBeLessThanOrEqual(1);
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('FR-790 to FR-794 the tutorial walks the first turn: City, a mill, Diplomacy, the Board of Trade, End Turn', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startSeededGame(page);
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });

    // FR-790: About starts it on step 1, focused; FR-791: not a dialog
    await page.getByRole('button', { name: /^About$/ }).click();
    await page.getByRole('dialog', { name: 'About' }).getByRole('button', { name: 'Tutorial' }).click();
    await atStep(page, 'goal');
    await expect(card(page)).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await shot(page, 'tutorial-goal');

    // FR-794: the civilians step rings our stack on the capital
    await card(page).getByRole('button', { name: 'Next' }).click();
    await atStep(page, 'civilians');
    await expectRingAround(page, page.locator('[data-testid="worker-stack"][data-nation-id="nation-1"]').first());
    await card(page).getByRole('button', { name: 'Next' }).click();

    // FR-793: the City button, then a mill, each move the tutorial on
    await atStep(page, 'city');
    await expectRingAround(page, page.locator('[data-tutorial="city"]'));
    await shot(page, 'tutorial-city');
    await page.locator('[data-tutorial="city"]').click();
    await atStep(page, 'building');
    await expectRingAround(page, page.getByTestId('city-textileMill'));
    await page.getByTestId('city-textileMill').click();
    await atStep(page, 'production');

    // FR-791: the card is over the mill's own popup (FR-729) and its buttons answer the pointer there
    const capital = page.getByRole('dialog').first();
    await expect(capital).toBeVisible();
    await shot(page, 'tutorial-production');
    await card(page).getByRole('button', { name: 'Next' }).click();
    await atStep(page, 'diplomacy');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Back to the map: the top bar is in front of the City
    await page.getByRole('button', { name: 'Back to map' }).click();

    await page.locator('[data-tutorial="diplomacy"]').click();
    await atStep(page, 'market');
    await page.keyboard.press('Escape');
    await page.locator('[data-tutorial="market"]').click();
    await atStep(page, 'army');
    await page.keyboard.press('Escape');
    await card(page).getByRole('button', { name: 'Next' }).click();

    // FR-793: Advance Turn (the key "n" still works with the card shown) moves to the last step
    await atStep(page, 'end-turn');
    await expectRingAround(page, page.locator('[data-tutorial="advance-turn"]'));
    await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.keyboard.press('n');
    await atStep(page, 'finish');
    await card(page).getByRole('button', { name: 'Finish' }).click();
    await expect(card(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('FR-790 How to play on a first game offers the tutorial', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    await page.goto('/');
    await startFromMenu(page);
    const howTo = page.getByRole('dialog', { name: 'How to play' });
    await howTo.getByRole('button', { name: 'Start the tutorial' }).click();
    await expect(howTo).toHaveCount(0);
    await atStep(page, 'goal');
    // Closed this way it counts as seen (FR-430)
    expect(await page.evaluate(() => localStorage.getItem('imperialism-remake.howto-seen'))).toBe('1');
    await context.close();
  });

  test('FR-1456 a first visit: the start menu hides the map; its tutorial starts on the original\'s world', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    await page.goto('/');
    const menu = page.getByRole('dialog', { name: 'Imperialism' });
    await expect(menu.getByRole('button', { name: 'New game' })).toBeFocused();
    await shot(page, 'start-menu');
    await menu.getByRole('button', { name: 'New game' }).click();
    await shot(page, 'start-menu-choices');
    const box = (await page.getByRole('dialog', { name: 'New game' }).boundingBox())!;
    expect(box.y >= 0 && box.y + box.height <= 720).toBe(true);
    await page.getByRole('button', { name: 'Back' }).click();
    await menu.getByRole('button', { name: 'Start the tutorial' }).click();
    await atStep(page, 'goal');
    await expect(page.locator('[data-testid="tile"][data-terrain="capital"]')).toHaveCount(7 + 16);
    await shot(page, 'start-tutorial');
    await context.close();
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('FR-795 at 390x844 the card hangs under the top bar 8 px in, scrolls nothing sideways and leaves the City button free', async ({ page }) => {
    await startSeededGame(page);
    await page.getByRole('button', { name: /About/ }).click();
    await page.getByRole('dialog', { name: 'About' }).getByRole('button', { name: 'Tutorial' }).click();
    await atStep(page, 'goal');
    const box = (await card(page).boundingBox())!;
    const bar = (await page.getByTestId('topbar').boundingBox())!;
    expect(box.x).toBeCloseTo(8, 0);
    expect(box.x + box.width).toBeCloseTo(390 - 8, 0);
    expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot(page, 'tutorial-phone');
    // The City step: the button at the bottom left is what a tap at its centre hits, and the tap moves on
    await card(page).getByRole('button', { name: 'Next' }).click();
    await card(page).getByRole('button', { name: 'Next' }).click();
    await atStep(page, 'city');
    const city = page.locator('[data-tutorial="city"]');
    const c = (await city.boundingBox())!;
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-tutorial="city"]') !== null, { x: c.x + c.width / 2, y: c.y + c.height / 2 })).toBe(true);
    await city.click();
    await atStep(page, 'building');
  });
});
