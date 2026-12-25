// FR-1064 to FR-1066 (roadmap G7): the Warehouse at 1440x900, opened from the City, the top bar and the Capital: the City
// popups' banner flush at its top, the 21 goods in six bands by production chain with 48 px pictures, small names and
// large counts, no card and no source note; the source notes in the Diplomacy screen (the City's Foreign Office) between
// the world map and the country panes. Screenshots go to the test's output folder, or SCREENSHOT_DIR when set:
// g7-warehouse.png (the page), g7-warehouse-popup.png (the popup alone), g7-diplomacy.png and g7-goods-abroad.png.
import type { TestInfo } from '@playwright/test';
import { expect, startSeededGame, test, type Page, chooseMenu } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect.poll(() => scene.locator('img').evaluateAll((imgs) => imgs.filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
}

test.describe('FR-1064 to FR-1066 the Warehouse and the goods from abroad at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('FR-1064 FR-1065 the City\'s Warehouse: the banner, six bands, 48 px pictures, every picture loaded, no card, no note; the top bar and the Capital open the same popup', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, (game) => {
      const stock = game.nations[0].warehouse as Record<string, number>;
      Object.assign(stock, { steel: 6, armaments: 4, cannedFood: 12, clothing: 3 });
    });
    await openCity(page);
    await page.getByTestId('city-warehouse').click();
    const dialog = page.getByRole('dialog', { name: 'Warehouse' });
    await expect(dialog).toBeVisible();
    const pictures = dialog.locator('[data-testid^="stock-"] img[data-art]');
    await expect(pictures).toHaveCount(21);
    await expect.poll(() => dialog.locator('img[data-art]').evaluateAll((imgs) => imgs.filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).length)).toBe(0);
    await page.screenshot({ path: shotPath(testInfo, 'g7-warehouse.png') });
    await dialog.screenshot({ path: shotPath(testInfo, 'g7-warehouse-popup.png') });

    const banner = dialog.getByTestId('popup-banner');
    const [d, b] = [(await dialog.boundingBox())!, (await banner.boundingBox())!];
    expect(Math.abs(b.y - d.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - d.width)).toBeLessThanOrEqual(1);
    await expect(banner.getByRole('heading', { level: 2 })).toHaveText('Warehouse');
    await expect(dialog.getByRole('region')).toHaveText([/^Cotton/, /^Timber/, /^Iron Ore/, /^Grain/, /^Oil/, /^Horses/]);
    expect([...new Set(await pictures.evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().width)))]).toEqual([48]);
    // The name beside its picture, the count under the name, larger than the name
    const item = dialog.getByTestId('stock-cannedFood');
    await expect(item).toHaveText(/Canned Food\s*12/);
    const [pic, name, count] = await Promise.all(['img', '[data-part="name"]', '[data-part="count"]'].map((s) => item.locator(s).boundingBox()));
    expect(name!.x).toBeGreaterThan(pic!.x + pic!.width - 1);
    expect(count!.y).toBeGreaterThan(name!.y);
    const size = (sel: string) => item.locator(sel).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(await size('[data-part="count"]')).toBeGreaterThanOrEqual(20);
    expect(await size('[data-part="count"]')).toBeGreaterThan(await size('[data-part="name"]'));
    // Resources left of the materials, the materials left of the goods (the Metal band)
    const x = async (key: string) => (await dialog.getByTestId(`stock-${key}`).boundingBox())!.x;
    expect(await x('ironOre')).toBeLessThan(await x('steel'));
    expect(await x('steel')).toBeLessThan(await x('hardware'));
    // The whole popup fits the window: nothing scrolls at 1440x900
    expect(await dialog.getByTestId('warehouse-body').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    // No card: nothing under the banner draws a border on all four sides
    const framed = await dialog.getByTestId('warehouse-body').evaluate((body) =>
      [...body.querySelectorAll('*')].filter((el) => {
        const s = getComputedStyle(el);
        return ['top', 'right', 'bottom', 'left'].every((side) => parseFloat(s.getPropertyValue(`border-${side}-width`)) > 0 && s.getPropertyValue(`border-${side}-style`) !== 'none');
      }).length);
    expect(framed).toBe(0);
    await expect(dialog).not.toContainText(/No known local source|Cash|Labour/);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // The Help menu's Warehouse and the Capital's open the same popup; the City, over the pane, closes first
    await page.keyboard.press('Escape');
    await chooseMenu(page, 'Warehouse');
    await expect(dialog.getByTestId('popup-banner')).toBeVisible();
    await page.keyboard.press('Escape');
    await chooseMenu(page, 'Capital');
    await page.getByRole('dialog', { name: /^Capital/ }).getByRole('button', { name: 'Warehouse', exact: true }).click();
    await expect(dialog.getByTestId('popup-banner')).toBeVisible();
    await expect(dialog.getByTestId('stock-steel')).toHaveText(/Steel\s*6/);
    expect(errors).toEqual([]);
  });

  test('FR-1066 FR-1070 the Foreign Office shows the goods from abroad in the Information band, with their stock and note', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page, (game) => {
      // No Oil Drilling: Oil and Fuel have no home source; some saved Fuel
      const nation = game.nations[0];
      nation.technologies = (nation.technologies ?? []).filter((t) => t !== 'oilDrilling');
      (nation.warehouse as Record<string, number>).fuel = 3;
    });
    await openCity(page);
    await page.getByTestId('city-foreignOffice').click();
    const dialog = page.getByRole('dialog', { name: /Diplomacy/ });
    await expect(dialog).toBeVisible();
    const abroad = dialog.getByRole('region', { name: 'Goods from abroad' });
    await expect(abroad).toBeVisible();
    const fuel = abroad.getByTestId('supply-fuel');
    await expect(fuel).toContainText('Fuel');
    await expect(fuel).toContainText('3 held');
    await expect(fuel).toContainText('No known local source · ');
    await expect.poll(() => abroad.locator('img[data-art]').evaluateAll((imgs) => imgs.filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).length)).toBe(0);
    // G12 (FR-1070): the notes stand in the Information band; the country list beside the map keeps its room
    const [map, notes, list, band] = await Promise.all([
      dialog.getByRole('group', { name: 'Information map' }).boundingBox(),
      abroad.boundingBox(),
      dialog.getByRole('tablist', { name: 'Countries' }).boundingBox(),
      dialog.getByTestId('our-orders-band').boundingBox(), // FR-1109: the Information band on our side
    ]);
    expect(notes!.x).toBeGreaterThanOrEqual(map!.x + map!.width); // FR-1407: the band stands beside the map from 1440 px
    expect(notes!.y).toBeGreaterThanOrEqual(band!.y);
    expect(notes!.y + notes!.height).toBeLessThanOrEqual(band!.y + band!.height + 1);
    expect(list!.height).toBeGreaterThanOrEqual(200);
    await page.screenshot({ path: shotPath(testInfo, 'g7-diplomacy.png') });
    await abroad.screenshot({ path: shotPath(testInfo, 'g7-goods-abroad.png') });
    expect(errors).toEqual([]);
  });
});

