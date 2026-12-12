// FR-1061 to FR-1063 (roadmap G3) in the running app at 1440x900: the City's Shipyard popup is the unit grid in the
// original Shipyard's style (an info panel with the ship's stats and its cost in 48 px pictures with "N (M)" and
// "Building: N", 80 px ship tiles with − count +), with no Fleet operations; our squadron is commanded on the map: a
// click on its mark opens its Fleet operations at the map's top left, whose Sail sends the order; Escape drops it.
// Screenshots go to the test's output folder, or SCREENSHOT_DIR when set: g3-shipyard.png, g3-shipyard-popup.png,
// g3-shipyard-warship.png, g3-squadron.png and g3-squadron-panel.png.
import type { TestInfo } from '@playwright/test';
import { newHomeSquadron, WARSHIPS } from '../src/app/definisions/ships';
import type { GameState } from '../src/app/types/GameState';
import type { Ship } from '../src/app/types/Navy';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

const frigate = (owner: string, n: number): Ship => {
  const { type, firepower, range, armour, hull, battleMove, speed } = WARSHIPS.frigate;
  return { id: `${owner}-0-frigate-${n}`, type, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

/** Materials for a few ships, and two Frigates of ours at the home berth. */
function prepare(game: GameState) {
  const us = game.nations[0];
  Object.assign(us.warehouse as Record<string, number>, { lumber: 20, fabric: 6, armaments: 5 });
  game.fleets = [newHomeSquadron(us, [frigate(us.id, 1), frigate(us.id, 2)])];
}

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
}

const loaded = (page: Page, root: ReturnType<Page['locator']>) =>
  expect.poll(() => root.locator('img').evaluateAll((imgs) => imgs.filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0).length)).toBe(0);

test.describe('FR-1061 to FR-1063 the Shipyard and the fleet on the map at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

  test('FR-1061 FR-1063 the Shipyard popup: ship tiles, the info panel with stats and "N (M)", "+" builds one; no Fleet operations', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, prepare);
    await openCity(page);
    await page.getByTestId('city-shipyard').click();
    const dialog = page.getByRole('dialog', { name: 'Shipyard' });
    await expect(dialog).toBeVisible();
    const tiles = dialog.getByRole('group', { name: 'Ships' });
    const info = dialog.getByTestId('unit-info');
    await expect(tiles.getByRole('listitem')).toHaveCount(4);
    await expect(info.getByRole('heading', { level: 3 })).toHaveText('Trader');
    await expect(info.getByTestId('unit-ordered')).toHaveText('Building: 0');
    await loaded(page, dialog);
    expect(await tiles.locator('img').evaluateAll((imgs) => [...new Set(imgs.map((img) => Math.round(img.getBoundingClientRect().width)))])).toEqual([80]);
    expect(await info.getByRole('list', { name: 'Cost' }).locator('img').evaluateAll((imgs) => [...new Set(imgs.map((img) => Math.round(img.getBoundingClientRect().width)))])).toEqual([48]);
    const [d, i, t] = [(await dialog.boundingBox())!, (await info.boundingBox())!, (await tiles.boundingBox())!];
    expect(i.x + i.width, 'info left of the tiles').toBeLessThanOrEqual(t.x + 1);
    expect(d.y + d.height).toBeLessThanOrEqual(900);
    await expect(dialog.getByRole('region', { name: 'Fleet operations' })).toHaveCount(0);
    await expect(dialog.getByLabel('Destination coast')).toHaveCount(0);
    await expect(dialog).not.toContainText('Cash');
    await page.screenshot({ path: shotPath(testInfo, 'g3-shipyard.png') });
    await dialog.screenshot({ path: shotPath(testInfo, 'g3-shipyard-popup.png') });

    // A warship: its stats from WARSHIPS; "+" builds one and the counts follow
    await tiles.getByRole('button', { name: 'Frigate', exact: true }).click();
    await expect(info.getByTestId('unit-subtitle')).toHaveText('Warship, fast');
    await expect(info.getByTestId('unit-stats')).toContainText('Hull35');
    await expect(info.getByTestId('input-armaments').getByTestId('input-amount')).toHaveText('2 (5)');
    expect(await info.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), 'info fits').toBe(true);
    await tiles.getByRole('button', { name: 'Build one more Frigate' }).click();
    await expect(info.getByTestId('unit-ordered')).toHaveText('Building: 1');
    await expect(info.getByTestId('input-armaments').getByTestId('input-amount')).toHaveText('2 (3)');
    await expect(tiles.getByTestId('count-frigate')).toHaveText('1');
    await dialog.screenshot({ path: shotPath(testInfo, 'g3-shipyard-warship.png') });
    await tiles.getByRole('button', { name: 'Build one less Frigate' }).click();
    await expect(info.getByTestId('unit-ordered')).toHaveText('Building: 0');
    await expect(tiles.getByRole('button', { name: 'Build one less Frigate' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  // FR-1307 (replaces "opens its Fleet operations on the map"): the click shows the squadron's orders in the right pane;
  // Details opens Fleet operations on a card, where Sail orders it
  test('FR-1062 FR-1307 a click on our squadron shows its orders in the right pane; Details opens Fleet operations; Sail orders it; Escape drops it', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, prepare);
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
    const ours = page.getByRole('button', { name: /Testland squadron, 2 Frigates: in port at .*Select it to sail/ });
    const orders = page.locator('.hud-container').getByTestId('fleet-orders');
    await expect(orders).toHaveCount(0);
    await ours.click();
    await expect(orders).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(orders.getByRole('heading', { level: 3 })).toHaveText('Testland squadron');
    await page.getByTestId('fleet-details').click();
    const card = page.getByRole('dialog', { name: 'Testland squadron' });
    const panel = card.getByRole('region', { name: 'Fleet operations' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('region', { name: 'Task Force Report' })).toContainText('Force currently located at the home berth');
    const select = panel.getByLabel('Destination coast');
    const coast = (await select.locator('option').nth(1).textContent())!;
    await select.selectOption({ label: coast });
    await expect(panel.getByTestId('voyage-estimate')).toContainText(`The voyage to ${coast} takes`);
    await page.screenshot({ path: shotPath(testInfo, 'g3-squadron.png') });
    await card.screenshot({ path: shotPath(testInfo, 'g3-squadron-panel.png') });
    await panel.getByRole('button', { name: 'Sail', exact: true }).click();
    await expect(panel).toContainText(`Sail to ${coast} at End Turn.`);
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(orders).toContainText(`Sail to ${coast} at End Turn.`);
    await expect(ours).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#map-scroll, [data-testid="map-scroll"]').first().focus();
    await page.keyboard.press('Escape');
    await expect(orders).toHaveCount(0);
    await expect(ours).toHaveAttribute('aria-pressed', 'false');
    expect(errors).toEqual([]);
  });
});
