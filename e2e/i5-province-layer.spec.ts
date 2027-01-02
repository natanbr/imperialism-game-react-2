import { newHomeSquadron, WARSHIPS } from '../src/app/definisions/ships';
import { expect, startSeededGame, test } from './seededGame';

// FR-1222 to FR-1227 (roadmap I5, owner 2026-12-10: the province map "in the main map for easier 'army' maneuvers without
// the distracting details"): at 1440x900 the "Tactical map" switch, pressed from the keyboard, shows the province layer
// over the whole map area in place of the terrain; our regiments get a march from it; a province they cannot reach has
// the "not allowed" cursor and its click changes nothing (K1, FR-1140 to FR-1143), with no popup; the layer survives a
// reload of the tab; the switch brings the terrain back with the march arrow. Saved as i5-province-layer.png in the test's
// output folder or SCREENSHOT_DIR.
test.use({ viewport: { width: 1440, height: 900 } });

test('FR-1227 the province layer on the main map: keyboard switch, a march, a refused province, a reload, the terrain back', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startSeededGame(page, (game) => {
    const frigate = (n: number) => ({ ...WARSHIPS.frigate, id: `nation-1-0-frigate-${n}`, experience: 0 });
    game.fleets = [newHomeSquadron(game.nations[0], [frigate(1), frigate(2)])];
  });
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');
  const terrain = page.getByTestId('map-scroll');
  await expect(terrain).toHaveAttribute('data-ready', 'true');

  // FR-1225: the switch from the keyboard
  const toggle = page.getByRole('button', { name: 'Tactical map' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const layer = page.getByRole('region', { name: 'Tactical map' });
  const map = layer.getByRole('group', { name: 'Military map' });
  const status = layer.getByTestId('tactical-status');
  await expect(map.locator('[data-province]')).toHaveCount(12);
  await expect(terrain).toHaveCSS('visibility', 'hidden');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled();

  // FR-1222: the layer covers the map area: under the top bar, left of the HUD
  const box = await layer.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 40, width: 1440 - 250, height: 900 - 40 });
  expect((await map.boundingBox())!.height).toBeGreaterThanOrEqual(600);

  // FR-1223: select the free regiments in Testland South-West from the keyboard, then a province of ours beside them
  const sw = map.locator('[data-province="province-nation-1-sw"]');
  await sw.focus();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText(/^Testland South-West: 3 regiments selected\./);

  // FR-1224: a province of Valdoria (not at war, not next to them) is "not allowed"; its click sends nothing and says nothing
  const far = map.locator('[data-province="province-nation-2-ne"]');
  await expect(far).toHaveAttribute('data-target', 'blocked');
  await expect(far).toHaveCSS('cursor', 'not-allowed');
  await expect(far).toHaveAttribute('aria-disabled', 'true');
  // force: Playwright itself will not click an aria-disabled element; the page must ignore the click
  await far.click({ force: true });
  await expect(status).toHaveText(/^Testland South-West: 3 regiments selected\./);
  await expect(map.getByTestId('tactical-order')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('map-status')).toHaveText('');

  await map.locator('[data-province="province-nation-1-nw"]').click();
  await expect(status).toHaveText('3 regiments march to Testland North-West at End Turn.');
  await expect(map.getByTestId('tactical-order')).toHaveCount(1);

  const path = (name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));
  await page.screenshot({ path: path('i5-province-layer.png') });

  // FR-1226: a reload of the tab keeps the layer (the saved game continues)
  await page.reload();
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Tactical map' })).toHaveAttribute('aria-pressed', 'true');
  await expect(map.getByTestId('tactical-order')).toHaveCount(1);

  // FR-1222: the terrain back, with the same march drawn as an arrow
  await page.getByRole('button', { name: 'Tactical map' }).click();
  await expect(layer).toBeHidden();
  await expect(terrain).toHaveCSS('visibility', 'visible');
  await expect(page.getByTestId('march-arrow')).toHaveCount(1);
  expect(errors).toEqual([]);
});
