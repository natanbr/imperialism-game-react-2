import { test, expect, showCountry } from './seededGame';

// FR-751, FR-752 in the running app: the Diplomacy screen opens with the world map on the Information tab, a click on Lorran's
// land shows its page beside the map (FR-1761), and at 1280x720 the dialog fits the window.
// Set SCREENSHOT_DIR to also save diplomacy-map.png there.

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-751 FR-752 the Diplomacy world map selects a country with a click', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Diplomacy/ });
  const map = dialog.getByRole('group', { name: 'Information map' });
  await expect(map).toBeVisible();
  const title = dialog.getByTestId('band-title');
  await expect(title).toHaveText('Testland'); // FR-1101: the screen opens on our own side

  // The name over the land is what a player clicks; it selects as the land does
  await showCountry(page, 'Lorran');
  await expect(dialog.getByTestId('page-minor-3')).toBeVisible();
  // A click on the land itself, away from the name, selects too
  await map.locator('[data-country="nation-2"]').click({ position: { x: 40, y: 40 } });
  await expect(title).toHaveText('Valdoria');

  const box = await dialog.boundingBox();
  expect(box && box.y >= 0 && box.y + box.height <= 720).toBe(true);
  const mapBox = await map.boundingBox();
  expect(mapBox && mapBox.height >= 180).toBe(true);
  // FR-1760: the page stands beside the map, as tall as it, and the map has the larger part
  const beside = (await dialog.getByTestId('page-nation-2').boundingBox())!;
  expect(beside.x).toBeGreaterThanOrEqual(mapBox!.x + mapBox!.width - 1);
  expect(beside.width).toBeLessThan(mapBox!.width);
  expect(beside.y + beside.height).toBeLessThanOrEqual(720);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/diplomacy-map.png` });
  expect(errors).toEqual([]);
});
