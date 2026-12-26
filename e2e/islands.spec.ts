import { test, expect, Page } from './seededGame';

// FR-080 and FR-083: a new game opens on the 24x16 map (since M5 the continent: the two islands and the
// minor nations' land between them, FR-144, FR-145) with the camera on the capital 2-9
// and never beyond the map's edges. At 42 px tiles (FR-088) the map is 1,029 x 672 px and fits the
// default 1280x720 screen (e2e/look.spec.ts), so the camera rules are checked on an 800x450 screen:
// the map area left of the 250 px HUD and under the 80 px top bar (M12b, FR-465) is 550x370.
// Set SCREENSHOT_DIR to also save the whole map as m3-5-islands.png there.

const tile = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`);
const box = async (page: Page, id: string) => (await tile(page, id).boundingBox())!;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test.describe('on a screen too small for the whole map', () => {
  test.use({ viewport: { width: 800, height: 450 } });

  test('FR-083 a new game opens with the capital in the middle of the map area and the map\'s left edge at the screen\'s edge', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
    // FR-091: ready means scrolled, read at once with no waiting. M12b (FR-465): the map area is 550 x 410 under the
    // 40 px top bar (FR-1405: one row at every width), so the camera is 399 - 205 = 194
    expect(await page.getByTestId('map-scroll').evaluate((el) => ({ x: el.scrollLeft, y: el.scrollTop }))).toEqual({ x: 0, y: 194 });
    await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });
    await expect(tile(page, '2-9')).toHaveAttribute('data-terrain', 'capital');

    // Row 9 is 378 to 420 px down the map: centred at 399 px, the camera scrolled 214 px, so on the page at 80 + 185 = 265
    // (was 225, with no bar)
    const capital = await box(page, '2-9');
    expect(Math.abs(capital.y + capital.height / 2 - 265)).toBeLessThan(25);
    // The capital is 126 px from the map's left edge, so the camera stops at that edge: no space beyond
    // it. Tile 0-8 starts the map's even row 8 (odd rows are shifted 21 px).
    expect((await box(page, '0-8')).x).toBeGreaterThanOrEqual(0);
    expect((await box(page, '0-8')).x).toBeLessThan(4);

    // Edge scrolling to the left stops at the map's edge (the old camera kept going into empty space).
    await page.mouse.move(5, 225);
    await page.waitForTimeout(500);
    await page.mouse.move(300, 225);
    expect((await box(page, '0-8')).x).toBeLessThan(4);
    expect((await box(page, '0-8')).x).toBeGreaterThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test('FR-083 at the far corner the map\'s last column ends at the HUD; Center brings the capital back', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
    await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });

    await page.getByTestId('map-scroll').evaluate((el) => el.scrollTo(100000, 100000));
    await expect(tile(page, '2-9')).not.toBeInViewport();
    const corner = await box(page, '23-15');
    // 800 - 250 (HUD) = 550
    expect(Math.abs(corner.x + corner.width - 550)).toBeLessThan(4);
    expect(Math.abs(corner.y + corner.height - 450)).toBeLessThan(4);
    // FR-321 (M11): the ground scrolls with the map, its corner under the map's last tile (row 15 is odd, so shifted
    // half a tile: its right edge is the map's)
    const ground = (await page.getByTestId('map-ground').boundingBox())!;
    expect([ground.x + ground.width - (corner.x + corner.width), ground.y + ground.height - (corner.y + corner.height)]).toEqual([0, 0]);

    await page.getByTitle('Center Camera').click();
    await expect(tile(page, '2-9')).toBeInViewport();
    const capital = await box(page, '2-9');
    // M12b (FR-465): the middle of the 370 px map area under the 80 px bar is 265 (was 225)
    expect(Math.abs(capital.y + capital.height / 2 - 265)).toBeLessThan(25);

    expect(errors).toEqual([]);
  });
});

test('FR-080 FR-098 FR-145 the whole map shows the two islands, a capital on each, the four minor capitals between them, no coast tile', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });

  await expect(page.locator('[data-testid="tile"]')).toHaveCount(24 * 16);
  // FR-098: nation 2's capital on island 2, at the same place as the player's on island 1. Since M5 the app
  // plays the continent (FR-144, FR-160): the four minor nations' capitals are the other four (FR-145).
  await expect(page.locator('[data-terrain="capital"]')).toHaveCount(2 + 4);
  for (const id of ['2-9', '14-9', '11-4', '12-9', '11-1', '12-13']) await expect(tile(page, id)).toHaveAttribute('data-terrain', 'capital');
  await expect(page.locator('[data-terrain="coast"]')).toHaveCount(0);
  await expect(page.locator('[data-terrain="river"]')).toHaveCount(0);
  for (const id of ['0-0', '23-0', '0-15', '23-15', '14-9']) await expect(tile(page, id)).toBeInViewport();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m3-5-islands.png` });

  expect(errors).toEqual([]);
});
