import { expect, test, type Page, startSeededGame } from './seededGame';

test.use({ viewport: { width: 1280, height: 720 }, launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const screenshot = async (page: Page, name: string) => {
  if (!process.env.SCREENSHOT_DIR) return;
  await page.locator('img:visible').evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())));
  await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/m15-${name}.png` });
};

const openCapital = async (page: Page) => {
  await page.getByRole('button', { name: /Open Capital/ }).click();
  return page.getByRole('dialog', { name: /^Capital/ });
};

/** FR-565: the Capital shows one section at a time and opens on Industry. */
const openSection = (page: Page, name: string) =>
  page.getByRole('dialog', { name: /^Capital/ }).getByRole('navigation', { name: 'Capital sections' }).getByRole('button', { name, exact: true }).click();

const advance = async (page: Page, turn: number) => {
  await page.getByRole('button', { name: 'Advance Turn' }).click();
  await expect(page.getByTestId('turn-indicator')).toContainText(`Turn: ${turn} of 40`);
};

test('FR-513 train an Engineer and return a Prospector to industry after continuing the save', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await startSeededGame(page, game => {
    game.nations[0].warehouse.paper = 2;
    // FR-683: the Driller's row (the seventh) waits for Oil Drilling
    game.nations[0].technologies = [...(game.nations[0].technologies ?? []), 'oilDrilling'];
  });
  const capital = await openCapital(page);
  await openSection(page, 'University');
  const university = capital.getByRole('region', { name: 'University' });
  const cash = page.getByTestId('topbar-cash');
  await expect(cash).toContainText('$10,000');
  await university.scrollIntoViewIfNeeded();
  await expect(university.getByRole('listitem')).toHaveCount(7);
  // FR-565: the University is a section of its own now; at 1280x720 its panel scrolls with a drawn scrollbar (FR-426)
  const panel = university.locator('xpath=..');
  expect(await panel.evaluate((el: HTMLElement) => el.scrollHeight > el.clientHeight && el.offsetWidth > el.clientWidth)).toBe(true);
  await university.getByRole('button', { name: 'Train one more Engineer' }).click();
  await expect(cash).toContainText('$9,000');
  await expect(university.getByTestId('university-stock')).toContainText('0 paper');
  await university.getByRole('button', { name: 'Train one less Engineer' }).click();
  await expect(cash).toContainText('$10,000');
  await expect(university.getByTestId('university-stock')).toContainText('2 paper');
  await university.getByRole('button', { name: 'Train one more Engineer' }).click();
  await screenshot(page, 'university');
  await capital.getByRole('button', { name: 'Close capital' }).click();
  await advance(page, 2);
  const home = page.locator('[data-tile-id="2-9"]');
  await home.getByTestId('worker-stack').click();
  const tray = home.getByRole('group', { name: 'Civilians on this tile' });
  await expect(tray.getByText('Engineer', { exact: true })).toHaveCount(2);
  await tray.getByText('Prospector', { exact: true }).click();
  // FR-1302, FR-1304: Disband is the selected civilian's action in the right pane, asked on one question card
  const prospector = page.getByTestId('civilian-orders');
  await prospector.getByRole('button', { name: 'Disband', exact: true }).click();
  const question = page.getByRole('dialog', { name: 'Disband prospector?' });
  await expect(question).toHaveAccessibleDescription('The prospector becomes an expert worker next turn. The money and paper spent on it are not returned.');
  await screenshot(page, 'disband');
  await question.getByRole('button', { name: 'Disband prospector' }).click();
  await expect(prospector.getByRole('button', { name: 'Undo disband' })).toBeVisible();

  await page.reload();
  const save = page.getByRole('dialog', { name: 'Saved game' });
  await expect(save.getByTestId('saved-game-text')).toContainText('turn 2 of 40');
  await save.getByRole('button', { name: 'Continue' }).click();
  await openCapital(page);
  await expect(capital.getByTestId('grade-expert')).toContainText(/Expert\s*0/);
  await capital.getByRole('button', { name: 'Close capital' }).click();
  await advance(page, 3);
  await openCapital(page);
  await expect(capital.getByTestId('grade-expert')).toContainText(/Expert\s*1/);
  expect(errors).toEqual([]);
});

test('FR-515 FR-517 build ships, fill eight holds with purchases and collect horses', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await startSeededGame(page, game => {
    // Supply the materials up front so shipbuilding is independent of mill output and market matching.
    Object.assign(game.nations[0].warehouse, { lumber: 11, fabric: 5 });
  });
  const capital = await openCapital(page);
  await openSection(page, 'Shipyard');
  const yard = capital.getByRole('region', { name: 'Shipyard' });
  await yard.getByRole('button', { name: 'Build one more Trader' }).click();
  await expect(yard.getByTestId('shipyard-stock')).toContainText('7 lumber, 3 fabric');
  await yard.getByRole('button', { name: 'Build one less Trader' }).click();
  await expect(yard.getByTestId('shipyard-stock')).toContainText('11 lumber, 5 fabric');
  await yard.getByRole('button', { name: 'Build one more Indiaman' }).click();
  await expect(yard.getByTestId('shipyard-stock')).toContainText('4 lumber, 2 fabric');
  await screenshot(page, 'shipyard');
  await capital.getByRole('button', { name: 'Armoury' }).click();
  // G4 (FR-1057): the Hussars' info panel: horses "1 (4)" and the supply "+1 a turn"
  const armouryDialog = page.getByRole('dialog', { name: 'Armoury' });
  await armouryDialog.getByRole('button', { name: 'Hussars', exact: true }).click();
  const hussars = armouryDialog.getByTestId('unit-info');
  await expect(hussars.getByTestId('input-amount').nth(2)).toHaveText('1 (4)');
  await expect(hussars).toContainText('Horses: +1 a turn');
  await screenshot(page, 'armoury');
  await page.keyboard.press('Escape');
  await capital.getByRole('button', { name: 'Close capital' }).click();
  // The owned ranch is identified by the tile's accessible name so the check follows the map.
  const ranch = page.locator('[data-terrain="horseRanch"][aria-label*="Testland"]').first();
  await ranch.click({ position: { x: 6, y: 6 } });
  await expect(page.getByTestId('tile-collected')).toHaveText('Collected by the capital, 1 horse a turn');
  await screenshot(page, 'ranch');
  await advance(page, 2);

  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy' });
  // G12 (FR-1067): the overtures stand on their own file card
  await diplomacy.getByRole('tablist', { name: 'Diplomacy screens' }).getByRole('tab', { name: 'Diplomatic', exact: true }).click();
  // FR-1107 (Q-24 answer C): pick the action on our side, then click the country on the map; each order puts it down
  for (const minor of ['Arvelia', 'Sundmark', 'Lorran', 'Pellis']) {
    await diplomacy.getByTestId('action-Consulate').click();
    await diplomacy.getByRole('group', { name: /map$/ }).getByText(minor, { exact: true }).click();
  }
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await page.getByRole('button', { name: /Open Market/ }).click();
  const board = page.getByRole('dialog', { name: /Board of Trade/ });
  // Re-recorded by M18c FR-573: old "Holds: 8 (2 Indiamen)" and "Holds: 8 of 8 free", one figure now
  // Re-recorded by J4 FR-1230: old "Holds: 0 of 8 used (2 Indiamen)"
  await expect(board.getByTestId('market-holds')).toHaveText('Holds: 0 of 8 for buying; selling up to 8 a row (2 Indiamen)');
  // Re-targeted by M18c FR-575 and FR-906: the sellers with their units are in the Details under the Board's table
  await expect(board.getByTestId('detail-row-horses')).toContainText('Arvelia: 1 unit');
  await board.getByRole('tab', { name: 'Board', exact: true }).click();
  await screenshot(page, 'board');
  // Spread the bids over the minors' real supplies and check actual purchases in the Deal Book next turn.
  // M18c FR-574: pick Buy first; Valdoria bought timber last turn, so our timber sale is open and that row opens on Sell
  // FR-585 re-recorded: Pellis's second forest is a wool pasture on land edition 2, so one Timber became one Wool
  // (old: Timber 4, Coal 2, Iron Ore 2)
  for (const [commodity, amount] of [['Timber', 3], ['Coal', 2], ['Iron Ore', 2], ['Wool', 1]] as const) {
    // M18c review round: Buy and Sell are radios (were toggle buttons)
    await board.getByRole('radio', { name: `Buy ${commodity}`, exact: true }).click();
    for (let n = 0; n < amount; n++) await board.getByRole('button', { name: `Buy one more ${commodity}` }).click();
  }
  // Re-recorded by M18c FR-573: old "Holds: 0 of 8 free"
  // Re-recorded by J4 FR-1230: old "Holds: 8 of 8 used (2 Indiamen)"
  await expect(board.getByTestId('market-holds')).toHaveText('Holds: 8 of 8 for buying; selling up to 8 a row (2 Indiamen)');
  await page.keyboard.press('Escape');
  await openCapital(page);
  await openSection(page, 'Shipyard');
  await yard.getByRole('button', { name: 'Build one more Trader' }).click();
  await capital.getByRole('button', { name: 'Close capital' }).click();
  await advance(page, 3);
  // FR-1183 (J15): the Market book of the round opens first; its Deal Book button goes on to the Deal Book
  await page.getByRole('dialog', { name: /^Market — / }).getByRole('button', { name: 'Deal Book', exact: true }).click();
  const bought = page.getByRole('dialog', { name: 'Deal Book' }).getByRole('list', { name: 'Bought' });
  const purchases = await bought.getByRole('listitem').allTextContents();
  expect(purchases.reduce((total, line) => total + Number(/^Bought (\d+) /.exec(line)?.[1] ?? 0), 0)).toBe(8);
  await screenshot(page, 'eight-purchases');
  await page.keyboard.press('Escape');
  await openCapital(page);
  await capital.getByRole('button', { name: 'Armoury' }).click();
  await armouryDialog.getByRole('button', { name: 'Hussars', exact: true }).click();
  await expect(hussars.getByTestId('input-amount').nth(2)).toHaveText('1 (6)');
  await expect(hussars).toContainText('Horses: +1 a turn');
  await page.keyboard.press('Escape');
  await capital.getByRole('button', { name: 'Trade', exact: true }).click();
  // Re-recorded by M18c FR-573: old "Holds: 10 (1 Trader, 2 Indiamen)"
  // Re-recorded by J4 FR-1230: old "Holds: 0 of 10 used (1 Trader, 2 Indiamen)"
  await expect(board.getByTestId('market-holds')).toHaveText('Holds: 0 of 10 for buying; selling up to 10 a row (1 Trader, 2 Indiamen)');
  expect(errors).toEqual([]);
});
