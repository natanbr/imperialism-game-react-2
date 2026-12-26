import { test, expect, Page, chooseMenu, menuButton } from './seededGame';

// FR-236 (M6 QA fix round, item 1) in the running app: every game dialog is a modal dialog built on one shared
// component. Opened from its HUD button it is aria-modal and takes the focus; Tab and Shift+Tab keep the focus inside;
// Escape closes it, as does a click on the backdrop outside it, and the focus goes back to the button that opened it.
// Only the top dialog of a stack answers (Diplomacy opened from the Capital dialog).

test.use({ viewport: { width: 1280, height: 720 } });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
}

/** Whether the focus is on a control inside the dialog (not on the dialog box itself, not outside). */
const focusInside = (page: Page, name: string) =>
  page.getByRole('dialog', { name }).evaluate((el) => el.contains(document.activeElement) && document.activeElement !== el);

/** FR-1401: without an `opener` the dialog is an entry of the Game or the Help menu, which gets the focus back. */
const DIALOGS: { opener?: RegExp; name: string; window?: true }[] = [
  { name: 'Warehouse' },
  { name: 'Capital' },
  // FR-250: the continent's market is "partners", so the market dialog is the Board of Trade (FR-194); the Deal Book (FR-195)
  { opener: /Open Market/, name: 'Board of Trade', window: true },
  { name: 'Deal Book' },
  { opener: /^Diplomacy$/, name: 'Diplomacy', window: true },
  { opener: /Transportation of Commodities/, name: 'Transportation of Commodities', window: true },
  { name: 'About' },
];

test('FR-236 FR-250 each HUD dialog: aria-modal, the focus inside on open, Tab and Shift+Tab stay inside, Escape closes it and the focus goes back', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);

  for (const { name, opener } of DIALOGS) {
    const button = opener ? page.getByRole('button', { name: opener }) : menuButton(page, name);
    await (opener ? button.click() : chooseMenu(page, name));
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(await focusInside(page, name), `${name}: the focus moved into it`).toBe(true);

    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press(key);
        expect(await focusInside(page, name), `${name}: ${key} ${i + 1} stays inside`).toBe(true);
      }
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button, `${name}: the focus is back on its button`).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('FR-236 FR-250 a click on the backdrop outside the dialog closes it; a click inside does not; FR-1407 the full-window screens have no outside, so nothing there closes them', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);

  for (const { name, opener, window } of DIALOGS) {
    const button = opener ? page.getByRole('button', { name: opener }) : menuButton(page, name);
    await (opener ? button.click() : chooseMenu(page, name));
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toBeVisible();

    // Inside: on the dialog's title
    await dialog.getByRole('heading').first().click();
    await expect(dialog).toBeVisible();
    // Outside: the top-left corner of the window, over the map
    await page.mouse.click(20, 20);
    if (window) {
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await expect(dialog).toHaveCount(0);
    await expect(button, `${name}: the focus is back on its button`).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('FR-236 Diplomacy over Capital: Escape closes Diplomacy only and the focus goes back to the capital\'s Diplomacy button', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await chooseMenu(page, 'Capital');
  const capital = page.getByRole('dialog', { name: 'Capital' });
  const fromCapital = capital.getByRole('button', { name: 'Diplomacy' });
  await fromCapital.click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  await expect(diplomacy).toBeVisible();
  expect(await focusInside(page, 'Diplomacy')).toBe(true);

  await page.keyboard.press('Escape');
  await expect(diplomacy).toHaveCount(0);
  await expect(capital).toBeVisible();
  await expect(fromCapital).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(capital).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('FR-236 the keyboard on the Diplomacy screen: Tab goes on after an order, Tab from the war question, Escape answers the question from anywhere (QA review F4, F1, F3)', async ({ page }) => {
  // Re-recorded by FR-1107 to FR-1109 (Q-24 answer C): the action is picked on our side (its tile pressed), then applied
  // to a country on the map, with Enter on the country as with a click; the war question and the orders stand in our band.
  const errors = collectErrors(page);
  await open(page);
  await page.getByRole('button', { name: /^Diplomacy$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Diplomacy' });
  // G12 (FR-1067, FR-1071): the overtures stand on their own file card
  await dialog.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
  // Our list tab, where Tab goes on into our band
  await dialog.getByRole('tablist', { name: 'Countries' }).getByRole('tab', { name: 'Testland', exact: true }).click();
  const ours = dialog.getByTestId('our-orders-band');
  const consulate = ours.getByTestId('action-Consulate');
  const warTile = ours.getByTestId('action-Declare war');
  const arvelia = dialog.getByRole('group', { name: /map$/ }).getByRole('button', { name: /^Arvelia,/ });
  const withdraw = ours.getByRole('button', { name: 'Withdraw consulate (Arvelia)' });
  const tileFocused = () => ours.locator('[data-testid^="action-"]:focus');

  // Tab reaches the first tile; Enter picks it
  await page.keyboard.press('Tab');
  await expect(consulate).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(consulate).toHaveAttribute('aria-pressed', 'true');
  // Enter on Arvelia on the map applies it there and puts it down
  await arvelia.focus();
  await page.keyboard.press('Enter');
  await expect(ours.getByTestId('ordered')).toHaveText([/^Arvelia: Consulate/]);
  await expect(consulate).toHaveAttribute('aria-pressed', 'false');
  // F4: Enter on Withdraw removes the order and its row; Shift+Tab goes on from there, back to a tile, not the page's top
  await withdraw.focus();
  await page.keyboard.press('Enter');
  await expect(withdraw).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');
  await expect(tileFocused()).toHaveCount(1);

  // F1: from the war question (a focused group), Tab goes to its "Declare war", then "Keep the peace"
  await warTile.click();
  await arvelia.click();
  const ask = ours.getByRole('group', { name: 'Confirm war on Arvelia' });
  await expect(ask).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(ask.getByRole('button', { name: 'Declare war' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(ask.getByRole('button', { name: 'Keep the peace' })).toBeFocused();
  // F3: on the next control, outside the question, Escape keeps the peace and the dialog stays; the focus goes back to the
  // war tile
  await page.keyboard.press('Tab');
  await expect(ask.getByRole('button', { name: 'Keep the peace' })).not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(warTile).toBeFocused();
  await expect(ours.getByTestId('ordered')).toHaveCount(0);
  expect(errors).toEqual([]);
});
