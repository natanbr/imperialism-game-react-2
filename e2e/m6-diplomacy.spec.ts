import { test, expect, Page, openHelp } from './seededGame';

// FR-180 (M6 done) in the running app, on a new game: open Diplomacy, order a consulate with Arvelia, end the turn and
// see "Consulate" and a treasury $500 lower; order an embassy, end the turn and see "Embassy"; declare war on Arvelia
// (asked in place first, FR-178; M12: Lorran is out of reach over land, FR-407), end the turn and see "At war since
// turn 4" and the news line (FR-176). On the way:
// the HUD button opens the dialog (FR-177), an ordered overture is listed with its cost and a Withdraw button, and a
// refused control is disabled with its reason (FR-178). QA fix round: the countries are tabs of a list and the selected
// one's details are its tab panel (FR-237); the news names the war that moved a relation (FR-239); at 1280x720 the
// dialog fits the window and only its panes scroll (FR-237).
// Re-recorded by FR-1107 to FR-1109 (Q-24 answer C): an overture is picked on our side and applied with a click on the
// country on the map; the map marks a refused country and says why (FR-1108, was a disabled button); the war question,
// and the orders with Withdraw, stand in our band (FR-1109).
// Set SCREENSHOT_DIR to also save m6-diplomacy.png (the Diplomacy screen on turn 4) there.

test.use({ viewport: { width: 1280, height: 720 } });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

/** The HUD's "Cash: $10,000" as a number. */
const cash = async (page: Page) => Number((await page.locator('.nation-stats').innerText()).replace(/[^\d-]/g, ''));
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Diplomacy' });
const tab = (page: Page, name: string) => dialog(page).getByRole('tablist', { name: 'Countries' }).getByRole('tab', { name, exact: true });
/** Our side's band: the action tiles, the questions and this turn's orders (FR-1109). */
const ours = (page: Page) => dialog(page).getByTestId('our-orders-band');
/** A country on the map, by its name. */
const land = (page: Page, name: string) => dialog(page).getByRole('group', { name: /map$/ }).getByRole('button', { name: new RegExp(`^${name},`) });
/** FR-1107: pick `action` on our side (the Testland tab), then click `name` on the map. */
async function order(page: Page, action: string, name: string) {
  await tab(page, 'Testland').click();
  await ours(page).getByTestId(`action-${action}`).click();
  await dialog(page).getByRole('group', { name: /map$/ }).getByText(name, { exact: true }).click();
}
/** FR-1107: with nothing picked, a click on a country on the map shows its side. */
async function select(page: Page, name: string) {
  await dialog(page).getByRole('group', { name: /map$/ }).getByText(name, { exact: true }).click();
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
}
const treaties = (page: Page, name: string) => tab(page, name).getByTestId('treaty');

async function openDiplomacy(page: Page) {
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  // G12 (FR-1067): the overtures stand on their own file card
  await dialog(page).getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
}

