import { test, expect } from './seededGame';

// FR-751, FR-752 in the running app: the Diplomacy screen opens with the world map above its panes (Political status),
// a click on Lorran's land selects Lorran in the list and outlines it, and at 1280x720 the dialog still fits the window.
// Set SCREENSHOT_DIR to also save diplomacy-map.png there.

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-751 FR-752 the Diplomacy world map selects a country with a click', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Diplomacy/ });
  const map = dialog.getByRole('group', { name: 'Political status map' });
  await expect(map).toBeVisible();
  await expect(dialog.getByRole('tab', { selected: true })).toContainText('Valdoria');

  // The name over the land is what a player clicks; it selects as the land does
  await map.getByText('Lorran', { exact: true }).click();
  await expect(dialog.getByRole('tab', { selected: true })).toContainText('Lorran');
  await expect(dialog.getByRole('tabpanel', { name: 'Lorran', exact: true })).toBeVisible();
  await expect(map.locator('[data-country="minor-3"]')).toHaveAttribute('aria-pressed', 'true');
  // A click on the land itself, away from the name, selects too
  await map.locator('[data-country="nation-2"]').click({ position: { x: 40, y: 40 } });
  await expect(dialog.getByRole('tab', { selected: true })).toContainText('Valdoria');

  const box = await dialog.boundingBox();
  expect(box && box.y >= 0 && box.y + box.height <= 720).toBe(true);
  const mapBox = await map.boundingBox();
  expect(mapBox && mapBox.height >= 180).toBe(true);
  // The list and the details keep room under the map
  expect((await dialog.getByRole('tablist', { name: 'Countries' }).boundingBox())!.height).toBeGreaterThanOrEqual(200);
  expect((await dialog.getByRole('tabpanel', { name: 'Valdoria', exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(200);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/diplomacy-map.png` });
  expect(errors).toEqual([]);
});
