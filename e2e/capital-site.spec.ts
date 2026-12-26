import { expect, test } from './seededGame';
import { capitalTileOf } from '../src/app/engine/world/capitalSite';
import { FIRST_VISIT, firstVisitNewGame, PLAN_VIEWPORT, savedGame, tileAt, US } from './defaultWorld';

// FR-1570 to FR-1578 (roadmap R4): on Normal and Hard our capital's site is ours to choose before turn 1, as in the original.
test.use({ viewport: PLAN_VIEWPORT, deviceScaleFactor: 1, storageState: FIRST_VISIT });

test('FR-1573 FR-1576 FR-1577 the Minister asks, a framed tile shows its food, the capital and the civilians start there, and a reload keeps it', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await firstVisitNewGame(page);
  const request = page.getByRole('dialog', { name: 'Choose the city site' });
  await expect(request).toHaveCount(0); // How to play first
  await page.getByRole('dialog', { name: 'How to play' }).getByRole('button', { name: 'Close' }).click();
  await expect(request).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('site-request.png') });
  await request.getByRole('button', { name: 'OK' }).click();

  // No turn and no screen before the capital stands
  await expect(page.getByRole('button', { name: /Advance Turn/ })).toHaveCount(0);
  await page.keyboard.press('n');
  await page.keyboard.press('3');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const old = capitalTileOf(await savedGame(page), US)!.id;
  const site = (await page.getByTestId('capital-site').evaluateAll((all) => all.filter((el) => {
    const box = el.getBoundingClientRect();
    return box.left > 100 && box.right < innerWidth - 400 && box.top > 100 && box.bottom < innerHeight - 100;
  }).map((el) => el.getAttribute('data-site')!))).find((id) => id !== old)!;
  await tileAt(page, site).click();
  const question = page.getByRole('dialog', { name: 'Build the capital here?' });
  await expect(question.getByTestId('site-feeds')).toContainText('This site feeds');
  await page.screenshot({ path: testInfo.outputPath('site-question.png') });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toHaveCount(0);
  await tileAt(page, site).click();
  await question.getByRole('button', { name: 'Build the capital' }).click();

  await expect(page.getByRole('button', { name: /Advance Turn/ })).toBeVisible();
  await expect(tileAt(page, site)).toHaveAttribute('data-terrain', 'capital');
  await expect(tileAt(page, old)).not.toHaveAttribute('data-terrain', 'capital');
  await expect(tileAt(page, site).getByTestId('worker-stack')).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('site-built.png') });

  await page.reload();
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
  await expect(tileAt(page, site)).toHaveAttribute('data-terrain', 'capital');
  await expect(page.getByTestId('site-pane')).toHaveCount(0);
  expect(errors).toEqual([]);
});
