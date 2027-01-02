import { test, expect, Page, openHelp, clickCountry, diplomacyOf, openCountryList, orderTreaty, showCountry, showDiplomacyTab } from './seededGame';

// FR-180 (M6 done) in the running app, on a new game: open Diplomacy, order a consulate with Arvelia, end the turn and
// see "Consulate" and a treasury $500 lower; order an embassy, end the turn and see "Embassy"; declare war on Arvelia
// (asked in place first, FR-178; M12: Lorran is out of reach over land, FR-407), end the turn and see "At war since
// turn 4" and the news line (FR-176). On the way:
// the HUD button opens the dialog (FR-177), an ordered overture is listed with its cost and a Withdraw button, and a
// refused control is disabled with its reason (FR-178). QA fix round: the countries are tabs of a list and the selected
// one's details are its tab panel (FR-237); the news names the war that moved a relation (FR-239); at 1280x720 the
// dialog fits the window and only its panes scroll (FR-237).
// Re-recorded by FR-1761 and FR-1763 (owner 2027-01-02): a country's page beside the map holds its steps of friendship, each a card
// with "Offer" or what it still needs, and the war card with its question; an order shows there and on the map.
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
const dialog = diplomacyOf;

async function openDiplomacy(page: Page) {
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  await showDiplomacyTab(page, 'Treaties');
}

