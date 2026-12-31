// FR-1067 to FR-1074 (roadmap G12): the Diplomacy screen like the original at 1440x900: the banner, four file-card tabs on
// the case, the map in clear flag colours with each screen's pictures on it, the slim countries list beside it and the
// selected country's band under it, the whole dialog in the window. Each screen with Arvelia selected is saved to the test's
// output folder, or SCREENSHOT_DIR when set: g12-info.png, g12-overtures.png, g12-grants.png, g12-policies.png.
// Re-recorded by FR-1107 to FR-1109 (Q-24 answer C): our side's band (its action tiles) stands under the map on every
// screen; a click on Arvelia shows Arvelia's side, and an action is picked first, then applied with a click on the map.
import type { TestInfo } from '@playwright/test';
import { pairKey } from '../src/app/engine/diplomacy/relations';
import { expect, startSeededGame, test, type Page } from './seededGame';

const shotPath = (testInfo: TestInfo, name: string) => (process.env.SCREENSHOT_DIR ? `${process.env.SCREENSHOT_DIR}/${name}` : testInfo.outputPath(name));

const SCREENS = [
  ['info', 'Information'],
  ['overtures', 'Diplomatic'],
  ['grants', 'Relationships'],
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

test.describe('FR-1067 to FR-1074 the Diplomacy screen at 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('each screen: file-card tab, flag-colour map with its pictures, the band for the selected country; the dialog fits', async ({ page }, testInfo) => {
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
      // FR-1109: our side's band first, with the screen's action tiles
      await expect(dialog.getByTestId('band-title')).toHaveText(`${label}: Our orders (Testland)`);
      const bandFits = async (testId: string) => {
        // The dialog in the window, the map at least 330 px high, the band under it (FR-1682) and not cut by the case
        const [d, m, b] = await Promise.all([dialog.boundingBox(), map.boundingBox(), dialog.getByTestId(testId).boundingBox()]);
        expect(d!.y >= 0 && d!.y + d!.height <= 900).toBe(true);
        expect(m!.height).toBeGreaterThanOrEqual(330);
        expect(b!.y).toBeGreaterThanOrEqual(m!.y + m!.height);
        expect(b!.y + b!.height).toBeLessThanOrEqual(d!.y + d!.height);
      };
      await bandFits('our-orders-band');
      // The name over the land is what a player clicks; it selects as the land does (FR-752), showing Arvelia's side (FR-1107)
      await map.locator('[data-annotation-for="minor-1"] text').first().click();
      await expect(dialog.getByRole('tabpanel', { name: 'Arvelia', exact: true })).toBeVisible();
      await expect(dialog.getByTestId('band-title')).toHaveText(`${label}: Arvelia`);
      await expect.poll(() => dialog.locator('img').evaluateAll((imgs) => imgs.filter((i) => !((i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).length)).toBe(0);
      await page.screenshot({ path: shotPath(testInfo, `g12-${id}.png`) });
      await bandFits('subject-minor-1');
      await dialog.getByTestId('our-orders').click();
    }

    // FR-1069: the map carries each screen's pictures
    await tabs.getByRole('tab', { name: 'Trade', exact: true }).click();
    await expect(dialog.locator('[data-annotation-for="minor-1"] [data-badge="subsidy"]')).toContainText('25%');
    await expect(dialog.locator('[data-annotation-for="minor-3"] [data-badge="boycott"]')).toHaveCount(1);
    // FR-1068: Valdoria in its clear flag colour, Arvelia in parchment
    const fill = (id: string) => dialog.locator(`[data-country="${id}"] path`).evaluate((p) => getComputedStyle(p).fill);
    expect(await fill('nation-2')).toBe('rgb(74, 138, 214)');
    expect(await fill('minor-1')).toBe('rgb(237, 220, 188)');
    expect(errors).toEqual([]);
  });

  test('FR-1067 the keyboard moves between the file cards; FR-1073 a subsidy step sends its order at once', async ({ page }) => {
    const dialog = await openDiplomacy(page);
    const tabs = dialog.getByRole('tablist', { name: 'Diplomacy screens' });
    await tabs.getByRole('tab', { name: 'Information' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'Diplomatic', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(tabs.getByRole('tab', { name: 'Military', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.getByRole('tab', { name: 'Trade', exact: true })).toBeFocused();
    // FR-1107: on our own side the step is picked first (pressed), then a click on Arvelia on the map applies it
    const panel = dialog.getByTestId('our-orders-band');
    await panel.getByTestId('action-Subsidy 50%').click();
    await expect(panel.getByTestId('action-Subsidy 50%')).toHaveAttribute('aria-pressed', 'true');
    await dialog.locator('[data-annotation-for="minor-1"] text').first().click();
    await expect(dialog.getByTestId('ordered').locator('title')).toContainText('Arvelia: Trade policy: subsidy 50%');
    await expect(dialog.locator('[data-annotation-for="minor-1"] [data-badge="subsidy"]')).toContainText('50%');
  });

  test('FR-1688, FR-1689 a good picked on the Trade screen shows its sellers and buyers on the map; FR-1690 the scales lead to the Board', async ({ page }) => {
    const dialog = await openDiplomacy(page);
    await dialog.getByRole('tab', { name: 'Trade', exact: true }).click();
    const panel = dialog.getByTestId('our-orders-band');
    const goods = panel.getByTestId('goods-picker').getByRole('button');
    const marks = dialog.locator('[data-badge="sells"], [data-badge="buys"]');
    await expect(marks).toHaveCount(0);
    for (let i = 0; i < (await goods.count()) && (await marks.count()) === 0; i++) await goods.nth(i).click();
    expect(await marks.count()).toBeGreaterThan(0);
    await expect(panel.getByTestId('who-trades')).toBeVisible();
    await expect(panel.getByTestId('action-Boycott')).toHaveCount(0);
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
