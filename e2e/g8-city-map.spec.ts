// FR-1046 to FR-1053 (roadmap G8, G9, G10; bugs B-U13, B-U14) in the running app at 1440x900: the City's brick frame, no
// office labels, the Capitol's two halves, the University's and the Armoury's pictures, the HUD's orders buttons, no hover
// tint, and the City's art preloaded after the first input and shown only when decoded (fully painted on its first frame).
// Screenshots go to the test's output folder, or SCREENSHOT_DIR when set: g8-city-1440.png, g8-city-hover-1440.png,
// g8-city-focus-halves-1440.png, g8-city-hud-1440.png, g8-city-first-frame-1440.png, g8-city-1024.png.
import type { TestInfo } from '@playwright/test';
import sharp from 'sharp';
import { expect, startFreshSeededGame, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));
const CITY_ART = '/assets/city-development/';

async function openCity(page: Page) {
  await page.keyboard.press('c');
  const scene = page.getByTestId('city-scene');
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute('data-art-ready', 'true');
  return scene;
}

/** A point on the canvas (1536 x 1024 source px) in page px. */
async function at(page: Page, x: number, y: number) {
  const box = (await page.getByTestId('city-scene').boundingBox())!;
  return { x: box.x + (x / 1536) * box.width, y: box.y + (y / 1024) * box.height };
}

/** The scene's pixels as RGBA, from a screenshot of the scene alone. */
async function sceneShot(page: Page) {
  return page.getByTestId('city-scene').screenshot();
}

test.describe('FR-1046 to FR-1053 the City at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

  // FR-1090 (owner comment 2026-12-10): the picture areas show their name on hover and on keyboard focus, hidden otherwise
  test('FR-1090 the Trade School, Foreign Office and Railyard areas show their name on hover and focus', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    await page.mouse.move(5, 895);
    for (const id of ['tradeSchool', 'foreignOffice', 'railyard']) await expect(page.getByTestId(`city-label-${id}`)).toBeHidden();
    await page.getByTestId('city-tradeSchool').hover();
    await expect(page.getByTestId('city-label-tradeSchool')).toBeVisible();
    await expect(page.getByTestId('city-label-tradeSchool')).toHaveText('Trade School');
    await expect(page.getByTestId('city-label-foreignOffice')).toBeHidden();
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-area-label-1440.png') });
    await page.mouse.move(5, 895);
    await page.getByTestId('city-railyard').focus();
    await expect(page.getByTestId('city-label-railyard')).toBeVisible();
    await expect(page.getByTestId('city-label-tradeSchool')).toBeHidden();
  });

  test('FR-1046 FR-1047 FR-1048 FR-1049 the brick frame, no office labels, the Capitol\'s halves, the University and the Armoury clickable', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await startSeededGame(page);
    await openCity(page);
    await page.mouse.move(5, 895);
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-1440.png') });

    // FR-1046: the popup's frame and the band before the strip draw the theme's material, as the top bar does
    const frame = await page.evaluate(() => {
      const css = (sel: string) => getComputedStyle(document.querySelector(sel)!);
      const popup = css('[data-testid="city-popup"]');
      const hud = css('[data-testid="city-hud"]');
      return {
        popup: [popup.backgroundImage, popup.borderTopWidth],
        hud: [hud.backgroundImage, hud.borderLeftWidth],
        bar: css('[data-testid="topbar"]').backgroundImage,
      };
    });
    expect(frame.popup[0]).toContain('/assets/ui-kit/brick.webp');
    expect(frame.popup[1]).toBe('7px');
    expect(frame.hud).toEqual([frame.popup[0], '7px']);
    expect(frame.bar).toContain('/assets/ui-kit/brick.webp');

    // FR-1047: no office label on the scene; every visible plate names a building
    const plates = await page.getByRole('list', { name: 'Buildings' }).evaluate((list) =>
      [...list.querySelectorAll('[class*="plate"]')].filter((p) => (p as HTMLElement).offsetParent !== null && getComputedStyle(p).display !== 'none' && getComputedStyle(p).visibility !== 'hidden').map((p) => p.querySelector('[class*="name"]')!.textContent)
    );
    for (const name of ['Board of Trade', 'Trade School', 'Foreign Office', 'Capitol']) expect(plates, name).not.toContain(name);
    expect(plates).toContain('Armoury');

    // FR-1048: the Capitol's left half opens the Trade School, its right half Diplomacy (points on the facade either side of the dome)
    const left = await at(page, 364 + 100, 110);
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'), left)).toBe('Trade School');
    await page.mouse.click(left.x, left.y);
    await expect(page.getByRole('dialog', { name: 'Trade School' })).toBeVisible();
    await page.keyboard.press('Escape');
    const right = await at(page, 364 + 300, 110);
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'), right)).toBe('Foreign Office');
    await page.mouse.click(right.x, right.y);
    await expect(page.getByRole('dialog', { name: /^Diplomacy/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // FR-1049: the University's and the Armoury's pictures (away from their labels)
    for (const [x, y, hit, dialog] of [[775 + 250, 56 + 140, 'university', 'University'], [0 + 200, 62 + 130, 'armoury', /^Armou?ry/]] as const) {
      const p = await at(page, x, y);
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-hit'), p), hit).toBe(hit);
      await page.mouse.click(p.x, p.y);
      await expect(page.getByRole('dialog', { name: dialog }), hit).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog'), hit).toHaveCount(0);
    }

    // FR-1048: the keyboard reaches the halves after the Armoury; a focus outlines its half
    await page.getByTestId('city-armoury').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Trade School' })).toBeFocused();
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-focus-halves-1440.png') });
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Foreign Office' })).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('FR-1051 the pointer over a building changes no pixel of the scene; it shows the pointer cursor', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    await page.mouse.move(5, 895);
    // FR-1090: a picture area's name plate shows on hover by design (its own test); hidden here, so only a tint would differ
    await page.addStyleTag({ content: '[data-testid^="city-label-"] { visibility: hidden !important; }' });
    const before = await sceneShot(page);
    for (const [x, y] of [[757, 400], [464, 110], [664, 110], [1025, 196], [700, 900]] as const) {
      const p = await at(page, x, y);
      await page.mouse.move(p.x, p.y);
      expect(await page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, p), `${x},${y}`).toBe('pointer');
      expect((await sceneShot(page)).equals(before), `${x},${y}`).toBe(true);
    }
    const p = await at(page, 757, 400);
    await page.mouse.move(p.x, p.y);
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-hover-1440.png') });
  });

  test('FR-1050 the banner\'s screen buttons open Transport, the Board of Trade and Diplomacy; they fit the banner', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    const hud = page.getByTestId('city-hud');
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-hud-1440.png'), clip: (await hud.boundingBox())! });
    expect(await hud.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    for (const [name, dialog] of [['Transport orders', 'Transportation of Commodities'], ['Board of Trade orders', 'Board of Trade'], ['Diplomacy orders', /^Diplomacy/]] as const) {
      const button = page.getByTestId('screen-switch').getByRole('button', { name }); // FR-1406: in the banner
      await expect(button).toHaveAttribute('title', new RegExp(`^${name}: `));
      await button.click();
      await expect(page.getByRole('dialog', { name: dialog }), name).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog'), name).toHaveCount(0);
    }
  });

  test('FR-1052 FR-1053 no City picture before the first input; after it all 49 load once; the City then paints whole on its first frame', async ({ page }, testInfo) => {
    const requests: string[] = [];
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname;
      if (path.startsWith(CITY_ART)) requests.push(path);
    });
    // A new game nobody touches (FR-339's page): no City picture, however long it waits
    await startFreshSeededGame(page);
    await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    expect(requests).toEqual([]);
    // The first pointer move: the set loads, each picture once, the base first
    await page.mouse.move(700, 400);
    await expect.poll(() => new Set(requests).size, { timeout: 20000 }).toBe(49);
    expect(requests[0]).toBe(`${CITY_ART}base.png`);
    expect(requests.length).toBe(49);
    await expect
      .poll(() => page.evaluate(async (base) => {
        // Every picture is in the memory cache once decoded: a new <img> of it is complete at once
        const img = new Image();
        img.src = `${base}base.png`;
        return img.complete;
      }, CITY_ART), { timeout: 20000 })
      .toBe(true);
    await page.waitForTimeout(500);
    // Open: ready on its first frame; the base's painted grass shows (no flat paper where the base is)
    await page.keyboard.press('c');
    const scene = page.getByTestId('city-scene');
    await expect(scene).toHaveAttribute('data-art-ready', 'true', { timeout: 1000 });
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-first-frame-1440.png') });
    // The parade ground's grass between the Capitol and the University (source 760, 250 is base only): green, not paper
    const p = await at(page, 700, 300);
    const shot = await page.screenshot({ clip: { x: Math.round(p.x), y: Math.round(p.y), width: 1, height: 1 } });
    const px = (await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true })).data;
    expect(px[1], `rgb ${px[0]},${px[1]},${px[2]}`).toBeGreaterThan(px[2] + 20);
    // No picture asked for again
    expect(requests.length).toBe(49);
  });
});

