// Play-test fixes of 2026-12-03: FR-809 place names on a new Random map, FR-810 the City button's picture.
import { expect, startFreshSeededGame, startSeededGame, test, chooseMenu, takeSuggestedSite } from './seededGame';

test.use({ viewport: { width: 1366, height: 768 } });

test('FR-810 FR-1640 the City button shows its emblem in a 34 x 34 px box (FR-1400: was 28; the mill, was the capitol)', async ({ page }) => {
  await startSeededGame(page);
  const picture = page.locator('[data-tutorial="city"] svg.hud-icon');
  await expect(picture).toBeVisible();
  const box = await picture.boundingBox();
  expect(box!.width).toBeCloseTo(34, 0);
  expect(box!.height).toBeCloseTo(34, 0);
});

test('FR-809 a new 4-power Random game names every town on the map, no "Province n"', async ({ page }) => {
  await startFreshSeededGame(page);
  await chooseMenu(page, 'New game');
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  await panel.getByLabel('Map', { exact: true }).selectOption({ label: 'Random' });
  await panel.getByLabel('Great Powers', { exact: true }).selectOption({ label: '4 (you and 3 rivals)' });
  await panel.getByLabel('Seed', { exact: true }).fill('Night');
  await panel.getByRole('button', { name: 'Start new game', exact: true }).click();
  await takeSuggestedSite(page);
  const names = page.getByTestId('town-name');
  await expect(names.first()).toBeVisible();
  const texts = await names.allInnerTexts();
  expect(texts.length).toBeGreaterThanOrEqual(16);
  expect(texts.filter(t => /Province/.test(t))).toEqual([]);
  expect(texts).toEqual(expect.arrayContaining(['Testland', 'Ashford', 'Holloway', 'Brackenfield']));
});
