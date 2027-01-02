// FR-1760 to FR-1766 (owner 2027-01-02) at 1440x900: the Diplomacy screen: the banner, five tabs, the world map with each
// screen's pictures on it and the chosen country's page beside it, the whole dialog in the window. Each screen with Arvelia
// shown is saved to the test's output folder, or SCREENSHOT_DIR when set: g12-info.png, g12-overtures.png, g12-grants.png,
// g12-policies.png.
import type { TestInfo } from '@playwright/test';
import { pairKey } from '../src/app/engine/diplomacy/relations';
import { expect, startSeededGame, test, type Page, showCountry, showDiplomacyTab } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

const SCREENS = [
  ['info', 'Information'],
  ['overtures', 'Treaties'],
  ['grants', 'Grants'],
  ['policies', 'Trade'],
] as const;

async function openDiplomacy(page: Page) {
  await startSeededGame(page, (game) => {
    // Our consulate and embassy in Arvelia with a subsidy and a standing grant, a boycott of Lorran
    const arvelia = game.diplomacy[pairKey('nation-1', 'minor-1')];
    Object.assign(arvelia, { consulates: ['nation-1'], embassies: ['nation-1'], subsidies: { 'nation-1': 25 }, lockedGrants: { 'nation-1': 1000 } });
    Object.assign(game.diplomacy[pairKey('nation-1', 'minor-3')], { boycotts: ['nation-1'] });
  });
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Diplomacy/ });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('FR-1760 to FR-1766 the Diplomacy screen at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('each screen: its tab, the map with its pictures, the page of the country clicked; the dialog fits', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    const dialog = await openDiplomacy(page);
    const tabs = dialog.getByRole('tablist', { name: 'Diplomacy screens' });
    await expect(tabs.getByRole('tab')).toHaveText([...SCREENS.map(([, label]) => label), 'Military']); // FR-1104: the fifth, its own spec
    await expect(dialog.getByTestId('popup-banner').getByRole('heading', { level: 2 })).toHaveText(/^Diplomacy/);

    for (const [id, label] of SCREENS) {
      await tabs.getByRole('tab', { name: label, exact: true }).click();
      const map = dialog.getByRole('group', { name: `${label} map` });
      await expect(map).toBeVisible();
      // FR-1761: the country clicked keeps its page from tab to tab; Grants has a page of its own with that country under it
      if (id !== 'grants') await showCountry(page, 'Arvelia');
      const beside = dialog.getByTestId(id === 'grants' ? 'page-grants' : 'page-minor-1');
      await expect(beside).toBeVisible();
      if (id === 'grants') await expect(beside.getByTestId('grants-country')).toContainText('Arvelia');
      await expect.poll(() => dialog.locator('img').evaluateAll((imgs) => imgs.filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).length)).toBe(0);
      await page.screenshot({ path: shotPath(testInfo, `g12-${id}.png`) });
      // The dialog in the window, the map the larger part and the page beside it, both inside the case
      const [d, m, b] = await Promise.all([dialog.boundingBox(), map.boundingBox(), beside.boundingBox()]);
      expect(d!.y >= 0 && d!.y + d!.height <= 900).toBe(true);
      expect(m!.width).toBeGreaterThan(b!.width);
      expect(m!.height).toBeGreaterThanOrEqual(600);
      expect(b!.x).toBeGreaterThanOrEqual(m!.x + m!.width);
      expect(b!.y + b!.height).toBeLessThanOrEqual(d!.y + d!.height);
    }

    // FR-1069: the map carries each screen's pictures
    await tabs.getByRole('tab', { name: 'Trade', exact: true }).click();
    await expect(dialog.locator('[data-annotation-for="minor-1"] [data-badge="subsidy"]')).toContainText('25%');
    await expect(dialog.locator('[data-annotation-for="minor-3"] [data-badge="boycott"]')).toHaveCount(1);
    // FR-1068, FR-1760: Valdoria in its flag colour, softened with parchment; Arvelia in parchment
    const fill = (id: string) => dialog.locator(`[data-country="${id}"] path`).evaluate((p) => getComputedStyle(p).fill);
    expect(await fill('nation-2')).toMatch(/^color\(srgb 0\.4[23]\d* 0\.61\d* 0\.8[23]\d*/);
    expect(await fill('minor-1')).toMatch(/^color\(srgb 0\.92\d* 0\.87\d* 0\.77/);
    expect(errors).toEqual([]);
  });

  test('FR-1067 the keyboard moves between the tabs; FR-1765 a click on a subsidy step sends its order at once', async ({ page }) => {
    const dialog = await openDiplomacy(page);
    const tabs = dialog.getByRole('tablist', { name: 'Diplomacy screens' });
    await tabs.getByRole('tab', { name: 'Information' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'Treaties', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(tabs.getByRole('tab', { name: 'Military', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.getByRole('tab', { name: 'Trade', exact: true })).toBeFocused();
    await showDiplomacyTab(page, 'Trade');
    await showCountry(page, 'Arvelia');
    await expect(dialog.getByRole('slider', { name: 'Our subsidy' })).toHaveAttribute('aria-valuetext', '25%');
    await dialog.getByTestId('action-Subsidy 50%').click();
    await expect(dialog.getByTestId('action-Subsidy 50%')).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByTestId('ordered').locator('title')).toContainText('Arvelia: Trade policy: subsidy 50%');
    await expect(dialog.locator('[data-annotation-for="minor-1"] [data-badge="subsidy"]')).toContainText('50%');
  });

  test('FR-1766 a good picked on Trade by good shows its sellers and buyers on the map; FR-1690 the scales lead to the Board', async ({ page }) => {
    const dialog = await openDiplomacy(page);
    await showDiplomacyTab(page, 'Trade');
    await dialog.getByRole('button', { name: 'By good' }).click();
    const panel = dialog.getByTestId('page-policies');
    const goods = panel.getByTestId('goods-picker').getByRole('button');
    const marks = dialog.locator('[data-badge="sells"], [data-badge="buys"]');
    await expect(marks).toHaveCount(0);
    for (let i = 0; i < (await goods.count()) && (await marks.count()) === 0; i++) await goods.nth(i).click();
    expect(await marks.count()).toBeGreaterThan(0);
    await expect(panel.getByTestId('who-trades')).toBeVisible();
    await panel.getByRole('button', { name: 'Back to the Board of Trade' }).click();
    const board = page.getByRole('dialog', { name: /^Board of Trade/ });
    await expect(board).toBeVisible();
    await expect(dialog).toBeHidden();
    // FR-1679: and the good's card on the Board (FR-1697) leads here, with its good picked
    await board.getByRole('button', { name: 'Who trades Coal' }).click();
    await expect(board).toBeHidden();
    await expect(panel.getByTestId('good-coal')).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByTestId('who-trades')).toContainText('Coal');
  });
});
