// FR-813: a new game played as Valdoria from the New game panel; Testland plays as a computer.
import { expect, startSeededGame, test, openHelp } from './seededGame';

test.use({ viewport: { width: 1366, height: 768 } });

test('FR-811 to FR-813 "You play" Valdoria: the top bar, Stats and orders are Valdoria\'s, Testland moves on its own', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await startSeededGame(page);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  const panel = page.getByRole('group', { name: 'Confirm new game' });
  // FR-1149 (J3): pinned to the continent, the panel's default map before the original's world
  await panel.getByLabel('Map', { exact: true }).selectOption({ label: 'Continent' });
  await panel.getByLabel('You play', { exact: true }).selectOption({ label: 'Valdoria' });
  await panel.getByRole('button', { name: 'Start new game', exact: true }).click();
  await expect(page.getByTestId('topbar')).toContainText('Valdoria');
  for (let turn = 2; turn <= 3; turn++) {
    await page.getByRole('button', { name: 'Advance Turn', exact: true }).click();
    await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${turn} of 40`);
  }
  await page.getByRole('button', { name: 'Stats', exact: true }).click();
  const stats = page.getByRole('dialog', { name: 'Stats' });
  await expect(stats.getByText('Valdoria (you)')).toBeVisible();
  await stats.getByRole('button', { name: 'Close stats' }).click();
  // Testland, now a computer player, reports its work in the news (FR-1309: in the Help tab)
  await openHelp(page);
  await expect(page.getByText(/^Testland: /).first()).toBeVisible();
  expect(errors).toEqual([]);
});
