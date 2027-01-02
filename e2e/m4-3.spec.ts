import { test, expect, Page, startSeededGame, openHelp } from './seededGame';

// M4.3 in the running app. FR-1720 to FR-1723: on the default 1280x720 screen the Transportation of Commodities screen
// is the original's book, both pages without scrolling; on a narrow screen one page stands under the other. FR-139: the engineer builds rail from the capital 2-9 to 3-9, walks back, and
// builds from the capital to 3-8; the three tiles are neighbours, yet the map draws two lines, not a
// triangle. Set SCREENSHOT_DIR to also save m4-3-transport.png (or TRANSPORT_SHOT) and m4-3-rail.png there.

const tile = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`);
const worker = (page: Page, type: string) => page.locator(`button[data-nation-id="nation-1"][data-worker-type="${type}"]`);
// FR-110: the civilians on the capital are one stack button that opens a tray; one alone is its own button.
// A click on the selected civilian's own button deselects it (FR-115), so it is clicked only when not pressed;
// picking from the tray closes the tray (FR-111).
async function pickWorker(page: Page, type: string) {
  if ((await worker(page, type).count()) === 0) await tile(page, '2-9').getByTestId('worker-stack').click();
  if ((await worker(page, type).getAttribute('aria-pressed')) !== 'true') await worker(page, type).click();
}

/** The player's rail lines as tile-id pairs, read back from the overlay (42 px tiles, odd rows shifted 21 px; FR-088). */
const drawnRail = (page: Page) =>
  page.locator('[data-testid="rail-segment"][data-nation-id="nation-1"]').evaluateAll((lines) =>
    lines
      .map((l) => {
        const end = (x: number, y: number) => {
          const row = (y - 21) / 42;
          return `${(x - 21 - (row % 2 === 1 ? 21 : 0)) / 42}-${row}`;
        };
        const n = (a: string) => Number(l.getAttribute(a));
        return [end(n('x1'), n('y1')), end(n('x2'), n('y2'))].sort().join(' ');
      })
      .sort()
  );

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function start(page: Page) {
  await startSeededGame(page);
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });
}

async function endTurn(page: Page, nextTurn: number) {
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', `${nextTurn}`);
}

test('FR-1720 FR-1721 FR-1723 the transport screen is a book of two pages without scrolling at 1280x720; bars, arrows and the total work', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });

  await page.getByRole('button', { name: /Transportation of Commodities/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Transportation of Commodities' });
  await expect(dialog).toBeVisible();
  const pages = dialog.getByRole('list');
  await expect(pages).toHaveCount(2);
  await expect(pages.nth(0).getByRole('listitem')).toHaveCount(10);
  await expect(pages.nth(1).getByRole('listitem')).toHaveCount(7);

  // The whole book is in view: nothing scrolls, and every row and the total lie inside the screen
  for (const row of await dialog.locator('[data-testid^="transport-row-"]').all()) await expect(row).toBeInViewport({ ratio: 1 });
  const total = dialog.getByRole('region', { name: 'Freight cars' });
  await expect(total).toBeInViewport({ ratio: 1 });
  expect(await dialog.locator('*').evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === 'auto').length)).toBe(0);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${process.env.TRANSPORT_SHOT ?? 'm4-3-transport.png'}` });

  const grain = dialog.getByTestId('transport-row-grain');
  const amount = grain.getByTestId('transport-amount');
  const figures = dialog.getByTestId('transport-figures');
  await expect(amount).toHaveText('4 / 4');
  await expect(figures).toHaveText('11 / 15');
  await grain.getByRole('button', { name: 'Carry one less Grain' }).click();
  await expect(amount).toHaveText('3 / 4');
  await expect(figures).toHaveText('10 / 15');

  // Dragging the bar's handle to its start carries none
  const box = (await grain.getByRole('slider').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(amount).toHaveText('0 / 4');
  await expect(figures).toHaveText('7 / 15');
  await total.getByRole('button', { name: 'Fill the cars' }).click();
  await expect(amount).toHaveText('4 / 4');

  // On a narrow screen the pages stand one under the other
  await page.setViewportSize({ width: 480, height: 800 });
  const lefts = await pages.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(lefts).size).toBe(1);
  expect(errors).toEqual([]);
});

test.describe('rendered at twice the pixel density', () => {
  test.use({ deviceScaleFactor: 2 });

  test('FR-139 rail from the capital to 3-9 and from the capital to 3-8 (three neighbours) draws two lines, not three', async ({ page }) => {
    test.setTimeout(90000);
    const errors = collectErrors(page);
    await start(page);

    // Turn 1: the engineer builds rail from the capital onto 3-9
    await pickWorker(page, 'engineer');
    await tile(page, '3-9').click();
    await expect(tile(page, '3-9').getByTitle('Construction in progress')).toBeVisible();
    await endTurn(page, 2);
    // M12 FR-375: the line names the province (the news panel passes `tilePlaces`)
    await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
    await expect(page.getByTestId('news-panel')).toContainText('Rail finished at 3-9 in Testland South-West.');

    // Turn 2: he walks back to the capital (the section 2-9/3-9 exists, so the click is a plain move)
    await pickWorker(page, 'engineer');
    await tile(page, '2-9').click({ position: { x: 6, y: 6 } });
    await expect(tile(page, '2-9').getByTestId('worker-stack')).toHaveAttribute('data-count', '7');
    // FR-569: a refusal is a toast now, not a news line
    await expect(page.getByTestId('toast')).toHaveCount(0);
    await endTurn(page, 3);

    // Turn 3: from the capital onto 3-8, the neighbour of both 2-9 and 3-9
    await pickWorker(page, 'engineer');
    await tile(page, '3-8').click();
    await expect(tile(page, '3-8').getByTitle('Construction in progress')).toBeVisible();
    await endTurn(page, 4);
    await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
    await expect(page.getByTestId('news-panel')).toContainText('Rail finished at 3-8 in Testland South-West.');

    // Two lines from the capital; the third side 3-8/3-9 is not drawn
    await expect(page.locator('[data-testid="rail-segment"][data-nation-id="nation-1"]')).toHaveCount(2);
    expect(await drawnRail(page)).toEqual(['2-9 3-8', '2-9 3-9']);

    // The engineer walks off to 5-9, out of the picture, so it shows where the lines end
    await pickWorker(page, 'engineer');
    await tile(page, '5-9').click();
    await expect(tile(page, '5-9').locator('button[data-worker-type="engineer"]')).toHaveCount(1);
    if (process.env.SCREENSHOT_DIR) {
      const from = (await tile(page, '1-7').boundingBox())!;
      const to = (await tile(page, '4-10').boundingBox())!;
      await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m4-3-rail.png`, clip: { x: from.x, y: from.y, width: to.x + to.width - from.x, height: to.y + to.height - from.y } });
    }
    expect(errors).toEqual([]);
  });
});
