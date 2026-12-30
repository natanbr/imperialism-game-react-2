import { test, expect } from './seededGame';

// FR-751, FR-752 in the running app: the Diplomacy screen opens with the world map (G12, FR-1067: on the Information file
// card, FR-1068 in flag colours), a click on Lorran's land selects Lorran in the list and shows its side, and at 1280x720 the
// dialog still fits the window (FR-1074). Re-recorded by FR-1107 (Q-24 answer C): with no action picked a map click shows
// that country's side, as its flag does (it outlined the country our orders went to before).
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
  const countries = dialog.getByRole('tablist', { name: 'Countries' });
  // FR-1101: the screen opens on our own side
  await expect(countries.getByRole('tab', { selected: true })).toContainText('Testland');

  // The name over the land is what a player clicks; it selects as the land does (FR-1107: that country's side)
  await map.getByText('Lorran', { exact: true }).click();
  await expect(countries.getByRole('tab', { selected: true })).toContainText('Lorran');
  await expect(dialog.getByTestId('subject-minor-3')).toBeVisible();
  // A click on the land itself, away from the name, selects too
  await map.locator('[data-country="nation-2"]').click({ position: { x: 40, y: 40 } });
  await expect(countries.getByRole('tab', { selected: true })).toContainText('Valdoria');

  const box = await dialog.boundingBox();
  expect(box && box.y >= 0 && box.y + box.height <= 720).toBe(true);
  const mapBox = await map.boundingBox();
  expect(mapBox && mapBox.height >= 180).toBe(true);
  // FR-1074: the list beside the map, the band under it, both with room
  const list = (await countries.boundingBox())!;
  expect(list.height).toBeGreaterThanOrEqual(200);
  expect(list.x).toBeGreaterThanOrEqual(mapBox!.x + mapBox!.width - 1);
  const band = (await dialog.getByTestId('subject-nation-2').boundingBox())!;
  expect(band.height).toBeGreaterThanOrEqual(160); // FR-1682: pictures need less height than the words did
  expect(band.y).toBeGreaterThanOrEqual(mapBox!.y + mapBox!.height - 1);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/diplomacy-map.png` });
  expect(errors).toEqual([]);
});
