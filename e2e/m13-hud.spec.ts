import { test, expect, Page, openHelp, chooseMenu, menuButton } from './seededGame';

// M12b (NR-034) "better HUD" in the running app (docs/specs/hud.md; the file keeps the name the spec gave it although the
// milestone is M12b). A new game; nation 1 (Testland) has its capital at 2-9.
// FR-465, FR-467, FR-1405: the top bar spans the window's top, one 40 px row at every width, no buttons, every part inside
// the window; the bar and the page never scroll sideways. FR-466, FR-467 (Nathan, card Q113): exactly one Advance Turn,
// always inside the window with no scrolling of the page or the pane, on turn 1 and once the news list holds more than its
// box. FR-473: the groups open and close by mouse and keyboard, stay open across End Turn, and a reload closes them. FR-465,
// FR-088: at 1280x720 the map sits at camera 0, 0 under the bar and cannot scroll. FR-1409: New game's question is a card.
// Set SCREENSHOT_DIR to also save m13-hud-<width>x<height>.png there; each shot is attached to the test's report.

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
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');
}

const advance = (page: Page) => page.getByRole('button', { name: 'Advance Turn' });

async function endTurn(page: Page, next: number, of = 41) {
  await advance(page).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', `${next}`);
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn-limit', `${of}`);
}

type Box = { x: number; y: number; width: number; height: number };
const inside = (box: Box, outer: Box, slack = 0.5) =>
  box.x >= outer.x - slack && box.y >= outer.y - slack && box.x + box.width <= outer.x + outer.width + slack && box.y + box.height <= outer.y + outer.height + slack;

/**
 * Every scroll position a player could have moved: the page, the app's frame, the right pane, the bar's button strip.
 * M12b review LP-4 (a): the frame is the page's outer box (page.tsx, `overflow: hidden`, the bar's parent). Its hidden
 * overflow never reaches the document, so `document.documentElement.scrollWidth` stayed at the window's width whatever stuck
 * out (that check could not fail); a part past the window's right edge shows in the frame's own scroll width, and a
 * frame scrolled by script or by the focus shows in its scroll position.
 */
const scrolls = (page: Page) =>
  page.evaluate(() => {
    const el = (selector: string) => document.querySelector(selector) as HTMLElement;
    const root = document.scrollingElement as HTMLElement;
    const app = el('[data-testid="topbar"]').parentElement!;
    return {
      pageX: root.scrollLeft,
      pageY: root.scrollTop,
      pageWide: root.scrollWidth - window.innerWidth,
      appX: app.scrollLeft,
      appY: app.scrollTop,
      appWide: Math.max(0, app.scrollWidth - app.clientWidth),
      pane: el('.hud-content').scrollTop,
    };
  });
const UNSCROLLED = { pageX: 0, pageY: 0, pageWide: 0, appX: 0, appY: 0, appWide: 0, pane: 0 };

/**
 * Advance Turn: the only one on the page, its whole box inside the window and (FR-1308, was the top bar) at the foot of the
 * right pane, the page, pane and bar unscrolled.
 */
async function advanceInSight(page: Page, viewport: { width: number; height: number }, when: string) {
  await expect(advance(page), when).toHaveCount(1);
  const box = (await advance(page).boundingBox())!;
  const pane = (await page.locator('.hud-container').boundingBox())!;
  expect(inside(box, { x: 0, y: 0, ...viewport }), `${when}: Advance Turn ${JSON.stringify(box)} inside the window`).toBe(true);
  expect(inside(box, pane), `${when}: inside the right pane`).toBe(true);
  expect(box.y + box.height, `${when}: at the pane's foot`).toBeGreaterThan(pane.y + pane.height - 60);
  expect(await scrolls(page), when).toEqual(UNSCROLLED);
}

/**
 * FR-467 at any turn (M12b review LP-4, ST-4): the bar's status line holds every part whole inside the window and its row
 * (turn and date, the Council line, the cash and its change, the score and its rank), no block runs into the next one or
 * (one row) into the buttons, nothing in a one-row bar lies outside it, and the frame is no wider than the window.
 */
