import { test, expect, type Page } from './seededGame';

// FR-365 (T2, L2; UIV-02, UIV-12): a finger drag on the map pans it, and a tap still selects a tile. At 390x844 with
// touch, as the Verify clause names; the drag is a sequence of raw touch events (CDP Input.dispatchTouchEvent), so it goes
// through the browser's own touch scrolling (Input.synthesizeScrollGesture does not scroll in the headless shell).
// At this size the whole map height fits, so only the sideways pan can move.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const scroll = (page: Page) =>
  page.getByTestId('map-scroll').evaluate((el: HTMLElement) => ({ x: el.scrollLeft, y: el.scrollTop }));

async function drag(page: Page, x: number, y: number, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const at = (px: number, py: number) => [{ x: px, y: py, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x, y) });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x + (dx * i) / 10, y + (dy * i) / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** The scroll position once the fling after a drag has stopped (two reads 200 ms apart agree). */
async function settled(page: Page) {
  let last = -1;
  await expect.poll(async () => { const x = (await scroll(page)).x; const still = x === last; last = x; return still; }, { intervals: [200] }).toBe(true);
  return scroll(page);
}

test('FR-365 a finger drag pans the map and pans it back; a tap selects a tile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  // The side panel covers the right of the scroller at this width: touch the visible strip of the map at its left
  const box = (await page.getByTestId('map-scroll').boundingBox())!;
  const cx = box.x + 70;
  const cy = box.y + box.height / 2;
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-testid="map-scroll"]'), [cx, cy])).toBe(true);

  const start = await scroll(page);
  // Finger moves left: the map content follows it, so the scroller moves right
  await drag(page, cx, cy, -100, 0);
  const moved = await settled(page);
  expect(moved.x).toBeGreaterThan(start.x + 50);
  // And back: finger moves right
  await drag(page, cx, cy, 100, 0);
  expect((await settled(page)).x).toBeLessThan(moved.x - 50);

  // A tap during a fling only stops it, as on a phone; on the still map a tap (no drag) selects the tile
  const tileId = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-tile-id]')?.getAttribute('data-tile-id'), [cx, cy]);
  expect(tileId).toBeTruthy();
  await page.touchscreen.tap(cx, cy);
  await expect(page.getByTestId('tile-info')).toBeVisible();
  expect(errors).toEqual([]);
});
