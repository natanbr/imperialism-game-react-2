// NR-047 (roadmap S2): docs/test-plan.md section 3, the play-through on the world a player really gets: a first visit, New
// game's defaults, seed 1815, every order by the pointer. That the next civilian is selected after an order (E11) is measured in
// e2e/ergonomics.spec.ts. Set SCREENSHOT_DIR to save a picture of each step.
import { validateOrder } from '../src/app/engine';
import { getAdjacentTiles } from '../src/app/engine/map/mapHelpers';
import { workSites } from '../src/app/engine/orders/workSites';
import type { GameState } from '../src/app/types/GameState';
import { WorkerType } from '../src/app/types/Workers';
import { civilianOf, FIRST_VISIT, firstVisitNewGame, PLAN_VIEWPORT, savedGame, startDefaultWorld, tileAt, US } from './defaultWorld';
import { dropSelection, expect, test, type Locator, type Page, takeSuggestedSite } from './seededGame';

test.use({ viewport: PLAN_VIEWPORT, storageState: FIRST_VISIT, actionTimeout: 15_000 });

const turnIs = (page: Page, turn: number) => expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${turn} of 41`, { timeout: 30_000 });
const pane = (page: Page, name: string) => page.getByTestId('pane-screens').getByRole('button', { name, exact: true });
const us = (game: GameState) => game.nations.find((n) => n.id === US)!;
/** The game has the next waiting civilian selected (E11): that one, or another from the list with nothing selected. */
async function pickWaiting(page: Page, type: string) {
  const selected = page.getByTestId('civilian-orders').getByRole('heading', { level: 3 });
  if ((await selected.count()) && (await selected.innerText()) === type) return;
  await dropSelection(page);
  await page.getByTestId('waiting-civilians').getByRole('button', { name: new RegExp(`^${type}`) }).click();
}
const consulates = (game: GameState) => Object.values(game.diplomacy).filter((d) => d.consulates.includes(US)).length;
const shot = async (page: Page, name: string) => {
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/default-world-${name}.png` });
};

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

/** What opens by itself after End Turn (a report, the Deal Book, an offer): Escape is its "not now". */
async function closeAll(page: Page) {
  for (let i = 0; await page.locator('[role="dialog"], [data-testid="city-popup"]').count(); i++) {
    expect(i, 'windows that Escape does not close').toBeLessThan(40);
    await page.keyboard.press('Escape');
    // an Offer Sheet takes no answer in its first moment (SHEET_LOCK_MS)
    await page.waitForTimeout(150);
  }
}