// Review fix (FR-1066): the dialog has a fixed height and hides overflow, so "Goods from abroad" is capped and scrolls
// inside, and on a phone or in a short window the panes drop their 210 px floor: the list and the details stay inside.
// 390x640 and 1280x560 are the short windows that clipped the details before the fix (details bottom 668 and 581 px
// against dialog bottoms of 632 and 528 px).
for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 390, height: 640 }, { width: 1280, height: 560 }]) {
  test.describe(`FR-1066 the Foreign Office's panes fit at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test(`FR-1066 the tablist and the details end inside the dialog at ${viewport.width}x${viewport.height}; the notes are capped and keyboard-scrollable`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page, (game) => {
        const nation = game.nations[0];
        nation.technologies = (nation.technologies ?? []).filter((t) => t !== 'oilDrilling');
      });
      await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: /Diplomacy/ });
      await expect(dialog).toBeVisible();
      const abroad = dialog.getByRole('region', { name: 'Goods from abroad' });
      await expect(abroad).toBeVisible();
      await expect(abroad.getByTestId(/^supply-/).first()).toBeVisible();
      await expect(abroad).toHaveAttribute('tabindex', '0');
      const box = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!;
      const [d, notes, list, details] = await Promise.all([
        box(dialog), box(abroad), box(dialog.getByRole('tablist', { name: 'Countries' })), box(dialog.getByTestId('our-orders-band')),
      ]);
      for (const [name, b] of [['tablist', list], ['details', details]] as const) {
        expect(b.height, name).toBeGreaterThan(0);
        expect(b.y + b.height, name).toBeLessThanOrEqual(d.y + d.height + 1);
      }
      const fontSize = await abroad.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(notes.height).toBeLessThanOrEqual(4.5 * fontSize + 1);
      expect(errors).toEqual([]);
    });
  });
}
