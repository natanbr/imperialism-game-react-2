// FR-1038 to FR-1045 (roadmap G1, G2): every City building popup in the running app at 1440x900: the shared banner flush at
// the popup's top and its full width, no labour bar, no bordered card; a production popup's equation and its sliders,
// dragged with the pointer and stepped with the keys, set the order; the Railyard's freight cars likewise.
// Screenshots go to the test's output folder (testInfo.outputPath), or SCREENSHOT_DIR when set: g1-<building>.png (the
// page) and g1-<building>-popup.png (the popup alone).
import type { TestInfo } from '@playwright/test';
import { SAVE_KEY } from '../src/app/store/persistence';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

/** Oil Drilling, a Power Plant of 2 with Fuel, metal works of 2 and steel to make with. */
function prepare(game: Parameters<NonNullable<Parameters<typeof startSeededGame>[1]>>[0]) {
  const nation = game.nations[0];
  nation.technologies = [...(nation.technologies ?? []), 'oilDrilling'];
  if (game.technologyState) game.technologyState.oilDrillingTechUnlocked = true;
  nation.industry.powerPlant = { capacity: 2, pendingCapacity: 0, fuel: 0 };
  const metal = nation.industry.buildings.metalWorks ?? { capacity: 0, pendingCapacity: 0, orders: {} };
  nation.industry.buildings.metalWorks = { ...metal, capacity: 2, pendingCapacity: 0 };
  const stock = nation.warehouse as Record<string, number>;
  stock.steel = Math.max(stock.steel ?? 0, 8);
  stock.lumber = Math.max(stock.lumber ?? 0, 8);
  stock.fuel = Math.max(stock.fuel ?? 0, 2);
}

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
}

/** The orders sent this turn, as the autosave holds them. */
const ordersThisTurn = (page: Page) =>
  page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? '{}').ordersThisTurn ?? []) as { kind: string; amount?: number }[], SAVE_KEY);

const POPUPS: [string, string, string][] = [
  ['metalWorks', 'Metal works', 'metal-works'],
  ['textileMill', 'Textile mill', 'textile-mill'],
  ['lumberMill', 'Lumber mill', 'lumber-mill'],
  ['foodProcessing', 'Food processing', 'food-processing'],
  ['powerPlant', 'Power Plant', 'power-plant'],
  ['railyard', 'Railyard', 'railyard'],
  ['tradeSchool', 'Trade School', 'trade-school'],
  ['university', 'University', 'university'],
  ['shipyard', 'Shipyard', 'shipyard'],
];

test.describe('FR-1038 to FR-1045 the City popups at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('FR-1038 FR-1041 every popup: the banner flush at the top and full width, then no labour bar and no bordered card', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, prepare);
    await openCity(page);
    for (const [id, name, shot] of POPUPS) {
      await page.getByTestId(`city-${id}`).click();
      const dialog = page.getByRole('dialog', { name });
      await expect(dialog, id).toBeVisible();
      await expect(dialog.locator('img').first(), id).toBeVisible();
      await page.screenshot({ path: shotPath(testInfo, `g1-${shot}.png`) });
      await dialog.screenshot({ path: shotPath(testInfo, `g1-${shot}-popup.png`) });
      const banner = dialog.getByTestId('popup-banner');
      const [d, b] = [(await dialog.boundingBox())!, (await banner.boundingBox())!];
      expect(Math.abs(b.y - d.y), `${id} banner at the top`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.x - d.x), `${id} banner from the left edge`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.width - d.width), `${id} banner full width`).toBeLessThanOrEqual(1);
      await expect(banner.getByRole('button', { name: `Close ${name}` }), id).toBeVisible();
      await expect(dialog.getByTestId('labour-panel'), id).toHaveCount(0);
      // No card: no element under the banner draws a border on all four sides
      const framed = await dialog.getByTestId('city-building-body').evaluate((body) =>
        [...body.querySelectorAll('*')].filter((el) => {
          const s = getComputedStyle(el);
          return ['Top', 'Right', 'Bottom', 'Left'].every((side) => parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 && s.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none')
            && !['INPUT', 'BUTTON', 'SELECT', 'TEXTAREA'].includes(el.tagName) && !el.closest('button, [data-testid="equation"], [aria-label="Fleet operations"]');
        }).map((el) => `${el.tagName}.${el.className}`));
      expect(framed, id).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog'), id).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test('FR-1040 FR-1042 FR-1043 Metal works: the Upgrade icon with its cost, the equation in large pictures, the sliders dragged and stepped set the order', async ({ page }) => {
    await startSeededGame(page, prepare);
    await openCity(page);
    await page.getByTestId('city-metalWorks').click();
    const dialog = page.getByRole('dialog', { name: 'Metal works' });
    const upgrade = dialog.getByRole('button', { name: 'Upgrade Metal works' });
    await expect(upgrade).toHaveAttribute('title', /^Expand to 4: 2 Lumber, 2 Steel$/);
    await expect(dialog.getByTestId('popup-level')).toHaveText('Level 2');
    const equation = dialog.getByRole('img', { name: '2 labour + 2 Steel makes Hardware or Armaments' });
    const sizes = await equation.locator('img').evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().width));
    expect(sizes.length).toBe(6);
    for (const w of sizes) expect(w).toBeGreaterThanOrEqual(48);

    const slider = dialog.getByRole('slider', { name: 'Hardware amount' });
    const value = dialog.getByTestId('output-hardware-value');
    await expect(value).toHaveText('0');
    const max = Number(await slider.getAttribute('max'));
    expect(max).toBeGreaterThan(0);
    // Dragged with the pointer to its right end: the amount shows while dragging, and one order goes on release
    const sent = (await ordersThisTurn(page)).length;
    const box = (await slider.boundingBox())!;
    await page.mouse.move(box.x + 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
    await expect(value).toHaveText(String(max));
    expect((await ordersThisTurn(page)).length, 'no order while dragging').toBe(sent);
    await page.mouse.up();
    await expect(value).toHaveText(String(max));
    await expect.poll(async () => (await ordersThisTurn(page)).slice(sent)).toEqual([expect.objectContaining({ kind: 'setProduction', amount: max })]);
    // Stepped with the keys: one order per key
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(value).toHaveText(String(max - 1));
    await expect.poll(async () => (await ordersThisTurn(page)).slice(sent)).toEqual([
      expect.objectContaining({ kind: 'setProduction', amount: max }),
      expect.objectContaining({ kind: 'setProduction', amount: max - 1 }),
    ]);
    // The order is the game's: it is still there after the popup closes and opens again
    await page.keyboard.press('Escape');
    await page.getByTestId('city-metalWorks').click();
    await expect(page.getByRole('dialog', { name: 'Metal works' }).getByTestId('output-hardware-value')).toHaveText(String(max - 1));
  });

  test('FR-1044 the Railyard: the freight car equation and its slider, no labour row and no Transportation of Commodities button', async ({ page }) => {
    await startSeededGame(page, prepare);
    await openCity(page);
    await page.getByTestId('city-railyard').click();
    const dialog = page.getByRole('dialog', { name: 'Railyard' });
    await expect(dialog.getByRole('img', { name: '2 labour + 1 Lumber + 1 Steel makes a freight car' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Transportation of Commodities' })).toHaveCount(0);
    await expect(dialog.getByText('Town income')).toHaveCount(0);
    const slider = dialog.getByRole('slider', { name: 'Freight cars amount' });
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByTestId('cars-value')).toHaveText('2');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.getByTestId('cars-value')).toHaveText('1');
  });
});
