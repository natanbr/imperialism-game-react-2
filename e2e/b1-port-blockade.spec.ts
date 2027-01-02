import { WARSHIPS } from '../src/app/definisions/ships';
import { pairKey } from '../src/app/engine';
import { homeApproach } from '../src/app/engine/navy/fleets';
import { expect, startSeededGame, test } from './seededGame';

// FR-821, FR-822 (roadmap B1): Valdoria, at war with us, holds our capital's home approach with a Frigate. The capital's
// lighthouse is red and named for the blockader, Valdoria's own capital shows a green one, and Tile Info on our capital
// names the squadron and says our merchants must run the blockade (no other port of ours is open).

test.use({ viewport: { width: 1280, height: 720 } });

test('FR-821 FR-822 a blockaded capital shows a red lighthouse and Tile Info names the blockade', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await startSeededGame(page, (game) => {
    const war = pairKey('nation-1', 'nation-2');
    game.diplomacy[war] = { ...game.diplomacy[war], war: { since: 1, aggressors: ['nation-2'] } };
    const approach = homeApproach(game, 'nation-1')!;
    game.fleets = [{ id: 'fleet-blockade', ownerNationId: 'nation-2', name: 'Frigates', location: approach.seaId, approach,
      aggression: 'normal', ships: [{ ...WARSHIPS.frigate, id: 'ship-blockade', experience: 0 }] }];
  });
  await expect(page.getByTestId('turn-indicator')).toHaveAttribute('data-turn', '1');

  const capital = page.locator('[data-testid="tile"][data-tile-id="2-9"]');
  await expect(capital).toBeInViewport({ timeout: 15000 });
  const light = capital.getByTestId('port-lighthouse');
  await expect(light).toHaveAttribute('data-port-state', 'blockaded');
  await expect(light).toHaveAttribute('aria-label', 'Sea route blockaded by Valdoria');
  await expect(page.locator('[data-testid="port-lighthouse"][data-port-state="open"]').first()).toBeAttached();

  await capital.click({ position: { x: 21, y: 30 } });
  const routes = page.getByTestId('tile-sea-route');
  await expect(routes.first()).toContainText("Sea route: blockaded by Valdoria's squadron of 1 vessel off ");
  await expect(routes.nth(1)).toHaveText('No open port: our merchants must run the blockade.');
  expect(errors).toEqual([]);
});
