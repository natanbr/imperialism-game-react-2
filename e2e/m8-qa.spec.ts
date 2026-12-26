import { test, expect, Page, openHelp } from './seededGame';

// M8 QA fix round at 1280x720, the QA screenshots' size, with the scrollbars drawn as a desktop browser draws them
// (Playwright's Chromium hides them: --hide-scrollbars).
// FR-268 (item 6): the HUD's news list is its own scroll region of whole lines that ends above the HUD's fade (FR-235),
//   so no line is cut behind the fade, and scrolling it reaches every line.
// FR-269 (item 7): the low-cash upkeep warning (FR-261) seen in the running app: a $10,000 grant on turn 1 spends the
//   treasury down to $0, and the HUD warns. Set SCREENSHOT_DIR to also save m8-qa-upkeep-warning.png there; the shot is
//   always attached to the test's report.

test.use({ viewport: { width: 1280, height: 720 }, launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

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
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
}

async function endTurn(page: Page, next: number) {
  await page.getByRole('button', { name: /Advance Turn/ }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${next} of 41`);
}

/** The news list's box, its line height and scroll state, and the HUD scroll area's visible bottom. */
const newsLayout = (page: Page) =>
  page.getByTestId('news-list').evaluate((list: HTMLElement) => {
    const hud = list.closest('.hud-content') as HTMLElement;
    const box = list.getBoundingClientRect();
    const style = getComputedStyle(list);
    const line = parseFloat(style.lineHeight);
    const items = [...list.querySelectorAll('li')].map((li) => li.getBoundingClientRect());
    return {
      overflowY: style.overflowY,
      top: box.top,
      bottom: box.top + list.clientHeight,
      clientHeight: list.clientHeight,
      scrollTop: list.scrollTop,
      maxScroll: list.scrollHeight - list.clientHeight,
      line,
      items: items.map((r) => ({ top: r.top, bottom: r.bottom, height: r.height })),
      hudTop: hud.getBoundingClientRect().top,
      hudBottom: hud.getBoundingClientRect().top + hud.clientHeight,
      hudScrollTop: hud.scrollTop,
      fade: parseFloat(getComputedStyle(hud, '::after').height),
    };
  });

const whole = (value: number, line: number) => Math.abs(value / line - Math.round(value / line)) < 0.02;

test('FR-268 the news list: whole lines above the HUD fade, its own scroll reaches every line', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);
  // A few turns of the continent's news: more lines than the list shows at once. M12b (FR-472): with no tile selected the
  // list now takes the pane's free height (about 20 lines at 1280x720), which turns 2 to 4 may not fill, so the capital
  // 2-9 was selected first so its Tile Info shrank the list to its 3-line minimum; then the same checks (was: no tile
  // selected, the list 3 lines under the old pane's header and buttons)
  // FR-1309: Tile Info left the news' tab (it is in Orders now), so the open groups shrink the list instead
  await openHelp(page);
  for (const name of ['Nation', /^Work in progress/, 'Details for bug reports']) await page.getByRole('button', { name }).click();
  await page.mouse.move(400, 300);
  for (let turn = 2; turn <= 8; turn++) {
    await endTurn(page, turn);
    const { maxScroll } = await newsLayout(page);
    if (maxScroll > 0) break;
  }
  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  const list = page.getByTestId('news-list');
  await expect(list).toBeVisible();
  await page.locator('.hud-content').evaluate((el) => el.scrollTo(0, 0)); // opening the last group scrolled to it
  const at = await newsLayout(page);
  expect(at.maxScroll, 'more news than the list shows at once').toBeGreaterThan(0);
  expect(at.overflowY).toBe('auto');
  expect(at.hudScrollTop).toBe(0);

  // Not behind the fade: the list ends above the fade at the bottom of the HUD's scroll area
  expect(at.fade).toBeGreaterThan(0);
  expect(at.bottom).toBeLessThanOrEqual(at.hudBottom - at.fade + 0.5);
  expect(at.top).toBeGreaterThanOrEqual(at.hudTop);
  // Whole lines: the box is a whole number of lines tall and every item starts on a line of it, so no line is cut
  expect(whole(at.clientHeight, at.line), `${at.clientHeight} px in lines of ${at.line} px`).toBe(true);
  expect(at.clientHeight / at.line).toBeGreaterThanOrEqual(3);
  for (const item of at.items) {
    expect(whole(item.top - at.top, at.line)).toBe(true);
    expect(whole(item.height, at.line)).toBe(true);
    expect(item.height).toBeLessThanOrEqual(at.clientHeight);
  }

  // The keyboard reaches it and scrolls it to its last line, whole, still above the fade
  await list.focus();
  await page.keyboard.press('End');
  await expect.poll(async () => { const now = await newsLayout(page); return now.scrollTop >= now.maxScroll - 1; }).toBe(true);
  const end = await newsLayout(page);
  const last = end.items[end.items.length - 1];
  expect(last.bottom).toBeLessThanOrEqual(end.bottom + 0.5);
  expect(last.top).toBeGreaterThanOrEqual(end.top - 0.5);
  expect(end.bottom).toBeLessThanOrEqual(end.hudBottom - end.fade + 0.5);
  // The mouse wheel over it scrolls it back to the first line
  const box = (await list.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -4000);
  await expect.poll(async () => (await newsLayout(page)).scrollTop).toBe(0);
  expect(errors).toEqual([]);
});

test('FR-269 FR-261 a $10,000 grant leaves less than the army upkeep: the HUD shows the warning', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await open(page);
  await expect(page.getByTestId('upkeep-warning')).toHaveCount(0);

  // Diplomacy: a grant of $10,000 to Valdoria, once, spends the whole treasury at once (FR-170)
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Diplomacy' });
  await expect(dialog).toBeVisible();
  // G12 (FR-1072): the grants on their own file card, one tile per amount, once or each turn
  await dialog.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Relationships', exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the grant on our side, then click Valdoria on the map
  await dialog.getByTestId('action-Give $10,000 once').click();
  await dialog.getByRole('group', { name: /map$/ }).getByText('Valdoria', { exact: true }).click();
  // M12 FR-422: a grant asks once first, in our band (FR-1109); "Give $10,000" sends it
  await dialog.getByTestId('our-orders-band').getByRole('group', { name: 'Confirm grant to Valdoria' }).getByRole('button', { name: 'Give $10,000' }).click();
  await dialog.getByRole('button', { name: 'Close diplomacy' }).click();
  await expect(dialog).toHaveCount(0);

  await expect(page.locator('.nation-stats')).toContainText('$0');
  await openHelp(page); // FR-1309: the alerts sit in the Help tab
  const warning = page.getByTestId('upkeep-warning');
  // M12 FR-393: the warning names the shortfall and what it disbands (was "Cash is short of the army upkeep: ... the
  // newest regiments are disbanded.")
  await expect(warning).toHaveText(
    // FR-1561: credit is open from the start, so the upkeep becomes debt (was: "$100 short ... all 3 regiments are disbanded")
    "Projected debt after $100 upkeep: $100 before interest and sale receipts."
  );
  await expect(warning).toHaveAttribute('role', 'status');
  await expect(warning).toBeInViewport({ ratio: 1 });

  const shot = await page.screenshot();
  await testInfo.attach('m8-qa-upkeep-warning.png', { body: shot, contentType: 'image/png' });
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m8-qa-upkeep-warning.png` });
  expect(errors).toEqual([]);
});