async function barFits(page: Page, viewport: { width: number; height: number }, when: string) {
  const found = await page.evaluate(
    ({ w }) => {
      const box = (el: Element) => el.getBoundingClientRect();
      const bar = document.querySelector('[data-testid="topbar"]') as HTMLElement;
      const problems: string[] = [];
      const parts = ['[data-testid="turn-indicator"]', '.turn-date', '[data-testid="next-council"]', '.nation-stats', '[data-testid="cash-change"]', '[data-testid="hud-score"]', '[data-testid="score-rank"]'];
      for (const selector of parts) {
        const el = bar.querySelector(selector);
        if (!el) continue;
        const r = box(el);
        if (r.width < 1 || r.left < -0.5 || r.right > w + 0.5 || r.top < -0.5 || r.bottom > 40.5) problems.push(`${selector} at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      // The blocks in order, none into the next; in one row, none into the buttons
      const blocks = [...bar.querySelectorAll('[data-testid="topbar-status"] > *')].map(box).filter((r) => r.width > 1);
      for (let i = 1; i < blocks.length; i++) if (blocks[i].left < blocks[i - 1].right - 0.5) problems.push(`block ${i} starts at ${blocks[i].left}, before the end of block ${i - 1} at ${blocks[i - 1].right}`);
      const hint = box(bar.querySelector('[data-testid="hover-hint"]')!);
      if (hint.width > 1 && blocks.at(-1)!.right > hint.left + 0.5) problems.push(`the cash block ends at ${blocks.at(-1)!.right}, past the hint line's start at ${hint.left}`);
      if (bar.scrollWidth > bar.clientWidth) problems.push(`bar scrollWidth ${bar.scrollWidth} > ${bar.clientWidth}`);
      if (w >= 1024) {
        for (const child of bar.querySelectorAll('*')) {
          const r = box(child);
          if (r.width === 0 && r.height === 0) continue;
          if (r.left < -0.5 || r.right > w + 0.5 || r.top < -0.5 || r.bottom > 40.5) problems.push(`${child.tagName}.${child.className} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
      return problems;
    },
    { w: viewport.width }
  );
  expect(found, `${when} at ${viewport.width}x${viewport.height}`).toEqual([]);
  const { appWide, appX } = await scrolls(page);
  expect({ appWide, appX }, `${when} at ${viewport.width}x${viewport.height}: the frame no wider than the window`).toEqual({ appWide: 0, appX: 0 });
}

// FR-1405: one row at every width since the buttons left the bar
const WIDE = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
];
const NARROW = [
  { width: 800, height: 600 },
  { width: 640, height: 360 },
  { width: 390, height: 844 },
];

for (const viewport of [...WIDE, ...NARROW]) {
  test(`FR-465 FR-466 FR-467 FR-1405 at ${viewport.width}x${viewport.height} the top bar is one 40 px row inside the window, the turn, date, cash and score in sight, one Advance Turn, no sideways scroll`, async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.setViewportSize(viewport);
    await open(page);
    const window_ = { x: 0, y: 0, ...viewport };
    const bar = page.getByTestId('topbar');
    const barBox = (await bar.boundingBox())!;
    expect([barBox.x, barBox.y, barBox.width, barBox.height]).toEqual([0, 0, viewport.width, 40]);
    // The pane starts under the bar (FR-465)
    const pane = (await page.locator('.hud-container').boundingBox())!;
    const wide = viewport.width >= 1600 ? 320 : 250; // FR-1404
    expect([pane.x, pane.y, pane.width, pane.height]).toEqual([viewport.width - wide, 40, wide, viewport.height - 40]);

    for (const part of [page.getByTestId('turn-indicator'), page.locator('.turn-date'), page.locator('.nation-stats')]) {
      const box = (await part.boundingBox())!;
      expect(inside(box, window_), `${await part.innerText()} inside the window`).toBe(true);
      expect(inside(box, barBox), 'inside the bar').toBe(true);
    }
    await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');
    await expect(page.getByRole('button', { name: 'Game', exact: true })).toBeVisible();
    await advanceInSight(page, viewport, 'turn 1');

    // FR-1400: no button in the bar; the hint line at its right end says what the pointer is over (FR-1405)
    await expect(bar.getByRole('button')).toHaveCount(0);
    if (viewport.width >= 1024) {
      await page.getByRole('button', { name: 'Diplomacy', exact: true }).hover();
      await expect(page.getByTestId('hover-hint')).toHaveText('Diplomacy: embassies, treaties, grants and trade policy (key 4)');
    }
    // M12b review LP-4 (a), old -> new: "document.documentElement.scrollWidth <= the window's width" (it could not fail:
    // the page's frame hides its overflow) -> barFits, the frame's own scroll width and every status part, Council line
    // and rank included (LP-4 (c))
    await barFits(page, viewport, 'turn 1');

    const shot = await page.screenshot();
    await testInfo.attach(`m13-hud-${viewport.width}x${viewport.height}.png`, { body: shot, contentType: 'image/png' });
    if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m13-hud-${viewport.width}x${viewport.height}.png` });
    expect(errors).toEqual([]);
  });
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 800, height: 600 }, { width: 390, height: 844 }]) {
  test(`FR-467 at ${viewport.width}x${viewport.height} the one Advance Turn stays inside the window, unscrolled, on turn 1 and once the news list is longer than its box`, async ({ page }) => {
    test.setTimeout(90000);
    const errors = collectErrors(page);
    await page.setViewportSize(viewport);
    await open(page);
    await advanceInSight(page, viewport, 'turn 1');
    await openHelp(page); // FR-1309: the news sits in the Help tab
    // Read at once (a locator would wait for a list that turn 1 does not have yet)
    const overflows = () =>
      page.evaluate(() => {
        const list = document.querySelector('[data-testid="news-list"]');
        return !!list && list.scrollHeight > list.clientHeight;
      });
    let turn = 1;
    while (!(await overflows()) && turn < 8) await endTurn(page, ++turn);
    expect(await overflows(), `the news list is longer than its box by turn ${turn}`).toBe(true);
    await advanceInSight(page, viewport, `turn ${turn}, a long news list`);
    expect(errors).toEqual([]);
  });
}

test('FR-473 the groups: closed on load, a click and Enter and Space toggle one, the focus stays, open across End Turn, closed after a reload', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await openHelp(page); // FR-1309: the groups sit in the Help tab
  const nation = page.getByRole('button', { name: 'Nation', exact: true });
  const work = page.getByRole('button', { name: /^Work in progress \(\d+\)$/ });
  const details = page.getByRole('button', { name: 'Details for bug reports', exact: true });
  for (const button of [nation, work, details]) {
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    const panel = page.locator(`[id="${await button.getAttribute('aria-controls')}"]`);
    await expect(panel).toBeHidden();
    await expect(panel).toHaveAttribute('role', 'region');
  }
  // Each is a level-3 heading's button (WAI-ARIA accordion)
  await expect(page.getByRole('heading', { level: 3, name: 'Nation' })).toBeVisible();

  // Mouse: open and close Nation
  await nation.click();
  await expect(nation).toHaveAttribute('aria-expanded', 'true');
  const nationPanel = page.getByRole('region', { name: 'Nation' });
  await expect(nationPanel).toBeVisible();
  await expect(nationPanel.getByTestId('upkeep-forecast')).toBeVisible();
  await nation.click();
  await expect(nation).toHaveAttribute('aria-expanded', 'false');
  await expect(nationPanel).toBeHidden();

  // Keyboard: Tab from Nation skips its closed panel and reaches Work in progress; Enter opens it, Space closes it, and
  // the focus stays on the button
  await nation.focus();
  await page.keyboard.press('Tab');
  await expect(work).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(work).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: /^Work in progress/ })).toBeVisible();
  await expect(work).toBeFocused();
  await page.keyboard.press('Space');
  await expect(work).toHaveAttribute('aria-expanded', 'false');
  await expect(work).toBeFocused();
  await details.focus();
  await page.keyboard.press('Space');
  await expect(details).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Details for bug reports' })).toContainText(/Seed: \d+/);

  // The open state lasts for the page session: End Turn keeps Details open
  await endTurn(page, 2);
  await expect(details).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Details for bug reports' })).toContainText('Turn: 2');

  // It is never saved: a reload closes every group (the saved game is offered first, FR-359)
  await page.reload();
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await openHelp(page);
  for (const button of [nation, work, details]) await expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(errors).toEqual([]);
});

