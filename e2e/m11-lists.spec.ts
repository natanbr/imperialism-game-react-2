import { test, expect, Page, Locator, startSeededGame } from './seededGame';

// M11 (NR-032) lane 3 in the running app, a new continent game at 1280x720: the art pack's pictures in the lists, dialogs
// and HUD load, and fit.
// FR-333, FR-565: each production card's head shows its building's picture at 40 to 48 px, the head no taller than the
// picture (FR-565 replaced FR-352's 24 px heads). FR-331, FR-332, FR-333, FR-334: every img[data-art] in the Capital
// dialog, the Armoury, the Board of Trade, the Warehouse and the Transportation of Commodities popup is loaded (complete,
// natural width above 0), with no console error. FR-334: the HUD's buttons that show a building are exactly as high as those that keep a Game Icon,
// so the HUD's news keeps its lines (FR-268, FR-315).
// Set SCREENSHOT_DIR to also save m11-lists-capital.png, m11-lists-board.png and m11-lists-transport.png there.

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
  await expect(page.getByTestId('turn-indicator')).toContainText('Turn: 1 of 41');
}

/** Every pack picture inside `where` is loaded: the files of the ones that are not (none expected), and how many there are. */
async function expectLoaded(where: Locator, atLeast: number) {
  const pictures = where.locator('img[data-art]');
  await expect.poll(() => pictures.count()).toBeGreaterThanOrEqual(atLeast);
  await expect
    .poll(() =>
      pictures.evaluateAll((imgs) =>
        imgs.filter((img) => !((img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0)).map((img) => img.getAttribute('data-art'))
      )
    )
    .toEqual([]);
  // Each one decorative: the text beside it names the thing (FR-336)
  expect(await pictures.evaluateAll((imgs) => imgs.filter((img) => img.getAttribute('alt') !== '').map((img) => img.getAttribute('data-art')))).toEqual([]);
}

/**
 * FR-353: every goods picture inside `where` (at least `atLeast`) lies on the parchment backing (--color-art-backing,
 * per theme), and no other picture does (the titles' buildings stay bare).
 */
async function expectBacked(where: Locator, atLeast: number) {
  const fields = await where.locator('img[data-art-inline]').evaluateAll((imgs) =>
    imgs.map((img) => ({ goods: (img.getAttribute('data-art') ?? '').startsWith('goods/'), field: getComputedStyle(img).backgroundColor }))
  );
  expect(fields.filter((f) => f.goods).length).toBeGreaterThanOrEqual(atLeast);
  // The backing follows the interface theme (FR-965): the token's computed colour, one for every goods picture
  const backing = await where.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--color-art-backing)';
    document.body.appendChild(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
  expect(backing).toMatch(/^rgb\(/);
  expect([...new Set(fields.filter((f) => f.goods).map((f) => f.field))]).toEqual([backing]);
  expect(fields.filter((f) => !f.goods && f.field !== 'rgba(0, 0, 0, 0)')).toEqual([]);
}

const shot = async (page: Page, name: string) => {
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}` });
};

test('FR-333 FR-331 FR-332 FR-565 the Capital dialog: card heads with their buildings at 40 to 48 px, every picture loaded; the Armoury too', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);

  await page.getByRole('button', { name: /Open Capital/ }).click();
  const capital = page.getByRole('dialog', { name: /Capital/ });
  await expect(capital).toBeVisible();
  // 7 card heads, 7 outputs' worth of goods, the Labour and Transport panels' pictures, the title and three buttons
  await expectLoaded(capital, 30);

  const heads = await capital.locator('section[data-testid^="building-"] > header').evaluateAll((els) =>
    els.map((el) => {
      const title = el.querySelector('h3')!;
      const picture = title.querySelector('img');
      return {
        card: el.parentElement!.getAttribute('data-testid'),
        head: el.getBoundingClientRect().height,
        line: title.getBoundingClientRect().height,
        picture: picture ? picture.getBoundingClientRect().height : -1,
        art: picture?.getAttribute('data-art') ?? null,
      };
    })
  );
  expect(heads).toHaveLength(7);
  // FR-565 (2026-11-23, replaces FR-352's 30 px buildings in 24 px heads): each building drawn at 40 to 48 px, the head
  // as high as its picture
  for (const h of heads) {
    expect(h.art, h.card ?? '').toMatch(/^buildings\//);
    expect(h.picture, h.card ?? '').toBeGreaterThanOrEqual(40);
    expect(h.picture, h.card ?? '').toBeLessThanOrEqual(48);
    expect(h.head, h.card ?? '').toBeLessThanOrEqual(h.picture + 0.5);
  }
  await shot(page, 'm11-lists-capital.png');

  // The Armoury over the capital (G4, FR-1055): the banner's armory, 7 tiles' regiments, the selected Skirmishers' picture
  // and its two cost inputs' (untrained worker, armaments)
  await capital.getByRole('button', { name: 'Armoury', exact: true }).click();
  const armoury = page.getByRole('dialog', { name: 'Armoury' });
  await expect(armoury).toBeVisible();
  await expectLoaded(armoury, 1 + 7 + 1 + 2);
  await armoury.getByRole('button', { name: 'Close Armoury' }).click();
  await expect(armoury).toHaveCount(0);
  await capital.getByRole('button', { name: 'Close capital' }).click();
  expect(errors).toEqual([]);
});

// FR-352 (QA): the Capital dialog at 1280x720: the section headings' buildings large too, each output's name on one line,
// the Labour line on one line and "+ Freight car" wholly inside its column
test('FR-352 the Capital dialog: headings drawn large, one-line names and labour line, + Freight car inside its column', async ({ page }) => {
  const errors = collectErrors(page);
  await startSeededGame(page);
  await page.getByRole('button', { name: /Open Capital/ }).click();
  const capital = page.getByRole('dialog', { name: /Capital/ });
  await expect(capital).toBeVisible();
  await expectLoaded(capital, 30);
  // FR-352: the Trade School and Transport headings too, their lines as high as their text's. FR-565: each is a
  // section of its own, shown one at a time, so each is measured with its section open. M18c FR-572: the Capitol
  // section and its heading merged into the Trade School (old list: Trade School, Capitol, Transport, University, Shipyard)
  const headings: { name: string; picture: number; line: number; text: number }[] = [];
  for (const section of ['Trade School', 'Transport', 'University', 'Shipyard']) {
    await capital.getByRole('navigation', { name: 'Capital sections' }).getByRole('button', { name: section, exact: true }).click();
    headings.push(
      ...(await capital.locator('h4:has(img):visible, h3:has(img):visible').evaluateAll((els) =>
        els
          .filter((el) => !el.closest('section[data-testid^="building-"]'))
          .map((el) => ({
            name: (el.textContent ?? '').trim(),
            picture: el.querySelector('img')!.getBoundingClientRect().height,
            line: el.getBoundingClientRect().height,
            text: parseFloat(getComputedStyle(el).lineHeight),
          }))
      ))
    );
  }
  // FR-513/515 add two illustrated headings, held to the same height and picture limits as the first three.
  expect(headings.map((h) => h.name)).toEqual(['Trade School', 'Transport', 'University', 'Shipyard']);
  for (const h of headings) {
    expect(h.picture, h.name).toBeGreaterThanOrEqual(28);
    expect(h.line, h.name).toBeLessThanOrEqual(h.text + 0.5);
  }
  // FR-352: each output's name on one line, ending before its "−" ("Canned Food" with its picture wrapped to two)
  await capital.getByRole('navigation', { name: 'Capital sections' }).getByRole('button', { name: 'Industry', exact: true }).click();
  const outputs = await capital.locator('[data-testid^="output-"]:has([data-testid="output-name"])').evaluateAll((els) =>
    els.map((el) => {
      const name = el.querySelector('[data-testid="output-name"]')!;
      const range = document.createRange();
      range.selectNodeContents(name);
      const less = el.querySelector('button[aria-label^="Less "]')!.getBoundingClientRect();
      const lines = name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight);
      return { name: (name.textContent ?? '').trim(), lines: Math.round(lines * 10) / 10, right: range.getBoundingClientRect().right, less: less.left };
    })
  );
  expect(outputs.length).toBeGreaterThanOrEqual(9);
  expect(outputs.filter((o) => o.lines > 1 || o.right > o.less).map((o) => `${o.name}: ${o.lines} lines`)).toEqual([]);
  // FR-352: the Labour line on one line, and "+ Freight car" wholly inside the side column (it ran 3 px below its end
  // before M11 and 27 px once the Labour line's picture wrapped it beside a classic scrollbar). FR-565 FR-566: the labour
  // line is in the bar above the sections, "+ Freight car" in the Transport section
  const labour = (await capital.getByTestId('labour').boundingBox())!;
  expect(labour.height).toBeLessThanOrEqual(22);
  await capital.getByRole('navigation', { name: 'Capital sections' }).getByRole('button', { name: 'Transport', exact: true }).click();
  const column = await capital.getByTestId('freight-cars').evaluate((el) => el.parentElement!.getBoundingClientRect().bottom);
  const freight = (await capital.getByRole('button', { name: 'Order a freight car' }).boundingBox())!;
  expect(freight.y + freight.height).toBeLessThanOrEqual(column);
  expect(errors).toEqual([]);
});

test('FR-331 FR-334 the Board of Trade, the Warehouse and the Transport popup: every picture loaded', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await open(page);

  await page.getByRole('button', { name: /Open Market/ }).click();
  const board = page.getByRole('dialog', { name: 'Board of Trade' });
  await expect(board).toBeVisible();
  await expect(board.locator('[data-testid^="trade-row-"] [data-testid="name"] > img:first-child')).toHaveCount(15);
  await expectLoaded(board, 15);
  // FR-354 (QA): the 15 names start at one x (FR-1259: the oil era adds Fuel and Oil, 17): "Armaments" began 0.9 px left of the others, the space before it kerned
  const starts = await board.locator('[data-testid^="trade-row-"] [data-testid="name"]').evaluateAll((cells) =>
    cells.map((cell) => {
      const label = [...cell.childNodes].find((n) => n.nodeType === 3 && (n.textContent ?? '').trim())!;
      const first = (label.textContent ?? '').search(/\S/);
      const range = document.createRange();
      range.setStart(label, first);
      range.setEnd(label, first + 1);
      return { name: (label.textContent ?? '').trim(), x: Math.round(range.getBoundingClientRect().left * 100) / 100 };
    })
  );
  expect(starts).toHaveLength(15);
  expect(starts.filter((s) => s.x !== starts[0].x)).toEqual([]);
  // FR-353 (QA): each goods picture lies on the one parchment backing, so the pale ones (paper, canned food, wool, fish) read
  await expectBacked(board, 17);
  await shot(page, 'm11-lists-board.png');
  await board.getByRole('button', { name: 'Close Board of Trade' }).click();
  await expect(board).toHaveCount(0);

  await page.getByRole('button', { name: /Open Warehouse/ }).click();
  const warehouse = page.getByRole('dialog', { name: /Warehouse/ });
  await expect(warehouse).toBeVisible();
  await expect(warehouse.locator('[data-testid^="stock-"] img[data-art]')).toHaveCount(21);
  await expectLoaded(warehouse, 22);
  // FR-1065 (G7): the Warehouse's pictures are 48 px, no longer on the text line (FR-331's inline picture there replaced)
  expect([...new Set(await warehouse.locator('[data-testid^="stock-"] img[data-art]').evaluateAll((imgs) => imgs.map((img) => img.getBoundingClientRect().width)))]).toEqual([48]);
  await warehouse.getByRole('button', { name: 'Close Warehouse' }).click();
  await expect(warehouse).toHaveCount(0);

  await page.getByRole('button', { name: /Transportation of Commodities/ }).click();
  const transport = page.getByRole('dialog', { name: 'Transportation of Commodities' });
  await expect(transport).toBeVisible();
  await expectLoaded(transport, 11);
  // Re-recorded by FR-1086: the goods pictures are 36 px beside the name, no longer on the text line (FR-331's inline
  // picture and its backing check replaced, as FR-1065 did for the Warehouse)
  expect([...new Set(await transport.locator('.transport-name img[data-art]').evaluateAll((imgs) => imgs.map((img) => img.getBoundingClientRect().width)))]).toEqual([36]);
  // FR-135: it still does not scroll
  expect(await transport.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await shot(page, 'm11-lists-transport.png');
  await transport.getByRole('button', { name: 'Close transport' }).click();
  await expect(transport).toHaveCount(0);
  expect(errors).toEqual([]);
});

// M12b (FR-468): the dialog buttons are the top bar's 32 x 32 icon buttons now (was: full-width buttons in the pane, the
// three picture buttons as high as Open Market); all six are 32 px high, pictures loaded (unchanged)
test("FR-334 FR-468 the top bar's six dialog buttons, Warehouse, Capital and Transport with their pictures loaded, are all 32 px high", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const height = async (name: RegExp) => (await page.getByRole('button', { name }).boundingBox())!.height;
  for (const name of [/Open Warehouse/, /Open Capital/, /Open Market/, /^Deal Book$/, /^Diplomacy$/, /Transportation of Commodities/]) {
    expect(await height(name), String(name)).toBe(32);
  }
  for (const name of [/Open Warehouse/, /Open Capital/, /Transportation of Commodities/]) await expectLoaded(page.getByRole('button', { name }), 1);
  expect(errors).toEqual([]);
});

/** The six dialog buttons of the top bar: name, icon box, the label span's box, the button's box. */
const barButtons = (page: Page) =>
  page.locator('.action-buttons-container > .btn-plain').evaluateAll((buttons) =>
    buttons.map((b) => {
      const icon = b.firstElementChild!.getBoundingClientRect();
      const label = b.querySelector('.topbar-label')!.getBoundingClientRect();
      const box = b.getBoundingClientRect();
      return {
        name: (b.textContent ?? '').trim(),
        icon: [icon.width, icon.height],
        iconRight: icon.right,
        label: { left: label.left, width: label.width },
        em: parseFloat(getComputedStyle(b).fontSize),
        size: [box.width, box.height],
      };
    })
  );

// M12b (FR-468): at 1280x720 the labels are hidden from sight (clip-path), so the one-x label check moves to 1920x1080
// where they show beside the icons; there each label starts at its icon's right + 0.28em (was: the six labels of the
// pane's full-width buttons at one x). Icons 20 x 20 (kept); buttons 32 x 32 (were 33.5 px high, full width).
test("FR-349 FR-468 the top bar's icons share one 20 px box and its buttons are 32 x 32; at 1920 px each label starts 0.28em right of its icon; a dialog's title icon is 1.25em, Game Icon or picture", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const hud = await barButtons(page);
  expect(hud.map((b) => b.name)).toEqual(['Open Warehouse', 'Open Capital', 'Open Market', 'Deal Book', 'Diplomacy', 'Transportation of Commodities']);
  expect([...new Set(hud.map((b) => b.icon.join('x')))]).toEqual(['20x20']);
  expect([...new Set(hud.map((b) => b.size.join('x')))]).toEqual(['32x32']);
  expect([...new Set(hud.map((b) => b.label.width))], 'labels hidden from sight at 1280 px').toEqual([1]);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await barButtons(page))[0].label.width).toBeGreaterThan(1);
  const wide = await barButtons(page);
  const bar = (await page.getByTestId('topbar').boundingBox())!;
  for (const b of wide) {
    expect(Math.abs(b.label.left - (b.iconRight + 0.28 * b.em)), `${b.name}: label at ${b.label.left}, icon right ${b.iconRight}`).toBeLessThanOrEqual(0.5);
    expect(b.size[1], b.name).toBe(32);
  }
  const last = await page.locator('.action-buttons-container > .btn-plain').last().boundingBox();
  expect(last!.x + last!.width).toBeLessThanOrEqual(bar.x + bar.width);
  expect([...new Set(wide.map((b) => b.icon.join('x')))]).toEqual(['20x20']);
  await page.setViewportSize({ width: 1280, height: 720 });

  // A title's icon box: the Board of Trade's interface icon (FR-664, was a Game Icon) is 1.25em of its title's font; the
  // Warehouse's picture is the City popups' banner's 48 px picture now (FR-1064)
  const titleBox = (dialog: Locator) =>
    dialog.getByRole('heading', { level: 2 }).or(dialog.getByRole('heading', { level: 3 })).first().evaluate((h) => {
      const icon = h.firstElementChild!.getBoundingClientRect();
      return { em: Math.round((icon.width / parseFloat(getComputedStyle(h).fontSize)) * 100) / 100, tag: h.firstElementChild!.tagName.toLowerCase() };
    });
  await page.getByRole('button', { name: /Open Market/ }).click();
  const board = page.getByRole('dialog', { name: 'Board of Trade' });
  expect(await titleBox(board)).toEqual({ em: 1.25, tag: 'img' });
  await board.getByRole('button', { name: 'Close Board of Trade' }).click();
  await page.getByRole('button', { name: /Open Warehouse/ }).click();
  const warehouse = page.getByRole('dialog', { name: 'Warehouse' });
  expect(await warehouse.getByTestId('popup-banner').locator('img[data-art]').evaluate((img) => [img.getAttribute('data-art'), img.getBoundingClientRect().width])).toEqual(['buildings/warehouse.png', 48]);
  await warehouse.getByRole('button', { name: 'Close Warehouse' }).click();
  expect(errors).toEqual([]);
});
