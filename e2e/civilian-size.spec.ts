// FR-1325 to FR-1327 (owner, repeatedly: "worker to map ratio is wrong"): the size of the civilians as they are DRAWN. Earlier
// sizes (FR-680, FR-775, FR-1310) passed their style sheet tests but never showed: `img { max-width: 100% }` held the picture
// at its 24 px button, and `object-fit: contain` drew the man that small inside a taller box. So this measures the smaller
// side of the box, which is what a square picture is drawn at.
import type { GameState } from '../src/app/types/GameState';
import { expect, startSeededGame, test, type Page } from './seededGame';

/** The man fills rows 20 to 236 of his 256 px picture. */
const MAN = 0.84;
const FARM = '3-9';
const OPEN = '4-9';
const CAPITAL = '2-9';

/** Three civilians out of the capital: one on a farm with a depot, one on open ground; the rest stay as a stack. */
function spreadCivilians(game: GameState) {
  const tiles = game.map.tiles.flat();
  const at = (id: string) => tiles.find((t) => t.id === id)!;
  const capital = at(CAPITAL);
  const [a, b, ...rest] = capital.workers;
  (capital as { workers: typeof rest }).workers = rest;
  for (const [id, worker] of [[FARM, a], [OPEN, b]] as const) {
    const tile = at(id);
    Object.assign(tile, { workers: [{ ...worker, assignedTileId: id }] });
  }
  Object.assign(at(FARM), { depot: true });
}

const civilian = (page: Page, id: string) => page.locator(`[data-tile-id="${id}"]`).locator('[data-testid="worker-button"], [data-testid="worker-stack"]').first();

/** The drawn man's height as a share of the tile's. */
const ratio = (page: Page, id: string) =>
  civilian(page, id).locator('img').evaluate((img, man) => {
    const box = img.getBoundingClientRect();
    return (Math.min(box.width, box.height) * man) / img.closest('[data-testid="tile"]')!.getBoundingClientRect().height;
  }, MAN);

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-1325 FR-1327 a civilian is drawn 0.7 to 0.8 of a tile tall at 100%, 150% and 200%, the same on open ground, a depot and the capital', async ({ page }) => {
  await startSeededGame(page, spreadCivilians);
  for (const [zoom, low, high] of [['1', 0.75, 0.82], ['1.5', 0.68, 0.76], ['2', 0.68, 0.76]] as const) {
    await expect(page.locator('[data-zoom]')).toHaveAttribute('data-zoom', zoom);
    const shares = await Promise.all([OPEN, FARM, CAPITAL].map((id) => ratio(page, id)));
    console.log(`FR-1325 zoom ${zoom}: ${shares.map((s) => s.toFixed(2)).join(', ')} of a tile`);
    for (const share of shares) {
      expect(share).toBeGreaterThanOrEqual(low);
      expect(share).toBeLessThanOrEqual(high);
    }
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(0.02);
    if (zoom !== '2') await page.getByRole('button', { name: 'Zoom in' }).click();
  }
  // FR-1327: the stack is one man and its count
  await expect(civilian(page, CAPITAL).locator('img')).not.toHaveAttribute('data-art', 'workers/group.png');
  await expect(civilian(page, CAPITAL)).toHaveText('5');
});

test('FR-1325 a click on the man\'s chest picks him; a click on the ground beside him picks the tile', async ({ page }) => {
  await startSeededGame(page, spreadCivilians);
  const button = civilian(page, OPEN);
  const target = (await button.boundingBox())!;
  // 6 px above the 24 px button: the ground before FR-1325
  await page.mouse.click(target.x + target.width / 2, target.y - 6);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const tile = (await page.locator(`[data-tile-id="${OPEN}"]`).boundingBox())!;
  await page.mouse.click(tile.x + 4, tile.y + 20);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator(`[data-tile-id="${OPEN}"]`)).toHaveAttribute('data-selected', 'true');
});