test('FR-465 FR-088 at 1280x720 the whole map lies under the bar at camera 0, 0, and the wheel cannot scroll it', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const scroll = () => page.getByTestId('map-scroll').evaluate((el: HTMLElement) => ({ x: el.scrollLeft, y: el.scrollTop }));
  expect(await scroll()).toEqual({ x: 0, y: 0 });
  // The ground is the map's own 1,029 x 672 box (the viewport element spans the scroller's width)
  const map = (await page.getByTestId('map-ground').boundingBox())!;
  expect([map.x, map.y, map.width, map.height]).toEqual([0, 40, 1029, 672]);
  expect(map.y + map.height).toBeLessThanOrEqual(720);
  expect(map.x + map.width).toBeLessThanOrEqual(1030);
  await page.mouse.move(500, 400);
  await page.mouse.wheel(0, 400);
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 400);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  expect(await scroll()).toEqual({ x: 0, y: 0 });
  expect(errors).toEqual([]);
});

test('FR-480 FR-1409 New game asks on a card over the map and the pane, inside the window at every size; Keep playing and Escape give the focus back to Game and leave the game and the selection as they were', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const plain = page.locator('[data-tile-id="4-9"]');
  await plain.click({ position: { x: 6, y: 6 } });
  await expect(plain).toHaveAttribute('data-selected', 'true');
  const game = menuButton(page, 'New game');
  const card = page.getByRole('dialog', { name: 'New game' });
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 800, height: 600 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await chooseMenu(page, 'New game');
    await expect(card).toBeFocused();
    const box = (await card.boundingBox())!;
    expect(inside(box, { x: 0, y: 0, ...viewport }), `${JSON.stringify(box)} inside ${viewport.width}x${viewport.height}`).toBe(true);
    expect(await onTopAt(page, '#confirm-new-game', 'corners'), 'covered corners').toEqual([]);
    await card.getByRole('button', { name: 'Keep playing' }).click();
    await expect(card).toHaveCount(0);
    await expect(game).toBeFocused();
  }
  await chooseMenu(page, 'New game');
  // Tab runs the card's fields and stays on it
  const stops = [card.getByRole('button', { name: 'Close new game' }), card.getByLabel('Map', { exact: true }), card.getByLabel('Seed', { exact: true }), card.getByLabel('You play', { exact: true }), card.getByLabel('Difficulty', { exact: true }),
    ...['Start new game', 'Keep playing', 'Start Demo game', 'Close new game'].map((name) => card.getByRole('button', { name }))];
  for (const stop of stops) {
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(game).toBeFocused();
  await expect(plain).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');
  expect(errors).toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------------
// M12b review fixes (2026-11-17). Each test below names the review finding it answers.

const SAVE_KEY = 'imperialism-remake.save';
const ALL_SIZES = [{ width: 1920, height: 1080 }, { width: 1800, height: 1000 }, ...WIDE.slice(1), ...NARROW];

// LP-4 (b), ST-4: the fit tests above run on turn 1, where the cash block has no change line. The widest states the bar
// holds: turn 2 (the change line), a late turn with cash in millions and the longest Council line (two-digit turns), and
// game over (Final scores, a labelled button from 1800 px). The save of turn 2 is edited to turn 39 with $1,234,567.
test('FR-467 the bar fits its widest states at every size: turn 2, a late turn with cash in millions, and game over with Final scores', async ({ page }) => {
  test.setTimeout(180000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await endTurn(page, 2);
  await expect(page.getByTestId('cash-change')).toContainText('last turn');
  for (const viewport of ALL_SIZES) {
    await page.setViewportSize(viewport);
    await barFits(page, viewport, 'turn 2');
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.game?.turn, SAVE_KEY)).toBe(2);
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.game.turn = 39;
    save.game.year = 1824;
    // T5 (FR-1291): the old calendar (its last meeting turn 40), as an older save has it
    delete save.game.originalCouncil;
    save.game.turnLimit = 40;
    // FR-1561: and as a game begun before the open credit line, whose save would need the sales of the turns skipped here
    delete save.game.originalRules;
    delete save.game.nations[0].creditAccount;
    save.game.nations[0].treasury = 1234567;
    localStorage.setItem(key, JSON.stringify(save));
  }, SAVE_KEY);
  await page.reload();
  await page.getByRole('dialog', { name: 'Saved game' }).getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '39');
  // FR-506 preserves the date and leads with the winning threshold. FR-502 elects a winner at turn 40.
  await chooseMenu(page, 'Status');
  await expect(page.getByTestId('next-council')).toHaveText('7 of 12 votes wins · Council: turn 40 (Winter 1824). This threshold applies at any meeting. At the last meeting (turn 40) a free minor votes unless it is at war with both nominees, and the nominee with more votes wins (equal votes: higher standing).');
  await page.getByRole('button', { name: 'Close status' }).click();
  await expect(page.locator('.nation-stats')).toHaveText('Cash: $1,234,567');
  await expect(page.getByTestId('cash-change')).toContainText('last turn');
  for (const viewport of ALL_SIZES) {
    await page.setViewportSize(viewport);
    await barFits(page, viewport, 'turn 39, $1,234,567');
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await endTurn(page, 40, 40); // the old calendar's 40-turn save
  await advance(page).click();
  const council = page.getByRole('dialog', { name: 'Council of Governors' });
  await expect(council).toBeVisible();
  await council.getByRole('button', { name: 'See the final scores' }).click();
  const over = page.getByRole('dialog', { name: 'Game over' });
  await expect(over).toBeVisible();
  await over.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveText(/^Game over\s*Winter 1824$/);
  await menuButton(page, 'Final scores').click();
  await expect(page.getByRole('menuitem', { name: 'Final scores' })).toHaveCount(1);
  await page.keyboard.press('Escape');
  for (const viewport of ALL_SIZES) {
    await page.setViewportSize(viewport);
    await barFits(page, viewport, 'game over');
    await advanceInSight(page, viewport, 'game over');
  }
  expect(errors).toEqual([]);
});

