import { expect, startFreshSeededGame, test } from './seededGame';

// FR-652 (play-test 2026-11-28, P1): on the continent the capital 2-9 lies two columns from the map's west edge. Its
// seven civilians' tray, centred under it, ran 11 px past the visible map at 1366x768 and cut "Prospector".
for (const viewport of [{ width: 1366, height: 768 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`FR-652 the capital's civilians tray stays inside the map at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startFreshSeededGame(page);
    const stack = page.locator('[data-tile-id="2-9"] [data-testid="worker-stack"]');
    await stack.scrollIntoViewIfNeeded();
    await stack.click();
    const tray = page.getByTestId('worker-tray');
    await expect(tray.getByText('Prospector')).toBeVisible();
    const map = (await page.getByTestId('map-scroll').boundingBox())!;
    const box = (await tray.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(map.x);
    expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width);
  });
}
