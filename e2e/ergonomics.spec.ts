// NR-046 (roadmap S1): the measured checks of docs/test-plan.md section 2, on the world a player really gets, as DRAWN in the
// browser. Each test carries its number there (E1, ...) and prints what it measured. E5 waits for a count in the original
// (test plan section 4); E6 and E7 are measured without a browser (tests/engine/naturalWorld.test.ts).
import { workSites } from '../src/app/engine/orders/workSites';
import { WorkerType } from '../src/app/types/Workers';
import { civilianOf, FIRST_VISIT, PLAN_VIEWPORT, savedGame, startDefaultWorld, tileAt, US } from './defaultWorld';
import { chooseMenu, expect, test, type Page } from './seededGame';

test.use({ viewport: PLAN_VIEWPORT, storageState: FIRST_VISIT });
test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  await startDefaultWorld(page);
});

/** The man fills rows 20 to 236 of his 256 px picture. */
const MAN = 0.84;
const ourCapital = (page: Page) => page.locator('[data-testid="tile"][data-terrain="capital"]').filter({ has: page.getByTestId('worker-stack') });

test('E1 E8 the opening view: tiles of 60 px or more, our capital in view, the side panel 0.15 to 0.20 of the window', async ({ page }) => {
  const capital = ourCapital(page);
  await expect(capital).toHaveCount(1);
  await expect(capital).toBeInViewport({ ratio: 1 });
  const tile = (await capital.boundingBox())!;
  const panel = (await page.locator('.hud-container').boundingBox())!;
  const share = panel.width / PLAN_VIEWPORT.width;
  console.log(`E1 tile ${tile.width.toFixed(1)} px; E8 side panel ${share.toFixed(3)} of the window`);
  expect(tile.width).toBeGreaterThanOrEqual(60);
  expect(tile.x + tile.width).toBeLessThanOrEqual(panel.x);
  expect(share).toBeGreaterThanOrEqual(0.15);
  expect(share).toBeLessThanOrEqual(0.2);
});

test('E2 a worker is 0.55 to 0.70 of a tile tall at every zoom from the opening view inward', async ({ page }) => {
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  for (let steps = 1; ; steps++) {
    const ratio = await ourCapital(page).getByTestId('worker-stack').locator('img').first().evaluate((img, man) => {
      const box = img.getBoundingClientRect();
      return (Math.min(box.width, box.height) * man) / img.closest('[data-testid="tile"]')!.getBoundingClientRect().height;
    }, MAN);
    const zoom = await page.getByTestId('map-viewport').getAttribute('data-zoom');
    console.log(`E2 zoom ${zoom}: ${ratio.toFixed(2)} of a tile`);
    expect(ratio, `zoom ${zoom}`).toBeGreaterThanOrEqual(0.55);
    expect(ratio, `zoom ${zoom}`).toBeLessThanOrEqual(0.7);
    if (await zoomIn.isDisabled()) {
      expect(steps, 'zoom steps measured').toBeGreaterThan(1);
      return;
    }
    await zoomIn.click();
    await expect(page.getByTestId('map-viewport')).not.toHaveAttribute('data-zoom', zoom!);
  }
});

test('E3 a click on 24 x 24 px or more picks the worker in the opening view', async ({ page }) => {
  // Asked of the page point by point, so a mark lying over the worker, or a picture that takes no click, shows
  const area = await ourCapital(page).evaluate((tile) => {
    const box = tile.getBoundingClientRect();
    const hits: [number, number][] = [];
    for (let y = box.top - box.height / 4; y < box.bottom + box.height / 4; y++)
      for (let x = box.left - box.width / 4; x < box.right + box.width / 4; x++)
        if (document.elementFromPoint(x, y)?.closest('[data-testid="worker-stack"]')) hits.push([x, y]);
    const size = (at: 0 | 1) => Math.max(...hits.map((h) => h[at])) - Math.min(...hits.map((h) => h[at])) + 1;
    return hits.length === 0 ? { width: 0, height: 0, px: 0 } : { width: size(0), height: size(1), px: hits.length };
  });
  console.log(`E3 worker click area ${area.width} x ${area.height}, ${area.px} px`);
  expect(area.width).toBeGreaterThanOrEqual(24);
  expect(area.height).toBeGreaterThanOrEqual(24);
  expect(area.px).toBeGreaterThanOrEqual(24 * 24);
});