/** Each point given is inside `selector`'s element as the topmost thing drawn there: nothing (the pane) lies over it. */
const onTopAt = (page: Page, selector: string, points: 'corners-and-lines' | 'corners') =>
  page.evaluate(
    ({ selector, points }) => {
      const el = document.querySelector(selector) as HTMLElement;
      const r = el.getBoundingClientRect();
      const at: [string, number, number][] = [
        ['top left', r.left + 3, r.top + 3],
        ['top right', r.right - 3, r.top + 3],
        ['bottom left', r.left + 3, r.bottom - 3],
        ['bottom right', r.right - 3, r.bottom - 3],
      ];
      if (points === 'corners-and-lines')
        for (const line of el.children) {
          const l = line.getBoundingClientRect();
          at.push([`end of "${line.textContent}"`, l.right - 2, l.top + l.height / 2]);
        }
      return at.filter(([, x, y]) => !el.contains(document.elementFromPoint(x, y))).map(([name]) => name);
    },
    { selector, points }
  );

// LP-1, NL-2: the bar (z 10) came before the pane (z 10) in the page, so the pane was drawn over what hangs from the bar;
// below 1024 px the pane starts at y 80, under the score's parts (measured at 800x600: their bottom right under the pane)
for (const viewport of [{ width: 800, height: 600 }, { width: 640, height: 360 }, { width: 1280, height: 720 }]) {
  test(`FR-404 at ${viewport.width}x${viewport.height} the score's parts lie whole over the map and the pane, inside the window`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize(viewport);
    await open(page);
    await chooseMenu(page, 'Status');
    await page.getByTestId('hud-score').hover();
    const parts = page.getByTestId('score-parts');
    await expect(parts).toBeVisible();
    const box = (await parts.boundingBox())!;
    expect(inside(box, { x: 0, y: 0, ...viewport }), `${JSON.stringify(box)} inside the window`).toBe(true);
    expect(await onTopAt(page, '[data-testid="score-parts"]', 'corners-and-lines'), 'covered points').toEqual([]);
    expect(errors).toEqual([]);
  });
}

// LP-2, A11Y-2, FR-1400: the focus ring on each of the pane's picture buttons is drawn and lies inside the window; FR-1405:
// the keyboard's focus writes the button's name in the hint line, as the pointer does
test('FR-467 FR-1405 at 1280x720 a keyboard focus on each picture button shows a ring and its name in the hint line', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  for (const row of ['pane-views', 'pane-screens']) {
    const buttons = page.getByTestId(row).getByRole('button');
    await expect(buttons).toHaveCount(4);
    await buttons.first().focus();
    // A key first, so the browser counts the focus as the keyboard's
    await page.keyboard.press('Shift+Tab');
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return { title: el.getAttribute('title') ?? '', visible: el.matches(':focus-visible'), style: style.outlineStyle, box: el.getBoundingClientRect().toJSON() as Box };
      });
      expect(ring.visible, ring.title).toBe(true);
      expect(ring.style, ring.title).not.toBe('none');
      expect(inside(ring.box, { x: 0, y: 0, width: 1280, height: 720 }, -2), ring.title).toBe(true);
      await expect(page.getByTestId('hover-hint')).toHaveText(ring.title);
    }
  }
  expect(errors).toEqual([]);
});
