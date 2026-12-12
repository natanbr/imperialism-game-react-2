import { test, expect, Page, Locator, openHelp } from './seededGame';

// FR-214 (M8 done) in the running app, on a new game: order 1 armaments in the capital dialog and end the turn; open the
// Armoury, recruit 1 Regulars and end the turn; see the capital province marker at force size 5 and "3rd Regulars" in the
// Army screen; march it to Testland North-West, end the turn, and see the North-West marker at force size 1.
// On the way: the Armoury's unit grid and the reason of a disabled "+" (FR-212, FR-1055), the markers as buttons named by their
// force size and militia (FR-210), the Army screen's rows, March and its status (FR-211), the news (FR-209).
// At 1280x720 the Armoury and the Army screen fit the window: neither the page nor the dialog scrolls.
// M8 QA fix round: the Arms legend (FR-265), the province's and the nation's upkeep (FR-266), the march arrow (FR-263).
// Review of the QA fix round: each arrow's ends measured against the markers as drawn (FR-271); on turn 4 marches both ways
// between South-West and North-West and a disband: two arrows side by side, both counts and "−1" on screen (FR-270).
// Set SCREENSHOT_DIR to also save m8-armoury.png, m8-army.png, m8-map.png and m8-qa-map.png there; m8-qa-map.png is
// always attached to the test's report.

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
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 40');
}

async function endTurn(page: Page, next: number) {
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${next} of 40`);
}

const capital = (page: Page) => page.getByRole('dialog', { name: /Capital/ });

async function openCapital(page: Page) {
  await page.getByRole('button', { name: /Open Capital/ }).click();
  await expect(capital(page)).toBeVisible();
}

/** FR-1056: the selected regiment's cost inputs lie on one row, each a 48 px picture over its "N (M)". */
async function costsOnOneLine(armoury: Locator) {
  const list = await armoury.getByRole('list', { name: 'Cost' }).evaluate((el) => {
    const boxes = [...el.querySelectorAll('li')].map((li) => li.getBoundingClientRect());
    const pictures = [...el.querySelectorAll('img')].map((img) => img.getBoundingClientRect().width);
    return { spread: Math.max(...boxes.map((b) => b.top)) - Math.min(...boxes.map((b) => b.top)), pictures };
  });
  expect(list.spread).toBeLessThanOrEqual(1);
  for (const width of list.pictures) expect(width).toBe(48);
}

/** The dialog lies inside the 1280x720 window, does not scroll itself, and the page does not scroll either. */
async function fitsTheWindow(page: Page, dialog: Locator) {
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
  expect(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  const page_ = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    width: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  expect(page_.height).toBeLessThanOrEqual(page_.innerHeight);
  expect(page_.width).toBeLessThanOrEqual(page_.innerWidth);
}

/** The owner's army marker on a seat tile (the province's owner comes first). */
const markerOn = (page: Page, tileId: string) => page.locator(`[data-tile-id="${tileId}"]`).getByTestId('army-marker').first();

/**
 * FR-271: a march arrow's ends lie on the markers as the browser draws them (armyView.ts copies the marker's place from
 * Tile.module.css, so a change to one alone moves the arrows off the markers). In map pixels, from each marker's box
 * centre: the line starts 15 px on towards the destination and the head's tip stops 15 px short of the destination's
 * centre, both `right` px to the right of the arrow's way (0 for a lone arrow, 10 for marches both ways, FR-270).
 */
async function expectArrowOnMarkers(arrow: Locator, from: Locator, to: Locator, right: number) {
  const centre = async (marker: Locator) => {
    const box = (await marker.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const centres = { from: await centre(from), to: await centre(to) };
  const at = await arrow.evaluate((g, c) => {
    const svg = (g as SVGGElement).ownerSVGElement!;
    const toMap = svg.getScreenCTM()!.inverse();
    const map = (p: { x: number; y: number }) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform(toMap);
      return { x: q.x, y: q.y };
    };
    // FR-771: the attack arrow's shape, placed by its matrix; its tail's middle (8, 44) and tip (112, 9) in the file's units
    const m = (g.querySelector('[data-testid="march-shape"]') as SVGGElement).transform.baseVal.consolidate()!.matrix;
    const placed = (x: number, y: number) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
    return { start: placed(8, 44), tip: placed(112, 9), from: map(c.from), to: map(c.to) };
  }, centres);
  const length = Math.hypot(at.tip.x - at.start.x, at.tip.y - at.start.y);
  const [ux, uy] = [(at.tip.x - at.start.x) / length, (at.tip.y - at.start.y) / length];
  // A point seen from a marker's centre: how far along the arrow's way, and how far to its right (screen y points down)
  const seen = (p: { x: number; y: number }, c: { x: number; y: number }) => ({
    along: (p.x - c.x) * ux + (p.y - c.y) * uy,
    right: (p.x - c.x) * -uy + (p.y - c.y) * ux,
  });
  // FR-778: the arrow is 84 px long (ARROW_MAX_PX), by the city it goes to: its tip 15 px short of the destination
  // marker's centre, its tail 84 px back towards the source
  const toward = seen(at.to, at.from);
  const start = seen(at.start, at.from);
  const tip = seen(at.tip, at.from);
  const near = (value: number, expected: number) => Math.abs(value - expected) <= 1.5;
  expect(near(tip.along, toward.along - 15), `the tip lies ${(toward.along - tip.along).toFixed(1)} px short of the destination marker's centre`).toBe(true);
  expect(near(tip.right, right), `the tip lies ${tip.right.toFixed(1)} px right of the source marker's centre`).toBe(true);
  expect(near(start.along, toward.along - 15 - 84), `the line starts ${start.along.toFixed(1)} px on from the source marker's centre`).toBe(true);
  expect(near(start.right, right), `the line starts ${start.right.toFixed(1)} px right of the source marker's centre`).toBe(true);
  expect(near(toward.right, 0), `the destination lies ${toward.right.toFixed(1)} px off the arrow's way`).toBe(true);
  expect(start.along).toBeGreaterThan(15);
}

