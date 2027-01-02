import { WARSHIPS } from '../src/app/definisions/ships';
import { pairKey } from '../src/app/engine';
import { homeApproach } from '../src/app/engine/navy/fleets';
import { expect, startSeededGame, test, openHelp } from './seededGame';

// FR-670 (M18r): Testland's Frigate holds Valdoria's home approach uncontested in a war Testland started, and Valdoria
// trades with every minor through its consulates. After two turns the News names the merchants our squadron caught, and
// the line opens the "Enemy Merchants Intercepted!" report.

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-670 a blockade catches enemy merchants and the News opens the interception report', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startSeededGame(page, (game) => {
    const war = pairKey('nation-1', 'nation-2');
    game.diplomacy[war] = { ...game.diplomacy[war], war: { since: 1, aggressors: ['nation-1'] } };
    for (const minor of game.minorNations) {
      const key = pairKey('nation-2', minor.id);
      game.diplomacy[key] = { ...game.diplomacy[key], consulates: ['nation-2'] };
    }
    const approach = homeApproach(game, 'nation-2')!;
    game.fleets = [{ id: 'fleet-blockade', ownerNationId: 'nation-1', name: 'Frigates', location: approach.seaId, approach,
      aggression: 'normal', ships: [{ ...WARSHIPS.frigate, id: 'ship-blockade', experience: 0 }] }];
  });
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');
  await page.getByRole('button', { name: 'Advance Turn' }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '2');
  // On seed 1 Valdoria's one purchase of turn 1 gets through (an even chance); on turn 2 the squadron catches one
  await page.getByRole('button', { name: 'Advance Turn' }).click();
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '3');

  await openHelp(page); // FR-1309: the news, alerts and groups sit in the Help tab
  const line = page.getByRole('button', { name: /^Our squadron intercepted Valdoria's merchants off / }).first();
  await expect(line).toBeVisible();
  await line.click();
  const report = page.getByRole('dialog', { name: 'Enemy Merchants Intercepted!' });
  await expect(report).toBeVisible();
  const first = report.getByTestId('interception').first();
  await expect(first).toContainText("Testland's task force of 1 vessel, under orders to blockade.");
  await expect(first).toContainText(/Valdoria: (buying|selling) \d+ /);
  await report.getByRole('button', { name: 'Close Enemy Merchants Intercepted' }).click();
  await expect(report).toBeHidden();
  expect(errors).toEqual([]);
});
