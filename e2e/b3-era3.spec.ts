import { test, expect, startSeededGame } from './seededGame';

// FR-862, FR-864 (roadmap B3) in the running app: a game whose Testland owns Machine Guns, Internal Combustion and Large
// Artillery, with armaments and Fuel in its warehouse. The Armoury shows the seven era-3 cards; Armor costs 4 fuel and
// lists a Fuel line under At hand; recruiting one reserves its 4 fuel.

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
  await expect(armoury.getByRole('article')).toHaveCount(7);
  for (const name of ['Rangers', 'Infantry', 'Machine Gunners', 'Mech. Infantry', 'Armor', 'Mech. Artillery', 'Railroad Guns']) {
    await expect(armoury.getByRole('article', { name, exact: true })).toBeVisible();
  }
  const armor = armoury.getByRole('article', { name: 'Armor', exact: true });
  await expect(armor.getByRole('list', { name: 'Cost' }).getByRole('listitem')).toHaveText(['1 trained worker', '10 armaments', '4 fuel', '$9,000']);
  await expect(armor.getByRole('list', { name: 'At hand' })).toContainText('Fuel: 6 in warehouse');
  await armor.getByRole('button', { name: 'Recruit one more Armor' }).click();
  await expect(armor.getByTestId('count')).toHaveText('1');
  await expect(armor.getByRole('list', { name: 'At hand' })).toContainText('Fuel: 6 in warehouse, 4 reserved by this order');
});