test.describe('FR-1050 the City HUD at 1024x768', () => {
  test.use({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });

  test('FR-1050 the summary fits its strip with no scroll bar, the four screen buttons the banner', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    const hud = page.getByTestId('city-hud');
    await expect(page.getByTestId('screen-switch').getByRole('button')).toHaveCount(4);
    expect(await hud.evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])).toEqual([0, 0]);
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-1024.png') });
  });
});

test.describe('FR-1048 the City at 390x844 (cards under the picture, FR-963)', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

  test('FR-1048 the Capitol\'s halves are cards named Trade School and Foreign Office; no Capitol or Board of Trade card', async ({ page }, testInfo) => {
    await startSeededGame(page);
    await openCity(page);
    const list = page.getByRole('list', { name: 'Buildings' });
    for (const name of ['Trade School', 'Foreign Office']) {
      const card = list.getByRole('button', { name });
      await card.scrollIntoViewIfNeeded();
      await expect(card, name).toBeVisible();
      await expect(card, name).toContainText(name);
      const box = (await card.boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
    }
    await expect(list.getByRole('button', { name: /^(Capitol|Board of Trade)$/ })).toHaveCount(0);
    await list.getByRole('button', { name: 'Trade School' }).click();
    await expect(page.getByRole('dialog', { name: 'Trade School' })).toBeVisible();
    await page.keyboard.press('Escape');
    await list.getByRole('button', { name: 'Armoury' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: shotPath(testInfo, 'g8-city-390.png') });
  });
});
