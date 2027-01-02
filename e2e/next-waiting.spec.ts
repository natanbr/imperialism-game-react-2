// FR-1414 (test plan E11, S2): New game opens with a civilian selected; an order to it selects the next one waiting;
// Escape drops the selection; Advance Turn selects one again. FR-1416: no two country
// names touch on the Diplomacy map of the original's world, measured as drawn.
import { chooseMenu, expect, startFreshSeededGame, test, takeSuggestedSite } from './seededGame';

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

test('FR-1414 FR-1416 New game, orders one after another without looking for the next civilian, Escape, Advance Turn; Diplomacy names apart', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startFreshSeededGame(page);
  await chooseMenu(page, 'New game');
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await takeSuggestedSite(page);
  const map = page.getByTestId('map-scroll');
  await expect(map).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const orders = page.getByTestId('civilian-orders');
  await expect(orders).toBeVisible();
  const first = await orders.getByRole('heading', { level: 3 }).innerText();
  await page.screenshot({ path: testInfo.outputPath('next-waiting-start.png') });

  // Send it to the first site of its list, now in the middle of the map
  await orders.getByTestId('work-sites').getByRole('button').first().click();
  const site = (await orders.getByTestId('work-site-status').innerText()).split(': ')[1];
  await page.locator(`[data-tile-id="${site}"]`).click();
  await expect(orders.getByRole('heading', { level: 3 })).not.toHaveText(first);
  await expect(page.getByTestId('map-status')).toContainText('selected at');

  // Escape drops it; the next turn selects one again and brings it into view
  await page.keyboard.press('Escape');
  await expect(orders).toHaveCount(0);
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2');
  await expect(orders).toBeVisible();
  await expect(page.locator('[data-tile-id][data-selected="true"]')).toBeInViewport();

  // FR-1417: from Transport to Diplomacy by its key
  await page.keyboard.press('1');
  await expect(page.getByTestId('screen-switch')).toBeVisible();
  await page.keyboard.press('4');
  const boxes = await page.getByRole('group', { name: 'Information map' }).locator('[data-annotation-for] > text').evaluateAll((all) =>
    all.map((t) => { const r = t.getBoundingClientRect(); return { name: t.textContent, l: r.left, r: r.right, t: r.top + r.height * 0.15, b: r.bottom - r.height * 0.15 }; }));
  expect(boxes).toHaveLength(23);
  const touching = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b).map((b) => `${a.name} / ${b.name}`));
  await page.screenshot({ path: testInfo.outputPath('diplomacy-names.png') });
  expect(touching).toEqual([]);
  expect(errors).toEqual([]);
});
