// M18b Capital layout in the running app, from the seed 1 save (e2e/seededGame.ts), at 1366x768 and at 390 px wide.
// FR-565: one section open at a time, Industry first, with no vertical scroll bar in the dialog at 1366x768; the industry
// cards' buildings drawn at 40 to 48 px. FR-566: the city's labour bar stays in view above the sections; the Trade
// School trains a worker through the real buttons and the bar counts the trainee. No sideways page scroll at 390 px.
// M18c FR-572: the Capitol merged into the Trade School (five sections, was six); each training shows its cost as needed
// against held, and the figures follow the order.
// Screenshots go to the test's output folder (testInfo.outputPath), or SCREENSHOT_DIR when set.
import type { TestInfo } from '@playwright/test';
import { expect, startSeededGame, test, type Locator, type Page, chooseMenu } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));
// Re-recorded by M18c FR-572: old ['Industry', 'Trade School', 'Capitol', 'Transport', 'University', 'Shipyard']
const SECTIONS = ['Industry', 'Trade School', 'Transport', 'University', 'Shipyard'];

async function expectNoSidewaysScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

/** The element and every scrolling box inside it that has more content than room: none expected. */
async function scrollingBoxes(where: Locator) {
  return where.evaluate((root) =>
    [root, ...root.querySelectorAll('*')]
      .filter((el) => {
        const style = getComputedStyle(el);
        return ['auto', 'scroll'].includes(style.overflowY) && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0;
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}: ${el.scrollHeight} > ${el.clientHeight}`)
  );
}

async function openCapital(page: Page) {
  // The Trade School takes $100 and 1 paper per untrained worker
  await startSeededGame(page, (game) => {
    game.nations[0].warehouse.paper = 2;
  });
  await chooseMenu(page, 'Capital');
  const capital = page.getByRole('dialog', { name: /^Capital/ });
  await expect(capital).toBeVisible();
  return capital;
}

const sectionButton = (capital: Locator, name: string) => capital.getByRole('navigation', { name: 'Capital sections' }).getByRole('button', { name, exact: true });

async function trainInTradeSchool(page: Page, capital: Locator) {
  const bar = capital.getByTestId('labour-panel');
  await expect(bar.getByTestId('grade-untrained')).not.toContainText('in training');
  await sectionButton(capital, 'Trade School').click();
  await expect(sectionButton(capital, 'Trade School')).toHaveAttribute('aria-expanded', 'true');
  await expect(sectionButton(capital, 'Industry')).toHaveAttribute('aria-expanded', 'false');
  await expect(capital.getByRole('main', { name: 'Industry' })).toBeHidden();
  const cash = page.getByTestId('topbar-cash');
  await expect(cash).toContainText('$10,000');
  // FR-1561: credit is open from the start, so a cost reads against the buying power (was the treasury)
  // FR-572: the training's costs, needed against held, and the migrants in the same section
  const untrained = capital.getByTestId('school-untrained');
  await expect(untrained.getByRole('listitem')).toHaveText(['Cash: $100 needed, $10,200 buying power', 'Paper: 1 needed, 2 in warehouse']);
  await expect(capital.getByTestId('school-trained').getByRole('listitem')).toHaveText(['Cash: $1,000 needed, $10,200 buying power', 'Paper: 2 needed, 2 in warehouse']);
  await expect(capital.getByTestId('school-migrant').getByRole('button', { name: 'Recruit a migrant' })).toBeVisible();
  await capital.getByRole('button', { name: 'Train an untrained worker' }).click();
  await expect(bar.getByTestId('grade-untrained')).toContainText('1 in training');
  await expect(cash).toContainText('$9,900');
  await expect(untrained.getByRole('listitem')).toHaveText(['Cash: $100 needed, $10,100 buying power', 'Paper: 1 needed, 1 in warehouse']);
  // One paper left: Trained → Expert is short of paper, marked so
  const trainedPaper = capital.getByTestId('school-trained').getByTestId('cost-paper');
  await expect(trainedPaper).toHaveAttribute('data-missing', 'true');
  await expect(trainedPaper).toHaveText('✗ Paper: 2 needed, 1 in warehouse (short)');
  await expect(bar).toBeInViewport();
}

test.describe('M18b Capital at 1366x768', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('FR-565 FR-566 at 1366x768 Industry opens first and fits; the labour bar and the section buttons are in view; the Trade School trains a worker', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    const capital = await openCapital(page);
    const nav = capital.getByRole('navigation', { name: 'Capital sections' });
    await expect(nav.getByRole('button')).toHaveText(SECTIONS);
    for (const name of SECTIONS) {
      await expect(sectionButton(capital, name), name).toBeInViewport({ ratio: 1 });
      await expect(sectionButton(capital, name), name).toHaveAttribute('aria-expanded', name === 'Industry' ? 'true' : 'false');
    }
    const industry = capital.getByRole('main', { name: 'Industry' });
    await expect(industry).toBeVisible();
    await expect(capital.getByTestId(/^building-/)).toHaveCount(7);
    // FR-565: no vertical scroll bar anywhere in the dialog with Industry open; the last card wholly in view
    expect(await scrollingBoxes(capital)).toEqual([]);
    await expect(capital.getByTestId('building-clothingFactory')).toBeInViewport({ ratio: 1 });
    // FR-565: the cards' buildings drawn larger, 40 to 48 px
    const pictures = await capital.locator('section[data-testid^="building-"] > header img').evaluateAll((imgs) => imgs.map((img) => img.getBoundingClientRect().height));
    expect(pictures).toHaveLength(7);
    for (const size of pictures) {
      expect(size).toBeGreaterThanOrEqual(40);
      expect(size).toBeLessThanOrEqual(48);
    }
    // FR-566: the bar above the sections, the city's HUD, wholly in view
    const bar = capital.getByTestId('labour-panel');
    await expect(bar).toBeInViewport({ ratio: 1 });
    await expect(bar.getByTestId('labour')).toHaveText(/^Labour\s*\d+ total, \d+ committed, \d+ free$/);
    await expect(bar.getByTestId('food')).toHaveText(/^Food\s*\d+ of \d+ fed/);
    for (const grade of ['untrained', 'trained', 'expert']) await expect(bar.getByTestId(`grade-${grade}`)).toBeVisible();
    const below = async (upper: Locator, lower: Locator) => (await upper.boundingBox())!.y + (await upper.boundingBox())!.height <= (await lower.boundingBox())!.y + 0.5;
    expect(await below(bar, nav)).toBe(true);
    await page.screenshot({ path: shotPath(testInfo, 'm18b-capital-1366x768.png') });

    // Every section opens alone, below the bar, with no scroll bar
    for (const name of SECTIONS) {
      await sectionButton(capital, name).click();
      const panel = capital.locator(`[id="${await sectionButton(capital, name).getAttribute('aria-controls')}"]`);
      await expect(panel, name).toBeVisible();
      await expect(nav.locator('[aria-expanded="true"]'), name).toHaveText([name]);
      await expect(bar, name).toBeInViewport({ ratio: 1 });
      expect(await below(bar, panel), name).toBe(true);
      expect(await scrollingBoxes(capital), name).toEqual([]);
    }
    await sectionButton(capital, 'Industry').click();
    await trainInTradeSchool(page, capital);
    expect(await scrollingBoxes(capital)).toEqual([]);
    await page.screenshot({ path: shotPath(testInfo, 'm18b-capital-trade-school-1366x768.png') });
    await expectNoSidewaysScroll(page);
    expect(errors).toEqual([]);
  });
});

test.describe('M18b Capital at 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('FR-565 FR-566 at 390 px the section buttons wrap inside the window and the Trade School trains a worker', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    const capital = await openCapital(page);
    await expect(capital.getByRole('button', { name: 'Close capital' })).toBeInViewport();
    for (const name of SECTIONS) {
      const box = (await sectionButton(capital, name).boundingBox())!;
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, name).toBeLessThanOrEqual(390);
    }
    await expectNoSidewaysScroll(page);
    await trainInTradeSchool(page, capital);
    await expectNoSidewaysScroll(page);
    await page.screenshot({ path: shotPath(testInfo, 'm18b-capital-390x844.png') });
    expect(errors).toEqual([]);
  });
});

// FR-959 to FR-963 (handoff of 2026-12-07): the City draws the development set, each building at its size, with its label
// on its layer. In the running app, at the owner's two window sizes: every picture loads, no two labels overlap and each
// stays on the scene; a click on a building's picture opens it. Screenshots: city-dev-start-* (a new game) and
// city-dev-max-* (every building at its top size).
async function openCityScene(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
  // FR-1053: shown once its pictures are decoded
  await expect(scene).toHaveAttribute('data-art-ready', 'true');
  return scene;
}

// Re-recorded by FR-1076 (roadmap G11): the labels are compared with each other; a picture area (the Capitol's halves, the
// train) is its clipped outline, not its box, so instead each label's centre must reach the label itself (above the areas)
async function labelOverlaps(page: Page) {
  return page.getByRole('list', { name: 'Buildings' }).evaluate((list) => {
    const scene = list.parentElement!.getBoundingClientRect();
    const all = [...list.querySelectorAll('button')].map((b) => ({ b, id: b.dataset.testid!, r: b.getBoundingClientRect(), area: b.closest('[data-area]') !== null }));
    const out: string[] = [];
    for (const { id, r } of all) if (r.left < scene.left - 1 || r.right > scene.right + 1 || r.top < scene.top - 1 || r.bottom > scene.bottom + 1) out.push(`${id} off the scene`);
    const boxes = all.filter((x) => !x.area);
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) out.push(`${a.id} x ${b.id}`);
    }
    for (const { b, id, r } of boxes) {
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button');
      if (top !== b) out.push(`${id} under ${top?.dataset.testid ?? 'nothing'}`);
    }
    return out;
  });
}

/** Every mill and factory, the refinery and the Power Plant at their ladder's top (FR-959), after Oil Drilling. */
function everyBuildingAtTop(game: Parameters<NonNullable<Parameters<typeof startSeededGame>[1]>>[0]) {
  const nation = game.nations[0];
  nation.technologies = [...(nation.technologies ?? []), 'oilDrilling'];
  if (game.technologyState) game.technologyState.oilDrillingTechUnlocked = true;
  const top = { steelMill: 24, lumberMill: 24, textileMill: 24, refinery: 24, metalWorks: 12, furnitureFactory: 12, clothingFactory: 12 } as const;
  for (const [b, capacity] of Object.entries(top)) {
    const building = nation.industry.buildings[b as keyof typeof top] ?? { capacity: 0, pendingCapacity: 0, orders: {} };
    nation.industry.buildings[b as keyof typeof top] = { ...building, capacity, pendingCapacity: 0 };
  }
  nation.industry.powerPlant = { capacity: 12, pendingCapacity: 0, fuel: 0 };
}

for (const [width, height] of [[1280, 720], [1920, 1080]] as const) {
  test.describe(`FR-961 the City at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test(`FR-959 FR-961 FR-962 at ${width}x${height} a new game's City: the pictures load, no label overlaps another, a picture opens its building`, async ({ page }, testInfo) => {
      await startSeededGame(page);
      const scene = await openCityScene(page);
      expect(await labelOverlaps(page)).toEqual([]);
      await expect(scene.locator('img[data-layer="steel-mill"]')).toHaveAttribute('data-level', '1');
      await expect(scene.locator('img[data-layer="refinery"]')).toHaveCount(0);
      await page.screenshot({ path: shotPath(testInfo, `city-dev-start-${width}.png`) });
      // The steel mill's furnace, away from its label: the top of the picture is its click area
      const box = (await scene.boundingBox())!;
      const at = { x: box.x + (757 / 1536) * box.width, y: box.y + (400 / 1024) * box.height };
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-hit'), at)).toBe('steelMill');
      await page.mouse.click(at.x, at.y);
      await expect(page.getByRole('dialog', { name: 'Steel mill' })).toBeVisible();
      // The popup takes the focus and gives it back to the label, the accessible control, when it closes
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByTestId('city-steelMill')).toBeFocused();
    });

    test(`FR-959 FR-961 at ${width}x${height} every building at its top size draws its largest picture; no label overlaps another`, async ({ page }, testInfo) => {
      await startSeededGame(page, everyBuildingAtTop);
      const scene = await openCityScene(page);
      expect(await labelOverlaps(page)).toEqual([]);
      const levels = await scene.locator('img[data-layer]').evaluateAll((imgs) => Object.fromEntries(imgs.map((i) => [i.getAttribute('data-layer'), i.getAttribute('data-level')])));
      expect(levels).toEqual({
        capitol: '1', army: '1', 'training-campus': '1', farm: '4', station: '2', 'lumber-mill': '4', 'steel-mill': '4', 'textile-mill': '4', refinery: '4',
        'furniture-factory': '4', 'metal-works': '4', 'clothing-factory': '4', 'power-plant': '4', shipyard: '2', warehouse: '4', 'incoming-train': '1',
      });
      await page.screenshot({ path: shotPath(testInfo, `city-dev-max-${width}.png`) });
    });
  });
}

