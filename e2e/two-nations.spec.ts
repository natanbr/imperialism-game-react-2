import { test, expect, Page, continueSavedGame, expectFreshGameSeed, openHelp } from './seededGame';
import { createGameStore } from '../src/app/store/rootStore';
import { saveOf } from '../src/app/store/persistence';

// M4 part B in the running app: the player watches Valdoria (nation 2, scripted, island 2, capital 14-9)
// grow. FR-106 the HUD ranks both nations, FR-107 the news names Valdoria, FR-108 Valdoria's capital is
// read-only, FR-109 New game from the HUD asks first.
// Set SCREENSHOT_DIR to also save m4-map.png and m4-valdoria-capital.png there.

const tile = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`);
const scores = (page: Page) => page.getByRole('table', { name: 'Scores' });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function start(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(tile(page, '2-9')).toBeInViewport({ timeout: 15000 });
}

async function endTurn(page: Page, nextTurn: number) {
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${nextTurn} of`);
}

test('FR-106 FR-107 FR-108 after five End Turns the HUD ranks both nations, the news names Valdoria, its capital is read-only', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await start(page);
  // M12b (FR-474): the score table is in the right pane's Nation group, closed by default, so it is opened first (was
  // always shown); it stays open across the End Turns below (FR-473)
  await page.getByRole('button', { name: 'Stats', exact: true }).click();
  await expect(scores(page).getByTestId(/^score-row-/)).toHaveCount(2);
  await expect(scores(page).getByTestId('score-row-nation-1')).toContainText('Testland (you)');
  await expect(scores(page).getByTestId('score-row-nation-2')).toContainText('Valdoria');
  await page.getByRole('button', { name: 'Close stats' }).click();

  for (let turn = 2; turn <= 6; turn++) await endTurn(page, turn);

  // Valdoria grows on island 2: its own rail, and its lines in the news under its name
  expect(await page.locator('[data-testid="rail-segment"][data-nation-id="nation-2"]').count()).toBeGreaterThan(0);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Valdoria: ');
  await page.getByRole('button', { name: 'Stats', exact: true }).click();
  await expect(scores(page).getByTestId('score-row-nation-2').getByTestId('nation-flag')).toBeVisible();
  await expect(scores(page).getByTestId(/^score-row-/).first().getByTestId('rank')).toHaveText('1');
  await page.getByRole('button', { name: 'Close stats' }).click();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m4-map.png` });

  // Its capital shows who owns it and what stands there, and offers no order
  await expect(tile(page, '14-9').locator('button')).toHaveCount(0);
  await tile(page, '14-9').click({ position: { x: 6, y: 6 } });
  await expect(tile(page, '14-9').getByTestId('selection-ring')).toBeVisible();
  // FR-326 (M11): the art pack's corner brackets, on Valdoria's capital as on the player's own tiles
  await expect(tile(page, '14-9').getByTestId('selection-ring').locator('img')).toHaveAttribute('data-art', 'map-ui/tile-selection.svg');
  await expect(page.locator('img[data-art="map-ui/tile-selection.svg"]')).toHaveCount(1);
  const info = page.getByTestId('tile-info');
  await expect(info.getByTestId('tile-owner')).toHaveText('Owner: Valdoria');
  await expect(info).toContainText('Terrain: Capital');
  // No order control: the heading's Close tile info (FR-370) and the read-only Scouting report (FR-650; disabled, as no
  // province of ours borders Valdoria South-West) are the only buttons
  await expect(info.getByRole('button')).toHaveCount(2);
  await expect(info.getByRole('button', { name: 'Close tile info' })).toHaveCount(1);
  await expect(info.getByRole('button', { name: 'Scouting report' })).toBeDisabled();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m4-valdoria-capital.png` });

  expect(errors).toEqual([]);
});

test('FR-109 New game in the HUD asks first; Start new game goes back to turn 1 with the news and selection cleared', async ({ page }) => {
  const errors = collectErrors(page);
  const store = createGameStore({ seed: 1 });
  store.getState().advanceTurn();
  await continueSavedGame(page, saveOf(store.getState()));
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel').getByRole('heading')).toHaveText(/^News from last turn \(turn 1,/);
  await tile(page, '3-9').click({ position: { x: 6, y: 6 } });
  await expect(page.getByTestId('tile-info')).toBeVisible();

  await page.getByRole('button', { name: /New game/ }).click();
  const confirm = page.getByRole('group', { name: 'Confirm new game' });
  await expect(confirm).toContainText('Start a new game? This game will be lost.');
  await confirm.getByRole('button', { name: 'Keep playing' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 2 of 41');
  await expect(tile(page, '3-9')).toHaveAttribute('data-selected', 'true');

  await page.getByRole('button', { name: /New game/ }).click();
  // FR-1149 (J3): pinned to the continent, the panel's default map before the original's world
  await confirm.getByLabel('Map', { exact: true }).selectOption({ label: 'Continent' });
  await confirm.getByRole('button', { name: 'Start new game' }).click();
  await expectFreshGameSeed(page);
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel').getByRole('heading')).toHaveText('News for turn 1');
  await expect(page.getByTestId('news-list').getByRole('listitem')).toHaveText(['New Invention: Cotton Gin']);
  await expect(page.getByTestId('tile-info')).toHaveCount(0);
  await expect(tile(page, '3-9')).not.toHaveAttribute('data-selected', 'true');

  expect(errors).toEqual([]);
});
