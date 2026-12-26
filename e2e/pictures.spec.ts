// NR-046 (roadmap S1): the map and each main window compared with a picture of it kept in e2e/pictures. Both are shrunk to
// 240 x 150 first: letters and edges, which every machine draws a little differently, disappear; a window that moved, a missing
// picture, another colour or another map stays. The measured checks (e2e/ergonomics.spec.ts) hold the small sizes.
// After a change that is meant to look different: UPDATE_PICTURES=1 npx playwright test e2e/pictures.spec.ts, look at the new
// pictures, and commit them with the change.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';
import { FIRST_VISIT, PLAN_VIEWPORT, startDefaultWorld } from './defaultWorld';
import { chooseMenu, expect, test, type Page } from './seededGame';

const SMALL = { width: 240, height: 150 };
/** How far a colour may be off (of 255) before its point counts as different, and the share of points that may be. */
const COLOUR_OFF = 24;
const POINTS_OFF = 0.01;
const FOLDER = join(__dirname, 'pictures');

test.use({ viewport: PLAN_VIEWPORT, deviceScaleFactor: 1, storageState: FIRST_VISIT });

/** Runs in the page: shrinks the screenshot and counts the points that differ from the kept picture. */
async function compare(page: Page, shot: Buffer, kept: Buffer | undefined) {
  return page.evaluate(async ({ shot, kept, size, off }) => {
    const pixels = async (data: string) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), size);
      const ink = canvas.getContext('2d')!;
      ink.imageSmoothingQuality = 'high';
      ink.drawImage(img, 0, 0, size.width, size.height);
      return { canvas, data: ink.getImageData(0, 0, size.width, size.height).data };
    };
    const now = await pixels(shot);
    const small = now.canvas.toDataURL('image/png').split(',')[1];
    if (!kept) return { small, share: 1, where: 'everywhere: no picture kept' };
    const before = await pixels(kept);
    // Counted per block of 40 x 25 points, a sixth of the window each way, so the log says where to look
    const blocks = new Map<string, number>();
    let differ = 0;
    for (let i = 0; i < now.data.length; i += 4) {
      if (![0, 1, 2].some((c) => Math.abs(now.data[i + c] - before.data[i + c]) > off)) continue;
      differ++;
      const at = i / 4;
      const block = `row ${Math.floor(at / size.width / 25) + 1} column ${Math.floor((at % size.width) / 40) + 1}`;
      blocks.set(block, (blocks.get(block) ?? 0) + 1);
    }
    const where = [...blocks].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([block, n]) => `${block}: ${n}`).join(', ');
    return { small, share: differ / (size.width * size.height), where };
  }, { shot: shot.toString('base64'), kept: kept?.toString('base64'), size: SMALL, off: COLOUR_OFF });
}

async function expectPicture(page: Page, testInfo: TestInfo, name: string) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => undefined))]));
  const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' });
  const file = join(FOLDER, `${name}.png`);
  const update = !!process.env.UPDATE_PICTURES;
  const { small, share, where } = await compare(page, shot, existsSync(file) && !update ? readFileSync(file) : undefined);
  if (update) {
    mkdirSync(FOLDER, { recursive: true });
    writeFileSync(file, Buffer.from(small, 'base64'));
    return;
  }
  console.log(`picture ${name}: ${(share * 100).toFixed(2)}% differs${share > POINTS_OFF ? ` (of 6 x 6 blocks of 1,000 points, ${where})` : ''}`);
  if (share > POINTS_OFF && process.env.CI) {
    // TEMPORARY: the picture in the log
    const d = await page.evaluate(async (data) => {
      const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 960, height: 600 });
      c.getContext('2d')!.drawImage(img, 0, 0, 960, 600);
      return c.toDataURL('image/webp', 0.6).split(',')[1];
    }, shot.toString('base64'));
    if (testInfo.retry === 0) console.log(`SHOT ${name} ${d}`);
  }
  if (share > POINTS_OFF) await testInfo.attach(`${name}-now.png`, { body: shot, contentType: 'image/png' });
  expect.soft(share, `${name} against e2e/pictures/${name}.png`).toBeLessThanOrEqual(POINTS_OFF);
}

test('the start menu, the opening map and each main window look as the pictures kept of them', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'Imperialism' })).toBeVisible();
  await expectPicture(page, testInfo, 'start-menu');
  await startDefaultWorld(page);
  await expectPicture(page, testInfo, 'opening-map');

  const windows: [string, () => Promise<void>][] = [
    ['transport', () => page.keyboard.press('1')],
    ['city', () => page.keyboard.press('2')],
    ['trade', () => page.keyboard.press('3')],
    ['diplomacy', () => page.keyboard.press('4')],
    ['technology', () => page.getByRole('group', { name: 'Views' }).getByRole('button', { name: 'Technology', exact: true }).click()],
    ['new-game', () => chooseMenu(page, 'New game')],
    ['status', () => chooseMenu(page, 'Status')],
    ['warehouse', () => chooseMenu(page, 'Warehouse')],
  ];
  for (const [name, open] of windows) {
    await open();
    await expect(page.locator('[role="dialog"], [data-testid="city-popup"]').first()).toBeVisible();
    if (name === 'city') await expect(page.getByTestId('city-base')).toBeVisible();
    await expectPicture(page, testInfo, name);
    if (name === 'city') {
      for (const [id, building] of [['lumberMill', 'lumber-mill'], ['armoury', 'armoury'], ['shipyard', 'shipyard']]) {
        await page.getByTestId(`city-${id}`).click();
        await expect(page.getByRole('dialog').first()).toBeVisible();
        await expectPicture(page, testInfo, building);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"], [data-testid="city-popup"]')).toHaveCount(0);
  }
});