/** Closes the dialog and ends the turn; waits for the next turn. */
async function endTurn(page: Page, next: number) {
  await dialog(page).getByRole('button', { name: 'Close diplomacy' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${next} of 40`);
}

test('FR-180 FR-177 FR-178 a consulate, an embassy and a war ordered in Diplomacy show up the next turn', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const start = await cash(page);

  // Turn 1: us first (FR-1102), then the five countries; a consulate with Arvelia, paid at once and listed with Withdraw
  await openDiplomacy(page);
  const countries = dialog(page).getByRole('tablist', { name: 'Countries' }).getByRole('tab');
  await expect(countries).toHaveCount(6);
  await expect(countries.first()).toHaveAccessibleName('Testland');
  await expect(countries.first()).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'Arvelia').getByTestId('relation')).toHaveText('Yellow, level 4 of 9');
  await expect(treaties(page, 'Arvelia')).toHaveText(['No treaties']);
  // FR-1108: with Embassy picked the map marks Arvelia refused, with the reason
  const embassy = ours(page).getByTestId('action-Embassy');
  await embassy.click();
  await expect(land(page, 'Arvelia')).toHaveAttribute('data-armed', 'refused');
  await expect(land(page, 'Arvelia')).toHaveAttribute('aria-description', 'Embassy: we need a consulate there first');
  await embassy.click(); // the tile again puts it down

  await order(page, 'Consulate', 'Arvelia');
  // toHaveText reads textContent, which has no space between the item's parts
  await expect(ours(page).getByTestId('ordered')).toHaveText([/^Arvelia: Consulate\s*\$500\s*Withdraw$/]);
  await expect(ours(page).getByRole('button', { name: 'Withdraw consulate (Arvelia)' })).toBeEnabled();
  await expect(dialog(page).getByTestId('diplomacy-cash')).toHaveText(`Cash: $${(start - 500).toLocaleString('en-US')}`);

  await endTurn(page, 2);
  // and the start army's $100 upkeep at End Turn (FR-202)
  expect(await cash(page)).toBe(start - 500 - 100);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Consulate opened in Arvelia.');
  await openDiplomacy(page);
  await expect(treaties(page, 'Arvelia')).toHaveText(['Consulate']);
  await expect(ours(page).getByTestId('ordered')).toHaveCount(0);

  // Turn 2: the embassy, now allowed
  await embassy.click();
  await expect(land(page, 'Arvelia')).toHaveAttribute('data-armed', 'ok');
  await dialog(page).getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  await endTurn(page, 3);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Embassy opened in Arvelia.');
  await openDiplomacy(page);
  await expect(treaties(page, 'Arvelia')).toHaveText(['Consulate', 'Embassy']);

  // Turn 3: no army can reach Lorran over land (FR-407), so the war is on Arvelia, asked in place first
  await ours(page).getByTestId('action-Declare war').click();
  await expect(land(page, 'Lorran')).toHaveAttribute('data-armed', 'refused');
  await expect(land(page, 'Lorran')).toHaveAttribute(
    'aria-description',
    'Declare war: No army can reach Lorran over land. Commission a warship at the Shipyard.'
  );
  await dialog(page).getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  const ask = ours(page).getByRole('group', { name: 'Confirm war on Arvelia' });
  await expect(ask.getByTestId('war-question')).toHaveText('Declare war on Arvelia? The war starts next turn.');
  await ask.getByRole('button', { name: 'Declare war' }).click();
  await expect(ours(page).getByTestId('ordered')).toHaveText([/^Arvelia: Declaration of war\s*free\s*Withdraw$/]);
  await endTurn(page, 4);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('War declared on Arvelia! The war starts next turn.');
  // FR-569: a refusal is a toast now, not a news line
  await expect(page.getByTestId('toast')).toHaveCount(0);
  // FR-239: the relation lines name the war that moved them
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Relations with Sundmark: yellow to orange (our war on Arvelia).');

  await openDiplomacy(page);
  // The war ends the pair's consulate and embassy (Imp1 manual p80)
  await expect(treaties(page, 'Arvelia')).toHaveText(['At war since turn 4']);
  await expect(tab(page, 'Arvelia').getByTestId('relation')).toHaveText('Dark brown, level 1 of 9');
  await ours(page).getByTestId('action-Propose peace').click();
  await expect(land(page, 'Arvelia')).toHaveAttribute('data-armed', 'ok');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m6-diplomacy.png` });

  expect(errors).toEqual([]);
});

/** Where the dialog lies and what scrolls: the dialog's box, whether it or the page overflows, and the panes' overflow. */
const fit = (page: Page) =>
  dialog(page).evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const page = document.scrollingElement!;
    const overflowY = (e: Element | null) => (e ? getComputedStyle(e).overflowY : 'none');
    return {
      inside: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth,
      dialogScrolls: el.scrollHeight > el.clientHeight + 1,
      pageScrolls: page.scrollHeight > window.innerHeight + 1,
      listScroll: overflowY(el.querySelector('[role="tablist"][aria-label="Countries"]')),
      // FR-1074: the band scrolls its main part
      detailsScroll: overflowY(el.querySelector('[data-testid="our-orders-band"] > div, [data-testid^="subject-"] > div')),
    };
  });

test('FR-237 at 1280x720 the Diplomacy dialog fits the window: neither the page nor the dialog scrolls, only its two panes', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await openDiplomacy(page);
  const fits = { inside: true, dialogScrolls: false, pageScrolls: false, listScroll: 'auto', detailsScroll: 'auto' };

  // Our side, then every country's side on a new game (FR-1107: a map click shows it)
  expect({ name: 'Testland', ...(await fit(page)) }).toEqual({ name: 'Testland', ...fits });
  for (const name of ['Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
    await select(page, name);
    expect({ name, ...(await fit(page)) }).toEqual({ name, ...fits });
  }

  // A fuller band on our side: ordered items with Withdraw, a refusal line (Lorran's FR-407 line) and the war question open
  await order(page, 'Consulate', 'Lorran');
  expect(await fit(page)).toEqual(fits);
  await order(page, 'Consulate', 'Arvelia');
  await order(page, 'Declare war', 'Lorran'); // refused: "not allowed", the click does nothing and the action stays picked (FR-1143)
  await dialog(page).getByRole('group', { name: /map$/ }).getByText('Arvelia', { exact: true }).click();
  await expect(ours(page).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeVisible();
  expect(await fit(page)).toEqual(fits);

  expect(errors).toEqual([]);
});
