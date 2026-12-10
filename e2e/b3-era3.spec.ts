import { test, expect, startSeededGame } from './seededGame';

// FR-862, FR-864 (roadmap B3) in the running app: a game whose Testland owns Machine Guns, Internal Combustion and Large
// Artillery, with armaments and Fuel in its warehouse. The Armoury shows the seven era-3 tiles; Armor costs 4 Fuel, shown
// once as "4 (6)" (FR-1056); recruiting one takes its 4 Fuel: "4 (2)" and "Training: 1".

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-862 FR-864 the Armoury offers the era-3 regiments and their Fuel', async ({ page }) => {
  await startSeededGame(page, (game) => {
    const us = game.nations[0];
    us.technologies = [...(us.technologies ?? []), 'breechLoadingRifles', 'machineGuns', 'internalCombustion', 'largeArtillery'];
    us.warehouse = { ...us.warehouse, armaments: 12, fuel: 6 };
  });
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.getByRole('button', { name: /Open Capital/ }).click();
  const capital = page.getByRole('dialog', { name: /Capital/ });
  await capital.getByRole('button', { name: 'Armoury' }).click();
  const armoury = page.getByRole('dialog', { name: 'Armoury' });
  await expect(armoury).toBeVisible();
  const tiles = armoury.getByRole('list', { name: 'Regiments' });
  await expect(tiles.getByRole('listitem')).toHaveCount(7);
  for (const name of ['Rangers', 'Infantry', 'Machine Gunners', 'Mech. Infantry', 'Armor', 'Mech. Artillery', 'Railroad Guns']) {
    await expect(tiles.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await tiles.getByRole('button', { name: 'Armor', exact: true }).click();
  const info = armoury.getByTestId('unit-info');
  await expect(info.getByRole('list', { name: 'Cost' }).getByRole('listitem').nth(2)).toHaveAttribute('title', 'Fuel: 4 needed, 6 left');
  await expect(info.getByTestId('input-amount')).toHaveText([/^1 \(\d+\)$/, '10 (12)', '4 (6)', /^2 \(\d+\)$/]); // FR-1085: the trained worker's 2 labour last
  await expect(info.getByTestId('unit-price')).toHaveText('$9,000');
  await tiles.getByRole('button', { name: 'Recruit one more Armor' }).click();
  await expect(tiles.getByTestId('count-armor')).toHaveText('1');
  await expect(info.getByTestId('input-amount').nth(2)).toHaveText('4 (2)');
  await expect(info.getByTestId('unit-ordered')).toHaveText('Training: 1');
});
