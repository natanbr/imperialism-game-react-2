// FR-1096 (roadmap H1, owner's list 2026-12-10 "a mini map in the game hud for quick navigation") in the running app at
// 1440x900: the mini map at the HUD's top (FR-1309; it was at the foot), its frame on the visible area, a click and a drag moving the map there.
// FR-1098: the Cartouche look (owner's pick 2026-12-10).
// Screenshot: h1-mini-map-1440.png (the test's output folder, or SCREENSHOT_DIR when set).
import { expect, startSeededGame, test } from './seededGame';

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

test('FR-1096 a click and a drag on the mini map move the main map; the frame follows', async ({ page }, testInfo) => {
  await startSeededGame(page);
  const mini = page.getByTestId('mini-map');
  await expect(mini).toBeVisible();
  const hud = (await page.locator('.hud-container').boundingBox())!;
  const box = (await mini.getByRole('img', { name: /^Mini map/ }).boundingBox())!;
  // FR-1098: the land's picture lies exactly under the frame's, under the "World" ribbon
  expect(await mini.locator('.hud-minimap-land').boundingBox()).toEqual(box);
  await expect(mini.locator('.hud-minimap-name')).toHaveText('World');
  await expect(mini.getByTestId('mini-map-our-capital')).toHaveCount(1);
  // FR-1309 (owner 2026-12-11: "show minimap on top"): at the HUD's top, inside it
  expect(box.y).toBeLessThan(hud.y + 110); // FR-1400: under the four view buttons
  expect(box.x).toBeGreaterThanOrEqual(hud.x);
  const scroll = page.getByTestId('map-scroll');
  const position = () => scroll.evaluate((el) => ({ x: el.scrollLeft, y: el.scrollTop }));
  const frame = () => page.getByTestId('mini-map-frame').evaluate((el) => ({ x: Number(el.getAttribute('x')), y: Number(el.getAttribute('y')) }));

  // Top left corner: the map scrolls to its origin
  await page.mouse.click(box.x + 2, box.y + 2);
  await expect.poll(position).toEqual({ x: 0, y: 0 });
  await expect.poll(frame).toEqual({ x: 0, y: 0 });
  // A drag to the bottom right corner: the map follows to its far edges, and the frame with it
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await page.mouse.move(box.x + box.width - 2, box.y + box.height - 2, { steps: 4 });
  await page.mouse.up();
  const far = await scroll.evaluate((el) => ({ x: el.scrollWidth - el.clientWidth, y: el.scrollHeight - el.clientHeight }));
  await expect.poll(position).toEqual(far);
  const end = await frame();
  expect(end.x + end.y).toBeGreaterThan(0);
  await mini.screenshot({ path: process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/h1-mini-map-1440.png` : testInfo.outputPath('h1-mini-map-1440.png') });
});

test('FR-1403 the mini map shows in a 720 px high window too, a lower one than at 900 px, the orders still under it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startSeededGame(page);
  const mini = page.getByTestId('mini-map');
  await expect(mini).toBeVisible();
  expect((await mini.boundingBox())!.height).toBeLessThan(150);
  expect((await page.locator('.hud-content').boundingBox())!.height).toBeGreaterThan(300);
});
