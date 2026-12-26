import { expect, startSeededGame, test } from './seededGame';

// FR-1260 to FR-1262 (roadmap J20; the original's "Help" menu, live Easy pass easy/e26): the pane's Help button opens,
// from the keyboard, one menu of the existing screens (Advice, Tips, Newspaper, Deal Book, Battle Report, Status, and FR-1401's Warehouse and Capital) under the
// button and inside the window, over the map; Escape closes it with the focus back on Help; a choice opens its screen, and closing that screen returns the focus to Help.
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('FR-1262 the Help menu: keyboard open, inside the window, Escape, then Status opens the Status dialog', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await startSeededGame(page);
      const help = page.getByRole('button', { name: 'Help', exact: true });
      await help.focus();
      await page.keyboard.press('Enter');
      const menu = page.getByRole('menu', { name: 'Help' });
      await expect(menu.getByRole('menuitem')).toHaveText(['Advice', 'Tips', 'Newspaper', 'Deal Book', 'Battle Report', 'Status', 'Warehouse', 'Capital']);
      await expect(menu.getByRole('menuitem', { name: 'Advice' })).toBeFocused();
      // under its button, inside the window
      const box = (await menu.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y).toBeGreaterThanOrEqual((await help.boundingBox())!.y + (await help.boundingBox())!.height);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      // the menu is drawn over the map: the topmost element at its centre is one of its items
      const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role="menu"]') !== null, [box.x + box.width / 2, box.y + box.height / 2]);
      expect(onTop).toBe(true);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(help).toBeFocused();

      await page.keyboard.press('ArrowUp');
      await expect(menu.getByRole('menuitem', { name: 'Capital' })).toBeFocused();
      for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowUp');
      await expect(menu.getByRole('menuitem', { name: 'Status' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(menu).toHaveCount(0);
      await expect(page.getByRole('dialog', { name: 'Status' })).toBeVisible();
      // FR-1261: the screen opens from Help, so closing it by Escape gives the focus back to Help
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Status' })).toHaveCount(0);
      await expect(help).toBeFocused();
      expect(errors).toEqual([]);
    });
  });
}