test('E4 the rivers with their banks are 0.10 to 0.18 of a tile wide', async ({ page }) => {
  // The mean width of a river is the area of its earth, banks and water, over its length: half the water's outline
  const widths = await page.getByTestId('river').evaluateAll((rivers) => {
    const outline = (path: SVGPathElement) => {
      const length = path.getTotalLength();
      const points = Array.from({ length: Math.ceil(length) }, (_, i) => path.getPointAtLength(i));
      const twice = points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].y - points[(i + 1) % points.length].x * p.y, 0);
      return { length, area: Math.abs(twice) / 2 };
    };
    return rivers.map((river) => {
      const part = (id: string) => outline(river.querySelector<SVGPathElement>(`[data-testid="${id}"]`)!);
      return part('river-earth').area / (part('river-body').length / 2);
    });
  });
  const tile = await ourCapital(page).evaluate((el) => (el as HTMLElement).offsetWidth);
  const shares = widths.map((w) => w / tile).sort((a, b) => a - b);
  const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
  console.log(`E4 ${shares.length} rivers: ${shares[0].toFixed(3)} to ${shares.at(-1)!.toFixed(3)} of a tile, mean ${mean.toFixed(3)}`);
  expect(shares.length).toBeGreaterThan(10);
  expect(shares[0]).toBeGreaterThanOrEqual(0.1);
  expect(shares.at(-1)!).toBeLessThanOrEqual(0.18);
});

const SCREENS = [
  { pane: 'Transportation of Commodities', button: 'Transport orders', dialog: 'Transportation of Commodities' },
  { pane: 'City', button: 'City', dialog: undefined },
  { pane: 'Open Market', button: 'Board of Trade orders', dialog: 'Board of Trade' },
  { pane: 'Diplomacy', button: 'Diplomacy orders', dialog: 'Diplomacy' },
] as const;

test('E9 one click from the map to each main screen, and from each to each other', async ({ page }) => {
  const shown = (s: (typeof SCREENS)[number]) => (s.dialog ? page.getByRole('dialog', { name: s.dialog }) : page.getByTestId('city-popup'));
  for (const from of SCREENS) {
    for (const to of SCREENS) {
      if (to === from) continue;
      await page.getByTestId('pane-screens').getByRole('button', { name: from.pane, exact: true }).click();
      await expect(shown(from)).toBeVisible();
      await shown(from).getByRole('group', { name: 'Screens' }).getByRole('button', { name: to.button, exact: true }).click();
      await expect(shown(to), `${from.pane} to ${to.pane}`).toBeVisible();
      await expect(shown(to).getByRole('group', { name: 'Screens' }).locator('[aria-current="page"]')).toHaveAccessibleName(to.button);
      // Back to the map: a screen opened from the City may leave the City open under it
      while (await page.locator('[data-testid="dialog-backdrop"], [data-testid="city-popup"]').count()) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(50);
      }
    }
  }
});

test('E10 no key pressed with a window open ends the turn', async ({ page }) => {
  const press = async (window: string) => {
    for (const key of ['n', 'N']) await page.keyboard.press(key);
    await page.waitForTimeout(100);
    await expect(page.getByTestId('turn-indicator'), window).toHaveAttribute('data-turn', '1');
  };
  const closeAll = async () => {
    while (await page.locator('[role="dialog"], [data-testid="city-popup"]').count()) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(50);
    }
  };
  for (const s of SCREENS) {
    await page.getByTestId('pane-screens').getByRole('button', { name: s.pane, exact: true }).click();
    await press(s.pane);
    await closeAll();
  }
  await page.getByRole('group', { name: 'Views' }).getByRole('button', { name: 'Technology', exact: true }).click();
  await press('Technology');
  await closeAll();
  // Every entry of the Game and Help menus, whichever they are
  let opened = 0;
  for (const menu of ['Game', 'Help']) {
    const button = page.getByRole('group', { name: 'Views' }).getByRole('button', { name: menu, exact: true });
    await button.click();
    // An entry with nothing to show this turn (Advice) opens no window
    const entries = await page.locator('[role="menuitem"]:not([aria-disabled="true"])').allInnerTexts();
    await press(`${menu} menu`);
    await page.keyboard.press('Escape');
    for (const entry of entries.map((e) => e.trim()).filter((e) => e !== 'Tutorial')) {
      await chooseMenu(page, entry);
      await expect(page.getByRole('dialog').first(), entry).toBeVisible();
      await press(entry);
      await closeAll();
      opened++;
    }
  }
  console.log(`E10 ${opened} menu windows, Technology and the four screens`);
  // The key itself works on the map, so the presses above were real
  await page.keyboard.press('n');
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2', { timeout: 15_000 });
});

test('E11 a civilian waiting for orders is selected as the game opens, after an order, after End Turn and with Reports open', async ({ page }) => {
  // The order's tile and the selected civilian's, as the map shows them: never a click to find the next one
  const orders = page.getByTestId('civilian-orders');
  const name = () => orders.getByRole('heading', { level: 3 }).innerText();
  await expect(orders).toBeVisible();
  const told: string[] = [];
  for (let i = 0; i < 2; i++) {
    const type = (await name()).toLowerCase() as WorkerType;
    told.push(type);
    const game = await savedGame(page);
    const site = workSites(game, US, civilianOf(game, type).id).flatMap((g) => g.tileIds)[0];
    await tileAt(page, site).click();
    await expect.poll(name).not.toMatch(new RegExp(type, 'i'));
    await expect(orders.getByTestId('civilian-state')).toHaveText('Ready for orders');
  }
  console.log(`E11 ordered in turn: ${told.join(', ')}, then ${await name()}`);
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2', { timeout: 15_000 });
  await expect(orders.getByTestId('civilian-state')).toHaveText('Ready for orders');
  await expect(page.locator('[data-testid="tile"][data-selected="true"]')).toBeInViewport({ ratio: 1 });
  // Reports stays on its news; Orders then has the next one
  await page.getByTestId('hud-tab-help').click();
  await page.keyboard.press('Escape');
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '3', { timeout: 15_000 });
  await expect(page.getByTestId('news-panel')).toBeVisible();
  await page.getByTestId('hud-tab-orders').click();
  await expect(orders.getByTestId('civilian-state')).toHaveText('Ready for orders');
});

