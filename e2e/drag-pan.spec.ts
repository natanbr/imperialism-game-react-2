import type { Page } from '@playwright/test';
import { FIRST_VISIT, startDefaultWorld } from './defaultWorld';
import { test, expect } from './seededGame';

// FR-1600 to FR-1603: with Space held, dragging the mouse moves the map, and neither the drag nor the key's release gives an
// order, selects a tile or presses a button. On New game's default world, which is larger than the window both ways.

test.use({ viewport: { width: 1440, height: 900 }, storageState: FIRST_VISIT });

const scroller = (page: Page) => page.getByTestId('map-scroll');
const camera = (page: Page) => scroller(page).evaluate((el: HTMLElement) => ({ x: el.scrollLeft, y: el.scrollTop }));
const selectedTile = (page: Page) =>
  page.evaluate(() => document.querySelector('[data-testid="tile"][data-selected]')?.getAttribute('data-tile-id') ?? null);
const AT = { x: 600, y: 450 };

async function drag(page: Page, dx: number, dy: number, from = AT) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await startDefaultWorld(page);
  await page.keyboard.press('Escape');
});

test('FR-1600 Space and drag moves the map with the pointer, both ways and over the pane; the hand shows', async ({ page }) => {
  const start = await camera(page);
  await page.mouse.move(AT.x, AT.y);
  const under = () => page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, AT);
  await page.keyboard.down('Space');
  expect(await under()).toBe('grab');
  await drag(page, -150, -100);
  expect(await camera(page)).toEqual({ x: start.x + 150, y: start.y + 100 });
  await drag(page, 150, 100);
  expect(await camera(page)).toEqual(start);
  // Onto the pane at the right: the drag goes on (the map's right half shows at first, so move left before)
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(400, 450);
  await page.mouse.move(1400, 450);
  expect(await scroller(page).getAttribute('data-pan')).toBe('dragging');
  expect((await camera(page)).x).toBe(Math.max(0, start.x - 700));
  // Space let go first: the drag lasts until the button is
  await page.keyboard.up('Space');
  await page.mouse.move(700, 450);
  await page.mouse.up();
  expect(await camera(page)).toEqual(start);
  expect(await scroller(page).getAttribute('data-pan')).toBeNull();
  expect(await under()).not.toBe('grab');
});

test('FR-1601 the drag is no click: the selection stays; without Space a click selects as before and a drag moves nothing', async ({ page }) => {
  const selected = await selectedTile(page);
  await page.keyboard.down('Space');
  await drag(page, -120, 0);
  await drag(page, 0, 0);
  await page.keyboard.up('Space');
  expect(await selectedTile(page)).toBe(selected);
  const before = await camera(page);
  await drag(page, -120, 0);
  expect(await camera(page)).toEqual(before);
  await page.mouse.click(AT.x, AT.y);
  const clicked = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-tile-id]')?.getAttribute('data-tile-id'), AT);
  expect(clicked).not.toBe(selected);
  await expect.poll(() => selectedTile(page)).toBe(clicked);
});

test('FR-1602 letting Space go after a drag presses neither the focused button nor the focused tile; a plain Space still does', async ({ page }) => {
  // Advance Turn, focused as after a click on it: Space would end the turn
  const end = page.getByRole('button', { name: /Advance Turn/ }).first();
  await page.evaluate(() => {
    (window as unknown as { clicks: number }).clicks = 0;
    document.addEventListener('click', (e) => { (window as unknown as { clicks: number }).clicks++; e.stopPropagation(); e.preventDefault(); }, true);
  });
  const clicks = () => page.evaluate(() => (window as unknown as { clicks: number }).clicks);
  await end.focus();
  await page.keyboard.down('Space');
  await drag(page, -80, 0);
  await page.keyboard.up('Space');
  expect(await clicks()).toBe(0);
  expect(await end.evaluate((b) => b.matches(':active'))).toBe(false);
  await end.focus();
  // The pointer moved over the map with the key held, no button pressed: the player was about to drag
  await page.keyboard.down('Space');
  await page.mouse.move(500, 500);
  await page.keyboard.up('Space');
  expect(await clicks()).toBe(0);
  const tile = page.locator('[data-testid="tile"][tabindex="0"]');
  await tile.focus();
  await page.keyboard.down('Space');
  await drag(page, -80, 0);
  await page.keyboard.up('Space');
  expect(await clicks()).toBe(0);
  // The keyboard alone, with the pointer resting on the map
  await tile.focus();
  await page.keyboard.press('Space');
  expect(await clicks()).toBe(1);
  await end.focus();
  await page.keyboard.press('Space');
  expect(await clicks()).toBe(2);
});

test('FR-1603 no edge scrolling while Space is held, and no drag with a window open', async ({ page }) => {
  const start = await camera(page);
  await page.mouse.move(AT.x, AT.y);
  await page.keyboard.down('Space');
  await page.mouse.move(5, 450);
  await page.waitForTimeout(300);
  expect(await camera(page)).toEqual(start);
  await page.keyboard.up('Space');
  await page.mouse.move(AT.x, AT.y);
  await page.keyboard.press('3');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.down('Space');
  expect(await scroller(page).getAttribute('data-pan')).toBeNull();
  await page.keyboard.up('Space');
});