/** Closes the dialog and ends the turn; waits for the next turn. */
async function endTurn(page: Page, next: number) {
  await dialog(page).getByRole('button', { name: 'Close diplomacy' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', `${next}`);
}

test('FR-180 FR-177 FR-178 a consulate, an embassy and a war ordered in Diplomacy show up the next turn', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const start = await cash(page);

  // Turn 1: us first (FR-1102) in the list, then the five countries; a consulate with Arvelia, paid at once
  await openDiplomacy(page);
  await expect(dialog(page).getByTestId('band-title')).toHaveText('Testland');
  const countries = (await openCountryList(page)).getByRole('tab');
  await expect(countries).toHaveCount(6);
  await expect(countries.first()).toHaveAccessibleName('Testland');
  await expect(countries.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape'); // closes the list alone
  await expect(countries).toHaveCount(0);
  await showCountry(page, 'Arvelia');
  await expect(dialog(page).getByTestId('band-relation')).toHaveText('Cool, level 4 of 9');
  const step = (name: string) => dialog(page).getByTestId(`step-${name}`);
  // FR-1763: the embassy waits for the consulate, says so, and has no button
  await expect(step('Embassy')).toHaveAttribute('data-state', 'later');
  await expect(step('Embassy').getByTestId('step-needs')).toHaveText(/consulate/);
  await expect(step('Embassy').getByRole('button')).toHaveCount(0);

  await orderTreaty(page, 'Consulate', 'Arvelia');
  // FR-1685: the order stands on the map too, taken back by a click there
  await expect(dialog(page).getByTestId('ordered').locator('title')).toHaveText(['Arvelia: Consulate · $500 · Click to take it back']);
  await expect(dialog(page).getByRole('button', { name: 'Withdraw consulate (Arvelia)' })).toBeVisible();
  expect(await cash(page)).toBe(start - 500); // FR-1684: the top bar's cash, no second one here

  await endTurn(page, 2);
  // and the start army's $100 upkeep at End Turn (FR-202)
  expect(await cash(page)).toBe(start - 500 - 100);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Consulate opened in Arvelia.');
  await openDiplomacy(page);
  await showCountry(page, 'Arvelia');
  await expect(step('Consulate')).toHaveAttribute('data-state', 'signed');
  await expect(dialog(page).getByTestId('ordered')).toHaveCount(0);

  // Turn 2: the embassy, now allowed
  await orderTreaty(page, 'Embassy', 'Arvelia');
  await endTurn(page, 3);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Embassy opened in Arvelia.');
  await openDiplomacy(page);
  await showCountry(page, 'Arvelia');
  await expect(step('Consulate')).toHaveAttribute('data-state', 'signed');
  await expect(step('Embassy')).toHaveAttribute('data-state', 'signed');

  // Turn 3: a war may be declared on any country (FR-1669), Lorran across the sea too; it is on Arvelia, asked in place first
  await showCountry(page, 'Lorran');
  await expect(step('Declare war')).toHaveAttribute('data-state', 'open');
  await showCountry(page, 'Arvelia');
  await dialog(page).getByTestId('action-Declare war').click();
  const ask = dialog(page).getByRole('group', { name: 'Confirm war on Arvelia' });
  await expect(ask.getByTestId('war-question')).toHaveText('Declare war on Arvelia? The war starts next turn.');
  await ask.getByRole('button', { name: 'Declare war' }).click();
  await expect(dialog(page).getByTestId('ordered').locator('title')).toHaveText(['Arvelia: Declaration of war · free · Click to take it back']);
  await endTurn(page, 4);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('War declared on Arvelia! The war starts next turn.');
  // FR-569: a refusal is a toast now, not a news line
  await expect(page.getByTestId('toast')).toHaveCount(0);
  // FR-239: the relation lines name the war that moved them
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('Relations with Sundmark: cool to angry (our war on Arvelia).');

  await openDiplomacy(page);
  await showCountry(page, 'Arvelia');
  // The war ends the pair's consulate and embassy (Imp1 manual p80); the war card offers peace
  await expect(step('Consulate')).toHaveAttribute('data-state', 'later');
  await expect(step('Embassy')).toHaveAttribute('data-state', 'later');
  await expect(step('Propose peace')).toContainText('Since turn 4.');
  await expect(dialog(page).getByTestId('action-Propose peace')).toBeVisible();
  await expect(dialog(page).getByTestId('band-relation')).toHaveText('Hateful, level 1 of 9');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m6-diplomacy.png` });

  expect(errors).toEqual([]);
});

/** Where the dialog lies and what scrolls: the dialog's box, whether it or the page overflows, and the country page's foot. */
const fit = (page: Page) =>
  dialog(page).evaluate((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const doc = document.scrollingElement!;
    const foot = el.querySelector('section[data-testid^="page-"]')!.getBoundingClientRect().bottom;
    return {
      inside: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth,
      dialogScrolls: el.scrollHeight > el.clientHeight + 1,
      windowScrolls: doc.scrollHeight > window.innerHeight + 1,
      pageInside: foot <= r.bottom + 1,
    };
  });

test('FR-237 FR-1760 at 1280x720 the Diplomacy dialog fits the window on every tab and country; the war card is always in sight', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await openDiplomacy(page);
  const fits = { inside: true, dialogScrolls: false, windowScrolls: false, pageInside: true };
  for (const tab of ['Information', 'Treaties', 'Grants', 'Trade', 'Military'] as const) {
    await showDiplomacyTab(page, tab);
    expect({ tab, ...(await fit(page)) }).toEqual({ tab, ...fits });
  }
  await showDiplomacyTab(page, 'Treaties');
  for (const name of ['Valdoria', 'Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
    await showCountry(page, name);
    expect({ name, ...(await fit(page)) }).toEqual({ name, ...fits });
    await expect(dialog(page).getByTestId('action-Declare war')).toBeInViewport({ ratio: 1 });
  }
  // The war question open
  await orderTreaty(page, 'Consulate', 'Arvelia');
  await dialog(page).getByTestId('action-Declare war').click();
  await expect(dialog(page).getByRole('group', { name: 'Confirm war on Arvelia' })).toBeInViewport({ ratio: 1 });
  expect(await fit(page)).toEqual(fits);
  expect(errors).toEqual([]);
});

test('FR-1764 a grant picked rides the pointer and goes to every country clicked, until Escape puts it down', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  const start = await cash(page);
  await openDiplomacy(page);
  await orderTreaty(page, 'Consulate', 'Arvelia'); // ordered, not open yet: no grant there this turn
  await showDiplomacyTab(page, 'Grants');
  const cursor = dialog(page).getByTestId('armed-cursor');
  await expect(cursor).toHaveCount(0);
  await dialog(page).getByTestId('action-Give $1,000 once').click();
  await clickCountry(page, 'Valdoria');
  await expect(cursor).toBeVisible();
  await expect(cursor).toHaveCSS('opacity', '1');
  // The picture lies at the pointer, over the country's name
  const [at, name] = [(await cursor.boundingBox())!, (await dialog(page).getByRole('group', { name: 'Grants map' }).getByText('Valdoria', { exact: true }).boundingBox())!];
  expect(Math.abs(at.x - (name.x + name.width / 2))).toBeLessThan(30);
  expect(Math.abs(at.y - (name.y + name.height / 2))).toBeLessThan(30);
  await expect(dialog(page).getByTestId('armed-hint')).toHaveText('Give $1,000 once: ordered for Valdoria.');
  expect(await cash(page)).toBe(start - 500 - 1000);
  // Still picked: a refused country shows the "not allowed" cursor, and its click does nothing
  await expect(dialog(page).getByTestId('action-Give $1,000 once')).toHaveAttribute('aria-pressed', 'true');
  await clickCountry(page, 'Lorran');
  await expect(cursor).toHaveCSS('opacity', '0');
  expect(await cash(page)).toBe(start - 500 - 1000);
  // The same country again takes it back
  await clickCountry(page, 'Valdoria');
  await expect(dialog(page).getByTestId('armed-hint')).toHaveText('Give $1,000 once: taken back from Valdoria.');
  expect(await cash(page)).toBe(start - 500);
  await page.keyboard.press('Escape');
  await expect(cursor).toHaveCount(0);
  await expect(dialog(page)).toBeVisible();
  expect(errors).toEqual([]);
});