test('E12 no level marks on the map with nothing selected', async ({ page }) => {
  // A mark that is only read out is 1 px, before the map's zoom, with its text cut off (FR-1412)
  const drawn = await page.getByTestId('level-badge').evaluateAll((marks) => marks.filter((m) => {
    const el = m as HTMLElement;
    return el.offsetWidth > 1 || el.offsetHeight > 1 || getComputedStyle(el).overflow !== 'hidden';
  }).length);
  expect(await page.getByTestId('level-badge').count(), 'improved tiles, whose level is only read out').toBeGreaterThan(0);
  expect(drawn).toBe(0);
});

/** Every click the page receives, counted by the page itself. */
async function clicksOf(page: Page, order: () => Promise<void>): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { clicks: number; counting?: boolean };
    w.clicks = 0;
    if (!w.counting) window.addEventListener('pointerdown', () => { w.clicks++; }, true);
    w.counting = true;
  });
  await order();
  return page.evaluate(() => (window as unknown as { clicks: number }).clicks);
}

// The ceilings are today's counts from the map with nothing open. An added question, tab or window makes the order miss the
// save or raises the count. Lower a ceiling with the change that saves a click.
test('E13 the clicks of the common orders', async ({ page }) => {
  const pane = (name: string) => page.getByTestId('pane-screens').getByRole('button', { name, exact: true });
  const close = async () => {
    while (await page.locator('[role="dialog"], [data-testid="city-popup"]').count()) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(50);
    }
  };
  const counted: Record<string, number> = {};

  const start = await savedGame(page);
  const farmer = civilianOf(start, WorkerType.Farmer);
  const sites = workSites(start, US, farmer.id).flatMap((g) => g.tileIds);
  const view = (await page.getByTestId('map-scroll').boundingBox())!;
  let site: string | undefined;
  for (const id of sites) {
    const box = (await tileAt(page, id).boundingBox())!;
    if (box.x > view.x && box.y > view.y && box.x + box.width < view.x + view.width && box.y + box.height < view.y + view.height) { site = id; break; }
  }
  expect(site, 'a tile the farmer can work in the opening view').toBeDefined();
  counted['Set a farmer to work'] = await clicksOf(page, async () => {
    await page.getByTestId('civilian-chooser').getByRole('button', { name: /^Farmer/ }).click();
    await tileAt(page, site!).click();
  });
  await expect.poll(async () => civilianOf(await savedGame(page), WorkerType.Farmer).assignedTileId).toBe(site);

  counted['Make lumber'] = await clicksOf(page, async () => {
    await pane('City').click();
    await page.getByTestId('city-lumberMill').click();
    await page.getByRole('dialog', { name: 'Lumber mill' }).getByRole('slider', { name: 'Lumber amount' }).click();
  });
  await close();

  counted['Bid for a commodity'] = await clicksOf(page, async () => {
    await pane('Open Market').click();
    await page.getByRole('dialog', { name: 'Board of Trade' }).getByRole('button', { name: 'Buy Steel', exact: true }).click();
  });
  await expect.poll(async () => (await savedGame(page)).market!.orders[US]?.buy.steel).toBe(1);
  await close();

  counted['Open a consulate'] = await clicksOf(page, async () => {
    await pane('Diplomacy').click();
    const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
    await diplomacy.getByTestId('screen-tab-overtures').click();
    await diplomacy.getByRole('group', { name: /map$/ }).getByText('Pellis', { exact: true }).click();
    await diplomacy.getByTestId('action-Consulate').click();
  });
  await close();

  counted['End the turn'] = await clicksOf(page, () => page.getByTestId('end-turn').click());
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2', { timeout: 15_000 });
  const after = await savedGame(page);
  expect(Object.values(after.diplomacy).some((d) => d.consulates.includes(US)), 'the consulate').toBe(true);
  expect(after.nations.find((n) => n.id === US)!.warehouse.lumber, 'the lumber').toBeGreaterThan(start.nations.find((n) => n.id === US)!.warehouse.lumber ?? 0);

  console.log(`E13 clicks: ${JSON.stringify(counted)}`);
  expect(counted).toEqual({ 'Set a farmer to work': 2, 'Make lumber': 3, 'Bid for a commodity': 2, 'Open a consulate': 4, 'End the turn': 1 });
});
