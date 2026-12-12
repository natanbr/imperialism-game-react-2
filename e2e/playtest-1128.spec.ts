import { expect, startFreshSeededGame, test, openHelp } from './seededGame';

// FR-653 (play-test 2026-11-28, P1): on the continent the capital 2-9 lies two columns from the map's west edge. Its
// seven civilians' tray, centred under it, ran 11 px past the visible map at 1366x768 and cut "Prospector".
for (const viewport of [{ width: 1366, height: 768 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`FR-653 the capital's civilians tray stays inside the map at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await startFreshSeededGame(page);
    const stack = page.locator('[data-tile-id="2-9"] [data-testid="worker-stack"]');
    await stack.scrollIntoViewIfNeeded();
    await stack.click();
    const tray = page.getByTestId('worker-tray');
    await expect(tray.getByText('Prospector')).toBeVisible();
    const map = (await page.getByTestId('map-scroll').boundingBox())!;
    const box = (await tray.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(map.x);
    expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width);
  });
}

// FR-657 (M18o): declare war on Arvelia, End Turn: the News starts with the Imperial Times line, which opens the paper.
test('FR-656 FR-657 a declared war is a headline: the News line opens the Imperial Times', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startFreshSeededGame(page);
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: /Diplomacy/ });
  // G12 (FR-1067): the overtures stand on their own file card
  await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map; FR-1109 the question in our band
  await diplomacy.getByTestId('action-Declare war').click();
  await diplomacy.getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  const ours = diplomacy.getByTestId('our-orders-band');
  await ours.getByRole('group', { name: 'Confirm war on Arvelia' }).getByRole('button', { name: 'Declare war' }).click();
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  const line = page.getByTestId('news-list').getByRole('button', { name: /^The Imperial Times: \d+ headlines?$/ });
  await line.click();
  const paper = page.getByRole('dialog', { name: 'The Imperial Times' });
  await expect(paper.getByTestId('imperial-times-date')).toHaveText('Spring 1815');
  await expect(paper.getByRole('listitem').first()).toHaveText('Testland Declares War on Arvelia!');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/imperial-times-1280x720.png` });
  await page.keyboard.press('Escape');
  await expect(paper).toHaveCount(0);
});
