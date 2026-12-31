import { expect, startSeededGame, test } from './seededGame';

// FR-1104 to FR-1106 (roadmap I4, owner 2026-12-10): the Diplomacy screen's Military tab at 1440x900: the province map with
// our columns and the others' we know, "?" where none of ours is near, a band listing our forces; Valdoria's tab lists its
// provinces. Saved as i4-military.png (and i4-military-valdoria.png) in the test's output folder or SCREENSHOT_DIR.
test.use({ viewport: { width: 1440, height: 900 } });

test('FR-1104 FR-1105 the Military tab: provinces, columns, our forces, another country as our scouts see it', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startSeededGame(page);
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Diplomacy/ });
  await dialog.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Military', exact: true }).click();
  const map = dialog.getByRole('group', { name: 'Military map' });
  await expect(map).toBeVisible();
  await expect(map.locator('[data-province]')).toHaveCount(12);
  await expect(map.locator('[data-column="ours"]')).toHaveCount(4);
  await expect(map.locator('[data-province="province-nation-2-nw"]')).toHaveAttribute('data-fog', 'true');
  await expect(dialog.getByTestId('military-totals')).toHaveText('Our regiments: 19. Our squadrons: 0 (0 ships).');
  const path = (name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));
  await page.screenshot({ path: path('i4-military.png') });

  await dialog.getByRole('button', { name: 'Testland South-West' }).click();
  await expect(dialog.getByTestId('province-selected')).toHaveCount(1);
  await dialog.getByRole('tablist', { name: 'Countries' }).getByRole('tab', { name: 'Valdoria', exact: true }).click();
  await expect(dialog.getByTestId('band-title')).toHaveText('Military: Valdoria, as our scouts see it');
  await expect(dialog.getByTestId('military-nation-2').getByRole('list', { name: 'Provinces' }).getByRole('listitem')).toHaveCount(4);
  await page.screenshot({ path: path('i4-military-valdoria.png') });
  const [d, m] = await Promise.all([dialog.boundingBox(), map.boundingBox()]);
  expect(d!.y >= 0 && d!.y + d!.height <= 900).toBe(true);
  expect(m!.height).toBeGreaterThanOrEqual(330);
  expect(errors).toEqual([]);
});
