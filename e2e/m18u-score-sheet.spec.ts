import { test, expect, startSeededGame } from './seededGame';

// FR-724 in the running app: a one-turn game ends at the turn limit and the game-over screen opens with the player's
// original-style score sheet above the final standings, fitting a 1280x720 window and a 390x844 phone.
for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`FR-724 the score sheet at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startSeededGame(page, (game) => { game.turnLimit = 1; });
    await page.getByRole('button', { name: /Advance Turn/ }).click();
    const over = page.getByRole('dialog', { name: 'Game over' });
    await expect(over).toBeVisible();
    const sheet = over.getByTestId('score-sheet');
    await expect(sheet.getByText('Points for:')).toBeVisible();
    for (const label of ['Labor', 'Transport', 'Industry', 'Provinces Controlled or Colonized', 'Year', 'Military', 'Navy', 'Diplomatic Relations', 'Merchant Marine']) {
      await expect(sheet.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(sheet.getByTestId('sheet-difficulty')).toHaveText('Difficulty (Normal)×1');
    await expect(over.getByRole('table', { name: 'Final scores' })).toBeAttached();
    // No sideways scroll of the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SHOT_DIR) await over.screenshot({ path: `${process.env.SHOT_DIR}/score-sheet-${viewport.width}.png` });
  });
}
