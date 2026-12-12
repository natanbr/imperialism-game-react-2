import { test, expect, Page, openHelp } from './seededGame';

// FR-025: three turns played through the UI on the order API, with no console errors.
// Start of the two-island game (FR-080, FR-081): capital 2-9 on island 1's west shore with all seven
// workers, cash 10000. Tiles used here: 3-9 farm (grain level 1, next to the capital), 2-8 farm (a
// rail site next to the capital), 5-2 barren hills (hidden coal, in the island's north).
// Set SCREENSHOT_PATH to also save a screenshot of the map with a worker selected.

const tile = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`);
// The player's civilians only: since M4 nation 2's stand on island 2 (FR-098).
const worker = (page: Page, type: string) => page.locator(`button[data-nation-id="nation-1"][data-worker-type="${type}"]`);
// FR-110: the civilians on the capital are one stack button; it opens a tray with a button for each.
// A civilian alone on its tile is its own button.
async function pickWorker(page: Page, type: string) {
  if ((await worker(page, type).count()) === 0) await tile(page, '2-9').getByTestId('worker-stack').click();
  await worker(page, type).click();
}
const cash = (page: Page) => page.locator('.nation-stats');

async function endTurn(page: Page, nextTurn: number) {
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.locator('.turn-indicator')).toContainText(`Turn: ${nextTurn}`);
}

test('FR-025 move a worker, start a job and end the turn, three times', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  // In view once the page is live and the first view has scrolled to the capital (FR-083)
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });
  await expect(cash(page)).toContainText('Cash: $10,000');

  // Turn 1: the farmer moves to the farm east of the capital and starts farming (level 2, $1,000).
  await pickWorker(page, 'farmer');
  await tile(page, '3-9').click();
  // FR-383: $1,000 asks once, naming the job, the tile, the price and the turns
  await expect(page.getByRole('dialog', { name: 'Spend $1,000?' })).toContainText('Develop farmer to level 2 at 3-9 for $1,000 (3 turns)?');
  await page.getByRole('button', { name: 'Spend $1,000' }).click();
  await expect(tile(page, '3-9').locator('[data-worker-type="farmer"]')).toBeVisible();
  await expect(tile(page, '3-9').getByTitle('Development in progress')).toBeVisible();
  await expect(cash(page)).toContainText('Cash: $9,000');
  await endTurn(page, 2);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('News from last turn (turn 1, Spring 1815)');

  // Turn 2: the engineer steps north next to the capital and builds rail there ($100).
  await pickWorker(page, 'engineer');
  await tile(page, '2-8').click();
  await expect(tile(page, '2-8').locator('[data-worker-type="engineer"]')).toBeVisible();
  await expect(tile(page, '2-8').getByTitle('Construction in progress')).toBeVisible();
  // $9,000 less the start army's $100 upkeep at End Turn (FR-202), less the rail's $100
  await expect(cash(page)).toContainText('Cash: $8,800');
  await endTurn(page, 3);
  // M12 FR-375: the news line names the province of the tile
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Rail finished at 2-8 in Testland South-West.');

  // Turn 3: the prospector moves onto the hills in the north and prospects them ($100).
  await pickWorker(page, 'prospector');
  if (process.env.SCREENSHOT_PATH) await page.screenshot({ path: process.env.SCREENSHOT_PATH });
  await tile(page, '5-2').click();
  await expect(tile(page, '5-2').locator('[data-worker-type="prospector"]')).toBeVisible();
  await expect(tile(page, '5-2').getByTitle('Prospecting in progress')).toBeVisible();
  await expect(cash(page)).toContainText('Cash: $8,600');
  await endTurn(page, 4);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Prospectors found coal at 5-2 in Testland North-West.');

  expect(errors).toEqual([]);
});

// FR-053: the economic loop in the app. The new game starts with 10 canned food and the grain, fruit
// and livestock for a batch; ordering 2 cans in the capital and ending the turn makes 12.
test('FR-053 order canned food in the capital, end turns until it is made, see it in the warehouse', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  const cannedFood = page.getByTestId('stock-cannedFood');

  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });
  await expect(page.getByTestId('turn-indicator')).toContainText('Spring 1815');

  await page.getByRole('button', { name: /Open Warehouse/ }).click();
  await expect(cannedFood).toHaveText(/Canned Food\s*10/);
  await page.getByRole('button', { name: 'Close Warehouse' }).click();

  await page.getByRole('button', { name: /Open Capital/ }).click();
  const food = page.getByTestId('building-foodProcessing');
  await expect(food).toBeVisible();
  await food.getByRole('button', { name: 'More Canned Food' }).click();
  await expect(food.getByTestId('order-cannedFood')).toHaveText(/^2 of \d+$/);
  await expect(page.getByTestId('toast')).toHaveCount(0);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m2-capital.png` });
  await page.getByRole('button', { name: 'Close capital' }).click();

  // Food processing forgets its order after each production phase, so one turn makes one batch.
  for (let turn = 2; turn <= 4; turn++) {
    await endTurn(page, turn);
    if (turn === 2) await expect(page.getByTestId('turn-indicator')).toContainText('Summer 1815');
    await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
    if (await page.getByTestId('news-panel').getByText('Produced 2 Canned Food.').count()) break;
  }
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Produced 2 Canned Food.');

  await page.getByRole('button', { name: /Open Warehouse/ }).click();
  await expect(cannedFood).toHaveText(/Canned Food\s*12/);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m2-warehouse.png` });

  expect(errors).toEqual([]);
});