async function endTurn(page: Page, next: number) {
  await page.getByTestId('end-turn').click();
  // Offer Sheets come before the turn moves on
  await expect(async () => {
    if (await page.getByRole('dialog', { name: 'Offer Sheet' }).count()) await page.keyboard.press('Escape');
    await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${next} of 41`, { timeout: 300 });
  }).toPass({ timeout: 30_000 });
  await closeAll(page);
}

/** The tile the engineer lays his next track to: the first neighbour the engine accepts, away from the track so far. */
function nextTrack(game: GameState, laid: readonly string[]): string {
  const engineer = civilianOf(game, WorkerType.Engineer);
  const here = game.map.tiles.flat().find((t) => t.id === engineer.assignedTileId)!;
  const touchesOlder = (x: number, y: number) => getAdjacentTiles(game.map, x, y).some((t) => laid.slice(0, -1).includes(t.id));
  const to = getAdjacentTiles(game.map, here.x, here.y).find(
    (t) => !laid.includes(t.id) && !touchesOlder(t.x, t.y) && validateOrder(game, { kind: 'moveAndBuildRail', nationId: US, workerId: engineer.id, toTileId: t.id }).ok
  );
  if (!to) throw new Error(`no track out of ${here.id}`);
  return to.id;
}

test('a first visit plays the main turn on the default world: civilians, track and depot, transport, factories, diplomacy, trade, save', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);

  await test.step('1. start menu, New game, How to play, our capital in the opening view', async () => {
    await firstVisitNewGame(page);
    await page.getByRole('dialog', { name: 'How to play' }).getByRole('button', { name: 'Close' }).click();
    await takeSuggestedSite(page);
    await turnIs(page, 1);
    await expect(page.locator('[data-testid="tile"][data-terrain="capital"]').filter({ has: page.getByTestId('worker-stack') })).toBeInViewport({ ratio: 1 });
    await shot(page, '1-opening');
  });
  const start = await savedGame(page);
  const capital = civilianOf(start, WorkerType.Engineer).assignedTileId!;

  await test.step('2. a farmer goes to the first tile on his list and works', async () => {
    const site = workSites(start, US, civilianOf(start, WorkerType.Farmer).id)[0].tileIds[0];
    await pickWaiting(page, 'Farmer');
    await tileAt(page, site).click();
    await expect.poll(async () => civilianOf(await savedGame(page), WorkerType.Farmer)).toMatchObject({ assignedTileId: site, status: 'working' });
  });

  const laid = [capital];
  const layTrack = () => test.step(`3. the engineer lays track ${laid.length}`, async () => {
    const to = nextTrack(await savedGame(page), laid);
    await pickWaiting(page, 'Engineer');
    await tileAt(page, to).click();
    laid.push(to);
    await expect.poll(async () => civilianOf(await savedGame(page), WorkerType.Engineer)).toMatchObject({ assignedTileId: to, status: 'working' });
  });
  await layTrack();

  await test.step('4. Transport: a slider moves the freight, its figures follow', async () => {
    await pane(page, 'Transportation of Commodities').click();
    const row = page.getByRole('dialog', { name: 'Transportation of Commodities' }).getByTestId('transport-row-grain');
    const before = await row.getByTestId('transport-flow').getAttribute('aria-label');
    await row.getByRole('slider').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(row.getByTestId('transport-flow')).not.toHaveAttribute('aria-label', before!);
    await shot(page, '4-transport');
  });

  await test.step('5. City: lumber, fabric and furniture', async () => {
    // Straight from Transport, as a player goes round the screens (E9)
    await page.getByRole('dialog').getByRole('group', { name: 'Screens' }).getByRole('button', { name: 'City', exact: true }).click();
    for (const [building, title, good] of [['lumberMill', 'Lumber mill', 'Lumber'], ['textileMill', 'Textile mill', 'Fabric'], ['furnitureFactory', 'Furniture factory', 'Furniture']]) {
      await page.getByTestId(`city-${building}`).click();
      const popup = page.getByRole('dialog', { name: title });
      await popup.getByRole('slider', { name: `${good} amount` }).focus();
      await page.keyboard.press('ArrowRight');
      await expect(popup.getByTestId(`output-${good.toLowerCase()}-value`)).toHaveText('1');
      await popup.getByRole('button', { name: `Close ${title}` }).click();
    }
    await expect(page.getByTestId('hud-labour')).toContainText('6/12');
    await shot(page, '5-city');
  });

  await test.step('7. Diplomacy: a consulate from the map and one from the country list', async () => {
    await page.getByTestId('city-popup').getByRole('button', { name: 'Diplomacy orders' }).click();
    const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
    await diplomacy.getByTestId('screen-tab-overtures').click();
    await diplomacy.getByTestId('action-Consulate').click();
    await diplomacy.getByRole('group', { name: /map$/ }).getByText('Pellis', { exact: true }).click();
    if (!(await diplomacy.getByTestId('action-Consulate').getAttribute('aria-pressed'))?.includes('true')) await diplomacy.getByTestId('action-Consulate').click();
    await diplomacy.getByRole('tablist', { name: 'Countries' }).getByRole('tab', { name: /^Velsland/ }).click();
    await shot(page, '7-diplomacy');
    await closeAll(page);
  });

  await endTurn(page, 2);
  const second = await savedGame(page);
  // The Great Powers start with embassies, so only the new ones count
  expect(consulates(second) - consulates(start)).toBe(2);
  // One of each was made: the furniture took 2 of the lumber
  expect(us(second).warehouse).toMatchObject({ fabric: 1, furniture: 1, lumber: us(start).warehouse.lumber! + 1 - 2 });

  await layTrack();
  await test.step('6. Trade: one offer and one bid, an Offer Sheet, the Deal Book', async () => {
    await pane(page, 'Open Market').click();
    const board = page.getByRole('dialog', { name: 'Board of Trade' });
    const furniture = board.getByTestId('trade-row-furniture');
    await furniture.getByRole('radio', { name: 'Sell Furniture', exact: true }).click();
    await furniture.getByRole('button', { name: 'Sell one more Furniture' }).click();
    await expect(furniture.getByTestId('offer')).toHaveText('1');
    await board.getByRole('button', { name: 'Buy one more Coal' }).click();
    await expect(board.getByTestId('trade-row-coal').getByTestId('bid')).toHaveText('1');
    await shot(page, '6-board');
    await closeAll(page);
    await page.getByTestId('end-turn').click();
    const sheet = page.getByRole('dialog', { name: 'Offer Sheet' });
    await expect(sheet.getByTestId('offer-sheet-text')).toContainText('Coal', { timeout: 15_000 });
    await shot(page, '6-offer-sheet');
    await page.waitForTimeout(450);
    await sheet.getByRole('button', { name: 'Accept' }).click();
    const dealBook = page.getByRole('dialog', { name: /^Deal Book/ });
    await expect(dealBook.getByRole('list', { name: 'Bought' })).toContainText('Bought 1 Coal from');
    await expect(dealBook).toContainText(/Sold 1 Furniture to/);
    await shot(page, '6-deal-book');
    await closeAll(page);
    await turnIs(page, 3);
  });

  await layTrack();
  await endTurn(page, 4);
  await test.step('3. a depot at the end of the track is connected', async () => {
    const depot = laid.at(-1)!;
    await pickWaiting(page, 'Engineer');
    await page.getByTestId('civilian-jobs').getByRole('button', { name: 'Construct Depot' }).click();
    const tile = async () => (await savedGame(page)).map.tiles.flat().find((t) => t.id === depot)!;
    for (let next = 5; !(await tile()).depot; next++) {
      expect(next, 'turns a depot takes').toBeLessThan(9);
      await endTurn(page, next);
    }
    expect(await tile()).toMatchObject({ depot: true, connected: true });
    await expect(tileAt(page, depot).getByRole('img', { name: /^Depot: connected/i })).toBeVisible();
    await shot(page, '3-depot');
  });

  await test.step('8. save, reload, Continue: every order is still there', async () => {
    await pickWaiting(page, 'Miner');
    await page.keyboard.press('Escape');
    await pane(page, 'City').click();
    await page.getByTestId('city-lumberMill').click();
    await page.getByRole('slider', { name: 'Lumber amount' }).focus();
    await page.keyboard.press('ArrowRight');
    await closeAll(page);
    const saved = await savedGame(page);
    await page.reload();
    await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await turnIs(page, saved.turn);
    expect(await savedGame(page)).toEqual(saved);
    await pane(page, 'City').click();
    await page.getByTestId('city-lumberMill').click();
    await expect(page.getByTestId('output-lumber-value')).toHaveText('1');
  });
  expect(errors).toEqual([]);
});

/** FR-1419: the banner's title is whole, and no table is wider than its place. */
async function expectWhole(dialog: Locator) {
  const cut = await dialog.evaluate((el) =>
    [...el.querySelectorAll('h2'), ...[...el.querySelectorAll('table')].map((t) => t.parentElement!)]
      .filter((e) => e.scrollWidth > e.clientWidth)
      .map((e) => `${e.tagName} ${e.scrollWidth} in ${e.clientWidth}`));
  expect(cut).toEqual([]);
}

test('the whole game on the default world: End Turn to turn 41, the Council, the final scores', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  await startDefaultWorld(page);
  for (let turn = 1; turn < 41; turn++) await endTurn(page, turn + 1);
  await page.getByTestId('end-turn').click();
  const council = page.getByRole('dialog', { name: 'Council of Governors' });
  await expect(council.getByTestId('council-result')).toBeVisible({ timeout: 30_000 });
  await expectWhole(council);
  await shot(page, '9-council');
  await council.getByRole('button', { name: 'See the final scores' }).click();
  const over = page.getByRole('dialog', { name: 'Game over' });
  await expect(over.getByTestId('game-over-date')).toContainText('(turn 41)');
  await expect(over.getByRole('table', { name: 'Final scores' }).getByTestId(/^final-score-nation-/)).toHaveCount(7);
  await expectWhole(over);
  await shot(page, '9-final-scores');
  expect(errors).toEqual([]);
});
