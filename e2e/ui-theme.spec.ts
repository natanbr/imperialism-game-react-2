import { test, expect, Page, startFreshSeededGame } from './seededGame';

// FR-965 to FR-971: the interface themes of the UI kit (Q-17). Brick and parchment by default; the About dialog's
// Interface choice switches to any of the four, kept in this browser across a reload; the top bar is the theme's material
// frame and still fits 1280 px; a dialog's title stands on the ribbon in EB Garamond, its close button 44 px.

/** Each theme's frame colour (tokens.css --chrome-frame), as the browser reports the top bar's background colour. */
const FRAME: Record<string, string> = {
  brick: 'rgb(140, 76, 62)',
  walnut: 'rgb(75, 54, 42)',
  slate: 'rgb(63, 71, 74)',
  limestone: 'rgb(176, 171, 148)',
};

const openAbout = async (page: Page) => {
  await page.getByRole('button', { name: /About/ }).click();
  const about = page.getByRole('dialog', { name: 'About' });
  await expect(about).toBeVisible();
  return about;
};

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-965 FR-969 FR-970 FR-971 a new game shows Brick and parchment: the top bar is its frame and fits 1280 px, only its texture loads', async ({ page }) => {
  const textures: string[] = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/assets/ui-kit/')) textures.push(path);
  });
  await startFreshSeededGame(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'brick');
  const bar = page.getByTestId('topbar');
  await expect(bar).toHaveCSS('background-color', FRAME.brick);
  await expect(bar).toHaveCSS('color', 'rgb(255, 242, 213)');

  // FR-465 FR-467: one 40 px row, nothing cut or overflowing, the status blocks clear of the buttons, Advance Turn in view
  const fit = await bar.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    scroll: el.scrollWidth - el.clientWidth,
    page: document.documentElement.scrollWidth,
  }));
  expect(fit).toEqual({ height: 40, scroll: 0, page: 1280 });
  const status = (await page.getByTestId('topbar-status').boundingBox())!;
  const actions = (await page.getByTestId('topbar-actions').boundingBox())!;
  expect(status.x + status.width).toBeLessThanOrEqual(actions.x);
  const advance = (await page.getByRole('button', { name: /Advance Turn/ }).boundingBox())!;
  expect(advance.x + advance.width).toBeLessThanOrEqual(1280);
  for (const id of ['topbar-turn', 'topbar-cash']) {
    const overflow = await page.getByTestId(id).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, id).toBeLessThanOrEqual(0);
  }

  // FR-967: Source Sans 3 for the text, tabular lining figures for the quantities
  const type = await page.evaluate(() => ({
    family: getComputedStyle(document.body).fontFamily,
    numbers: getComputedStyle(document.body).fontVariantNumeric,
  }));
  expect(type.family).toMatch(/Source[ _]Sans[ _]3/);
  expect(type.numbers).toBe('lining-nums tabular-nums');

  await page.waitForLoadState('networkidle');
  expect([...new Set(textures)]).toEqual(['/assets/ui-kit/brick.webp']);
});

test('FR-970 a dialog: its title on the ribbon in EB Garamond, the 44 px close button keeps its name, the paper inside is opaque', async ({ page }) => {
  await startFreshSeededGame(page);
  const about = await openAbout(page);
  const title = about.locator('h2[id]');
  await expect(title).toHaveText('About');
  expect(await title.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/EB[ _]Garamond/);
  // FR-1300: the ribbon is the card's banner, flush at the dialog's top, the title on it
  await expect(about.getByTestId('popup-banner')).toHaveCSS('background-color', 'rgb(77, 52, 41)');
  const close = about.getByRole('button', { name: 'Close about' });
  const box = (await close.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  // The material lies only in the frame, drawn outside the box; the dialog's paper inside is the theme's opaque paper
  const frame = await about.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.borderImageSource, s.borderImageOutset, s.borderTopWidth, s.backgroundColor];
  });
  expect(frame[0]).toMatch(/^url\(".*\/assets\/ui-kit\/brick\.webp"\)$/);
  expect(frame.slice(1)).toEqual(['7px', '0px', 'rgb(247, 239, 220)']);
  // Inside the 1280 x 720 window
  const dialog = (await about.boundingBox())!;
  expect(dialog.y).toBeGreaterThanOrEqual(0);
  expect(dialog.y + dialog.height).toBeLessThanOrEqual(720);
  await page.keyboard.press('Escape');
  await expect(about).toHaveCount(0);
});

for (const theme of ['walnut', 'slate', 'limestone', 'brick']) {
  test(`FR-969 the Interface choice switches to ${theme}: the top bar's frame changes, and the choice survives a reload`, async ({ page }) => {
    await startFreshSeededGame(page);
    const about = await openAbout(page);
    const select = about.getByRole('combobox', { name: 'Interface' });
    await expect(select).toHaveValue('brick');
    if (theme === 'brick') await select.selectOption('slate');
    await select.selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByTestId('topbar')).toHaveCSS('background-color', FRAME[theme]);
    expect(await page.evaluate(() => localStorage.getItem('imperialism-remake.ui-theme'))).toBe(theme);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByTestId('topbar')).toHaveCSS('background-color', FRAME[theme]);
  });
}
