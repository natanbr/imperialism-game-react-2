// FR-1740 to FR-1744 in the running app at 1440x900: the City drawn idle and working at three sizes, smoke only over
// working chimneys and still under reduced motion, and the Upgrade question with its Accept and Decline.
// Screenshots go to the test's output folder, or SCREENSHOT_DIR when set.
import type { TestInfo } from '@playwright/test';
import { SAVE_KEY } from '../src/app/store/persistence';
import { GoodsType, MaterialType, ResourceType } from '../src/app/types/Resource';
import type { BuildingType } from '../src/app/types/Industry';
import type { GameState } from '../src/app/types/GameState';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

const ORDERS: [BuildingType, MaterialType | GoodsType][] = [
  ['steelMill', MaterialType.Steel], ['lumberMill', MaterialType.Lumber], ['textileMill', MaterialType.Fabric], ['refinery', MaterialType.Fuel],
  ['furnitureFactory', GoodsType.Furniture], ['metalWorks', GoodsType.Hardware], ['clothingFactory', GoodsType.Clothing], ['foodProcessing', MaterialType.CannedFood],
];

/** Every site built at one size (its step on the ladders), goods for all, and each ordered to make a little when `works`. */
const city = (step: 1 | 2 | 3 | 4, works: boolean) => (game: GameState) => {
  const nation = game.nations[0];
  nation.technologies = [...(nation.technologies ?? []), 'oilDrilling'];
  if (game.technologyState) game.technologyState.oilDrillingTechUnlocked = true;
  const mill = [2, 4, 8, 16][step - 1];
  nation.industry.powerPlant = { capacity: mill / 2, pendingCapacity: 0, fuel: works ? 1 : 0 };
  for (const [id, output] of ORDERS) {
    const capacity = ['steelMill', 'lumberMill', 'textileMill', 'refinery'].includes(id) ? mill : mill / 2;
    nation.industry.buildings[id] = { capacity, pendingCapacity: 0, orders: works ? { [output]: output === MaterialType.CannedFood ? 2 : 1 } : {} };
  }
  nation.industry.workers.untrained = 40;
  const stock = nation.warehouse as Record<string, number>;
  for (const good of [...Object.values(ResourceType), ...Object.values(MaterialType)]) stock[good] = 60;
};

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toHaveAttribute('data-art-ready', 'true', { timeout: 15_000 });
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
  return scene;
}

test.use({ viewport: { width: 1440, height: 900 } });

for (const step of [1, 2, 3, 4] as const) {
  test(`FR-1742 FR-1743 size ${step}, nothing ordered: every site idle, no smoke`, async ({ page }, testInfo) => {
    await startSeededGame(page, city(step, false));
    const scene = await openCity(page);
    await expect(scene.locator('img[data-state="idle"]')).toHaveCount(9);
    await expect(scene.locator('[data-smoke]')).toHaveCount(0);
    await scene.screenshot({ path: shotPath(testInfo, `city-size-${step}-idle.png`) });
  });

  test(`FR-1742 FR-1743 FR-1744 size ${step}, all ordered: every site working, smoke from every chimney`, async ({ page }, testInfo) => {
    await startSeededGame(page, city(step, true));
    const scene = await openCity(page);
    await expect(scene.locator('img[data-state="working"]')).toHaveCount(9);
    await expect(scene.locator('[data-smoke]')).toHaveCount([3, 6, 8, 8][step - 1]);
    await scene.screenshot({ path: shotPath(testInfo, `city-size-${step}-working.png`) });
    // The smoke lies over other pictures and lets the mouse through
    await expect(scene.locator('[data-smoke]').first()).toHaveCSS('pointer-events', 'none');
  });
}

test('FR-1744 the smoke stands still under reduced motion', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startSeededGame(page, city(3, true));
  const scene = await openCity(page);
  await expect(scene.locator('[data-smoke] img').first()).toHaveCSS('animation-name', 'none');
  await scene.screenshot({ path: shotPath(testInfo, 'city-still-smoke.png') });
});

test('FR-1740 FR-1741 Upgrade asks first: Decline sends nothing, Accept orders the expansion', async ({ page }, testInfo) => {
  const ordered = () => page.evaluate((key) => ((JSON.parse(localStorage.getItem(key) ?? '{}').ordersThisTurn ?? []) as { kind: string }[]).filter((o) => o.kind === 'expandBuilding').length, SAVE_KEY);
  await startSeededGame(page, city(2, false));
  await openCity(page);
  await page.getByTestId('city-metalWorks').click();
  const popup = page.getByRole('dialog', { name: 'Metal works', exact: true });
  await popup.getByRole('button', { name: 'Upgrade Metal works' }).click();
  const question = page.getByRole('dialog', { name: 'Upgrade Metal works' });
  await expect(question.getByTestId('upgrade-lumber')).toContainText('in the warehouse');
  await page.screenshot({ path: shotPath(testInfo, 'upgrade-popup.png') });
  await question.getByRole('button', { name: 'Decline' }).click();
  await expect(question).toHaveCount(0);
  expect(await ordered()).toBe(0);
  await popup.getByRole('button', { name: 'Upgrade Metal works' }).click();
  await question.getByRole('button', { name: 'Accept' }).click();
  await expect(question).toHaveCount(0);
  await expect.poll(ordered).toBe(1);
  await expect(popup.getByRole('button', { name: 'Cancel expansion of Metal works' })).toBeVisible();
});