// FR-980 FR-981 (owner 2026-12-08: "our goal is to keep the city in such a way there are no gaps between HUD and city. city
// can be a popup ... maximize the popup size to be as large as possible but at the same time make sure its always same
// ratio"): the City is a popup under the top bar, the scene exactly 3:2 with the HUD strip flush against it, as large as the
// area allows along its limiting side (12 px margins). Screenshots: city-popup-<width>.png.
type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };

async function cityBoxes(page: Page) {
  return page.evaluate(() => {
    const box = (sel: string): Box => {
      const r = document.querySelector(sel)!.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    return {
      bar: box('[data-testid="topbar"]'),
      area: box('[data-testid="city-view"]'),
      popup: box('[data-testid="city-popup"]'),
      title: box('[data-testid="city-popup"] > header'),
      scene: box('[data-testid="city-scene"]'),
      hud: box('[data-testid="city-hud"]'),
    };
  });
}

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080], [1024, 768]] as const) {
  test.describe(`FR-980 the City popup at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test(`FR-980 FR-981 at ${width}x${height} the scene is 3:2, the HUD strip touches it, the popup fills the area along its limiting side; no label overlaps`, async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page);
      await openCityScene(page);
      const { bar, area, popup, title, scene, hud } = await cityBoxes(page);
      // The area is everything under the top bar
      expect(area.top).toBeCloseTo(bar.bottom, 0);
      expect([area.left, area.right, area.bottom]).toEqual([0, width, height]);
      // FR-1408: the title, the strip, the frame and the margins are drawn 1.2 times as large from 1600 x 860
      const zoom = width >= 1600 ? 1.2 : 1;
      expect(title.height).toBeCloseTo(48 * zoom, 0);
      // Exactly 3:2
      expect(Math.abs(scene.width / scene.height - 1.5)).toBeLessThanOrEqual(0.01);
      // The strip at the scene's right edge, as tall as it: no gap
      expect(Math.abs(hud.left - scene.right)).toBeLessThanOrEqual(1);
      expect(Math.abs(hud.top - scene.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(hud.height - scene.height)).toBeLessThanOrEqual(1);
      // Nothing else in the popup: its border (FR-1046: the 7 px brick frame), the title bar, the scene and the strip
      expect(Math.abs(popup.width - (scene.width + hud.width + 14 * zoom))).toBeLessThanOrEqual(1);
      expect(Math.abs(popup.height - (title.height + scene.height + 14 * zoom))).toBeLessThanOrEqual(1);
      expect(Math.abs(title.bottom - scene.top)).toBeLessThanOrEqual(1);
      // Inside the area with its 12 px margins, and as large as it allows along one side
      expect(popup.left).toBeGreaterThanOrEqual(area.left + 11.5);
      expect(popup.right).toBeLessThanOrEqual(area.right - 11.5);
      expect(popup.top).toBeGreaterThanOrEqual(area.top + 11.5);
      expect(popup.bottom).toBeLessThanOrEqual(area.bottom - 11.5);
      expect(Math.min(area.width - popup.width, area.height - popup.height)).toBeLessThanOrEqual(24 * zoom + 1);
      expect(await labelOverlaps(page)).toEqual([]);
      // The strip shows its icons and numbers whole, with no scroll bar
      expect(await scrollingBoxes(page.getByTestId('city-hud'))).toEqual([]);
      await page.screenshot({ path: shotPath(testInfo, `city-popup-${width}.png`) });
      expect(errors).toEqual([]);
    });
  });
}

test.describe('FR-980 FR-981 the City popup at 1280x720: its keys, its focus and the ways to the screens the HUD buttons opened', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('FR-980 the × ("Back to map"), Escape and "c" close it and the focus comes back; FR-1050 the HUD\'s orders buttons, the Foreign Office, the Railyard and the top bar open their screens', async ({ page }) => {
    await startSeededGame(page);
    const cityButton = page.locator('[data-tutorial="city"]');
    const popup = page.getByTestId('city-popup');
    // Opened by the map's City button: the focus enters on the ×, and goes back to the button on close
    await cityButton.click();
    await expect(popup).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to map' })).toBeFocused();
    await page.getByRole('button', { name: 'Back to map' }).click();
    await expect(popup).toHaveCount(0);
    await expect(cityButton).toBeFocused();
    await page.keyboard.press('c');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await page.keyboard.press('c');
    await expect(popup).toBeVisible();
    await page.keyboard.press('c');
    await expect(popup).toHaveCount(0);

    // Re-recorded by FR-1050: the HUD's three orders buttons, then the Foreign Office (the Capitol's right half) and the
    // Railyard
    await page.keyboard.press('c');
    const hud = page.getByTestId('city-hud');
    const screensOf = page.getByTestId('screen-switch');
    await expect(screensOf.getByRole('button')).toHaveCount(4); // FR-1406: in the banner, City among them, marked as the current one
    await expect(hud.getByRole('img', { name: 'Livestock or fish' })).toBeVisible();
    const screens: [() => ReturnType<Page['getByTestId']>, string | RegExp, string][] = [
      [() => screensOf.getByRole('button', { name: 'Transport orders' }), 'Transportation of Commodities', 'transport'],
      [() => screensOf.getByRole('button', { name: 'Board of Trade orders' }), 'Board of Trade', 'board'],
      [() => screensOf.getByRole('button', { name: 'Diplomacy orders' }), /^Diplomacy/, 'diplomacy'],
      [() => page.getByTestId('city-foreignOffice'), /^Diplomacy/, 'foreign office'],
      [() => page.getByTestId('city-railyard'), 'Railyard', 'railyard'],
      // FR-1075 (G11): the station is the Transport Office
      [() => page.getByTestId('city-transportOffice'), 'Transportation of Commodities', 'transport office'],
    ];
    for (const [control, dialog, label] of screens) {
      await control().click();
      await expect(page.getByRole('dialog', { name: dialog }), label).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog'), label).toHaveCount(0);
      await expect(popup, label).toBeVisible();
    }
    // FR-1402: the keys 1 to 4 open the four screens from the City too
    await page.keyboard.press('1');
    await expect(page.getByRole('dialog', { name: 'Transportation of Commodities' })).toBeVisible();
  });
});
