import { newHomeSquadron, WARSHIPS } from '../src/app/definisions/ships';
import { expect, startSeededGame, test } from './seededGame';

// FR-1117, FR-1205 to FR-1208 (roadmap J16, owner 2026-12-11): the tactical map at 1440x900. Our two Frigates wait at the
// home berth; the "Tactical map" button opens the whole world, a click on our squadron and then on Valdoria South-East
// sends it there (the main map's setFleetMission "move"), and our regiments in Testland South-West march to a province of
// ours from it. Both moves are drawn as lines, the main map's line says the last order, and End Turn sails the squadron.
// Saved as j16-tactical-map.png in the test's output folder or SCREENSHOT_DIR.
test.use({ viewport: { width: 1440, height: 900 } });

test('FR-1117 FR-1205 FR-1207 a squadron sails to another coast and regiments march from the tactical map', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startSeededGame(page, (game) => {
    const frigate = (n: number) => ({ ...WARSHIPS.frigate, id: `nation-1-0-frigate-${n}`, experience: 0 });
    game.fleets = [newHomeSquadron(game.nations[0], [frigate(1), frigate(2)])];
  });
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 40');

  await page.getByRole('button', { name: 'Tactical map' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tactical map' });
  const map = dialog.getByRole('group', { name: 'Military map' });
  const status = dialog.getByTestId('tactical-status');
  await expect(map.locator('[data-province]')).toHaveCount(12);

  // The squadron: select, then a coastal province of Valdoria
  await map.getByRole('button', { name: /^Testland squadron, 2 Frigates/ }).click();
  await expect(status).toHaveText(/^Testland squadron selected\. Click a coastal province/);
  const target = map.locator('[data-province="province-nation-2-se"]');
  await expect(target).toHaveAttribute('data-target', 'sea');
  await target.click();
  await expect(status).toHaveText('Testland squadron sails to Valdoria South-East and holds there at End Turn.');

  // The regiments: select the free group in Testland South-West, then a province of ours beside it
  await map.locator('[data-province="province-nation-1-sw"]').click();
  await expect(status).toHaveText(/^Testland South-West: 3 regiments selected\./);
  await map.locator('[data-province="province-nation-1-nw"]').click();
  await expect(status).toHaveText('3 regiments march to Testland North-West at End Turn.');
  await expect(map.getByTestId('tactical-order')).toHaveCount(2);
  await expect(map.locator('[data-testid="tactical-order"][data-kind="voyage"]')).toHaveAttribute('aria-label', 'Testland squadron sails to Valdoria South-East and holds there');

  const path = (name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));
  await page.screenshot({ path: path('j16-tactical-map.png') });
  const [d, m] = await Promise.all([dialog.boundingBox(), map.boundingBox()]);
  expect(d!.y >= 0 && d!.y + d!.height <= 900).toBe(true);
  expect(m!.height).toBeGreaterThanOrEqual(500);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('map-status')).toHaveText('3 regiments march to Testland North-West at End Turn.');
  // The same orders the main map sends: the march arrow is on the main map too
  await expect(page.getByTestId('march-arrow')).toHaveCount(1);

  await page.getByRole('button', { name: 'Advance Turn' }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 40');
  await expect(page.getByTestId('squadrons').getByRole('button', { name: /^Testland squadron, 2 Frigates: .*Valdoria South-East/ })).toHaveCount(1);
  expect(errors).toEqual([]);
});