/** Two boxes share no pixel. */
const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

test('FR-214 FR-210 FR-211 FR-212 FR-270 FR-271 armaments, the Armoury, the Army screen and a march to Testland North-West', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  await open(page);

  // The start army on the map (FR-203, FR-210): our marker on the capital is a button, Valdoria's an image
  const capitalMarker = page.getByRole('button', { name: 'Testland army: force size 4, 3 regiments, 4 militia' });
  await expect(capitalMarker).toBeVisible();
  await expect(page.getByRole('img', { name: 'Valdoria army: force size 4, 3 regiments, 4 militia' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Arvelia militia: 3' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Testland militia: 4' })).toHaveCount(3);

  // Turn 1: no armaments yet, so the Armoury's "+" says why (FR-212); order 1 armaments in the metal works
  await openCapital(page);
  await capital(page).getByRole('button', { name: 'Armoury' }).click();
  const armoury = page.getByRole('dialog', { name: 'Armoury' });
  await expect(armoury).toBeVisible();
  await expect(armoury.getByRole('list', { name: 'Regiments' }).getByRole('listitem')).toHaveCount(7);
  const regulars = armoury.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Regulars', exact: true }) });
  const recruitRegulars = regulars.getByRole('button', { name: 'Recruit one more Regulars' });
  await expect(recruitRegulars).toBeDisabled();
  await expect(recruitRegulars).toHaveAccessibleDescription('Not enough armaments');
  // FR-1056: the selected regiment's info panel: the cost once as "need (left)", the price and "Training: 0"; no cash line
  await armoury.getByRole('button', { name: 'Regulars', exact: true }).click();
  const info = armoury.getByTestId('unit-info');
  await expect(info.getByRole('heading', { level: 3 })).toHaveText('Regulars');
  await expect(info.getByTestId('input-amount')).toHaveText(['1 (4)', '1 (0)', /^1 \(\d+\)$/]); // FR-1085: the worker's labour last
  await expect(info.getByTestId('unit-price')).toHaveText('$500');
  await expect(info.getByTestId('unit-ordered')).toHaveText('Training: 0');
  await expect(info.getByTestId('unit-refusal')).toHaveText('Cannot recruit one more: Not enough armaments');
  await expect(armoury).not.toContainText('Cash:');
  await costsOnOneLine(armoury);
  await fitsTheWindow(page, armoury);
  await page.keyboard.press('Escape');
  await expect(armoury).toHaveCount(0);
  await expect(capital(page)).toBeVisible();

  await capital(page).getByTestId('building-metalWorks').getByRole('button', { name: 'More Armaments' }).click();
  await expect(capital(page).getByTestId('building-metalWorks').getByTestId('order-armaments')).toContainText('1');
  await page.keyboard.press('Escape');
  await expect(capital(page)).toHaveCount(0);
  await endTurn(page, 2);

  // Turn 2: 1 armament in the warehouse; recruit 1 Regulars in the Armoury
  await openCapital(page);
  await capital(page).getByRole('button', { name: 'Armoury' }).click();
  await expect(armoury).toBeVisible();
  await expect(recruitRegulars).toBeEnabled();
  await recruitRegulars.click();
  await expect(regulars.getByTestId('count-regulars')).toHaveText('1');
  await expect(armoury.getByTestId('armoury-note')).toHaveText('New regiments join the army in the capital next turn.');
  // The last armament went to the Regulars: every "+" says why now
  await expect(recruitRegulars).toBeDisabled();
  await expect(recruitRegulars).toHaveAttribute('title', 'Not enough armaments');
  // FR-1056: "1 (1)" turned "1 (0)" and "Training: 1" beside the price
  await expect(info.getByRole('heading', { level: 3 })).toHaveText('Regulars');
  await expect(info.getByTestId('input-amount').nth(1)).toHaveText('1 (0)');
  await expect(info.getByTestId('unit-ordered')).toHaveText('Training: 1');
  await costsOnOneLine(armoury);
  await fitsTheWindow(page, armoury);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m8-armoury.png` });
  await armoury.getByRole('button', { name: 'Close Armoury' }).click();
  await page.keyboard.press('Escape');
  await expect(capital(page)).toHaveCount(0);
  await endTurn(page, 3);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('1 Regular recruited.');

  // Turn 3: the capital marker at force size 5; the Army screen lists "3rd Regulars"
  const bigger = page.getByRole('button', { name: 'Testland army: force size 5, 4 regiments, 4 militia' });
  await expect(bigger).toBeVisible();
  await bigger.click();
  await page.getByTestId('army-details').click(); // FR-1305: the marker shows the army in the pane; Details opens its card
  const army = page.getByRole('dialog', { name: 'Army in Testland South-West' });
  await expect(army).toBeVisible();
  await expect(army.getByTestId('force-size')).toHaveText('Force Size: 5');
  const third = army.getByTestId('regiment-3rd Regulars');
  await expect(third.getByTestId('category')).toHaveText('Regular Infantry');
  await expect(third.getByTestId('health')).toHaveText('100%');
  await expect(third.getByTestId('status')).toHaveText('Available');
  // FR-718: the free active regiments come ticked as a group; with none ticked March says why
  await expect(army.getByRole('checkbox', { name: '3rd Regulars' })).toBeChecked();
  await army.getByRole('checkbox', { name: /^Tick all/ }).uncheck();
  await expect(army.getByTestId('march-reason')).toHaveText('Tick the regiments to march first.');
  // FR-265, FR-266: the Arms legend under the table; this province's upkeep apart from the whole army's
  await expect(army.getByTestId('arms-legend')).toHaveText('Arms: armaments per regiment; each costs $25 a turn and counts toward force size');
  await expect(army.getByRole('columnheader', { name: 'Arms' })).toHaveAccessibleDescription('Arms: armaments per regiment; each costs $25 a turn and counts toward force size');
  await expect(army.getByTestId('army-upkeep-here')).toHaveText('Upkeep here: $125 a turn');
  await expect(army.getByTestId('army-upkeep')).toHaveText('Army upkeep at End Turn: $125 for all provinces');
  await fitsTheWindow(page, army);

  // March it to Testland North-West
  await army.getByRole('checkbox', { name: '3rd Regulars' }).check();
  await army.getByRole('combobox', { name: 'March to' }).selectOption({ label: 'Testland North-West' });
  await army.getByRole('button', { name: 'March', exact: true }).click();
  await expect(third.getByTestId('status')).toHaveText('Marching to Testland North-West');
  await expect(third.getByRole('button', { name: 'Cancel march of 3rd Regulars' })).toBeVisible();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m8-army.png` });
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);
  // FR-1305: the card opened from the pane's Details action, so the focus goes back there
  await expect(page.getByTestId('army-details')).toBeFocused();
  // FR-263: before End Turn the march shows on the map as an arrow with its count; the marker names it
  const arrow = page.getByRole('img', { name: 'Testland North-West: 1 regiment marching in from Testland South-West' });
  await expect(arrow).toBeVisible();
  await expect(arrow.getByTestId('march-count')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Testland army: force size 5, 4 regiments, 4 militia, 1 marching out', exact: true })).toBeVisible();
  // FR-271: from the South-West marker (seat 2-9) to the North-West one (seat 4-4), on the line between them
  await expect(markerOn(page, '4-4')).toHaveAccessibleName('Testland militia: 4, 1 marching in');
  await expectArrowOnMarkers(arrow, markerOn(page, '2-9'), markerOn(page, '4-4'), 0);

  await endTurn(page, 4);
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  await expect(page.getByTestId('news-panel')).toContainText('1 regiment marched from Testland South-West to Testland North-West.');
  await expect(page.getByTestId('march-arrow')).toHaveCount(0);
  // The North-West marker at force size 1, the capital's back at 4
  await expect(page.getByRole('button', { name: 'Testland army: force size 1, 1 regiment, 4 militia' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Testland army: force size 4, 3 regiments, 4 militia' })).toBeVisible();
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m8-map.png` });

  // Turn 4, FR-270: 3rd Regulars marches back to South-West while 1st and 2nd Regulars march to North-West, and
  // 1st Artillery is to be disbanded
  await page.getByRole('button', { name: 'Testland army: force size 1, 1 regiment, 4 militia' }).click();
  await page.getByTestId('army-details').click(); // FR-1305: the marker shows the army in the pane; Details opens its card
  const northWest = page.getByRole('dialog', { name: 'Army in Testland North-West' });
  await expect(northWest).toBeVisible();
  await northWest.getByRole('checkbox', { name: '3rd Regulars' }).check();
  await northWest.getByRole('combobox', { name: 'March to' }).selectOption({ label: 'Testland South-West' });
  await northWest.getByRole('button', { name: 'March', exact: true }).click();
  await expect(northWest.getByTestId('regiment-3rd Regulars').getByTestId('status')).toHaveText('Marching to Testland South-West');
  await page.keyboard.press('Escape');
  await expect(northWest).toHaveCount(0);

  await page.getByRole('button', { name: 'Testland army: force size 4, 3 regiments, 4 militia, 1 marching in', exact: true }).click();
  await page.getByTestId('army-details').click(); // FR-1305
  await expect(army).toBeVisible();
  await army.getByRole('checkbox', { name: /^Tick all/ }).uncheck();
  await army.getByRole('checkbox', { name: '1st Regulars' }).check();
  await army.getByRole('checkbox', { name: '2nd Regulars' }).check();
  await army.getByRole('combobox', { name: 'March to' }).selectOption({ label: 'Testland North-West' });
  await army.getByRole('button', { name: 'March', exact: true }).click();
  await army.getByRole('checkbox', { name: '1st Artillery' }).check();
  await army.getByRole('button', { name: 'Disband', exact: true }).click();
  await army.getByRole('button', { name: 'Yes, disband' }).click();
  await expect(army.getByTestId('regiment-1st Artillery').getByTestId('status')).toHaveText('Disband ordered');
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);

  // Two arrows side by side, each with its count on screen; each still starts and ends at its markers, to its right
  await expect(markerOn(page, '2-9')).toHaveAccessibleName('Testland army: force size 4, 3 regiments, 4 militia, 2 marching out, 1 marching in, 1 to disband');
  await expect(markerOn(page, '4-4')).toHaveAccessibleName('Testland army: force size 1, 1 regiment, 4 militia, 1 marching out, 2 marching in');
  await expect(page.locator('[data-tile-id="2-9"]').getByTestId('army-disband')).toHaveText('−1');
  const north = page.getByRole('img', { name: 'Testland North-West: 2 regiments marching in from Testland South-West' });
  const south = page.getByRole('img', { name: 'Testland South-West: 1 regiment marching in from Testland North-West' });
  await expect(north.getByTestId('march-count')).toHaveText('2');
  await expect(south.getByTestId('march-count')).toHaveText('1');
  const badges = [(await north.locator('circle').first().boundingBox())!, (await south.locator('circle').first().boundingBox())!];
  expect(apart(badges[0], badges[1]), `count badges ${JSON.stringify(badges)} share no pixel`).toBe(true);
  await expectArrowOnMarkers(north, markerOn(page, '2-9'), markerOn(page, '4-4'), 10);
  await expectArrowOnMarkers(south, markerOn(page, '4-4'), markerOn(page, '2-9'), 10);

  const shot = await page.screenshot();
  await testInfo.attach('m8-qa-map.png', { body: shot, contentType: 'image/png' });
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m8-qa-map.png` });
  expect(errors).toEqual([]);
});
