import { newHomeSquadron, WARSHIPS } from '../src/app/definisions/ships';
import { approachesOf } from '../src/app/engine/navy/fleets';
import { getAdjacentTiles, isOcean } from '../src/app/engine/map/mapHelpers';
import type { GameState } from '../src/app/types/GameState';
import type { Ship } from '../src/app/types/Navy';
import { expect, startSeededGame, test } from './seededGame';

test.use({ viewport: { width: 1280, height: 720 } });

// FR-696 to FR-699 (owner play-test 2026-12-02: "I don't see any ships after building them", "I don't see sea regions").
// Set SCREENSHOT_DIR to also save sea-map.png and sea-orders.png (FR-891) there.

const ship = (owner: string, type: 'frigate' | 'shipOfTheLine', n: number): Ship => {
  const { type: shipType, firepower, range, armour, hull, battleMove, speed } = WARSHIPS[type];
  return { id: `${owner}-0-${type}-${n}`, type: shipType, firepower, range, armour, hull, battleMove, speed, experience: 0 };
};

/** Two Frigates in our port, and the rival's Ship-of-the-Line blockading our capital's coast. */
function withSquadrons(game: GameState) {
  const [us, rival] = game.nations;
  const capital = game.provinces.find(p => p.ownerId === us.id && game.map.tiles.flat().some(t => t.id === p.seatTileId && t.cityId === us.cities[0]))!;
  const approach = approachesOf(game, capital.id)[0];
  game.fleets = [
    newHomeSquadron(us, [ship(us.id, 'frigate', 1), ship(us.id, 'frigate', 2)]),
    { ...newHomeSquadron(rival, [ship(rival.id, 'shipOfTheLine', 1)]), location: approach.seaId, approach },
  ];
}

test('FR-696 FR-697 FR-699 FR-890 FR-891 the sea regions are named on the map and every squadron is drawn on the water', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  let openSeaId = '';
  await startSeededGame(page, (game) => {
    withSquadrons(game);
    // Water with only water around it, off the map's edge
    openSeaId = game.map.tiles.flat().find(t => isOcean(t) && t.x > 0 && t.y > 0 && getAdjacentTiles(game.map, t.x, t.y).every(isOcean))!.id;
  });
  await expect(page.getByTestId('map-scroll')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });

  // FR-696: the nine compass seas of the continent, each named once, with the faint lines between them
  const names = page.getByTestId('sea-name');
  await expect(names).toHaveCount(9);
  await expect(names.filter({ hasText: /^Northern Sea$/ })).toHaveCount(1);
  await expect(page.getByTestId('sea-line')).toHaveCount(1);

  // FR-697: both squadrons on the water, with their ship counts and the blockade mark on the rival's
  const marks = page.getByTestId('squadron');
  await expect(marks).toHaveCount(2);
  const ours = page.getByRole('button', { name: /Testland squadron, 2 Frigates: .*Select it to sail/ });
  await expect(ours).toHaveAccessibleName(/: in port at /);
  await expect(ours.getByTestId('squadron-navigation')).toHaveCount(0);
  const port = await ours.getAttribute('data-tile-id');
  await expect(ours).toHaveText('2');
  const theirs = page.getByRole('img', { name: /squadron, 1 Ship-of-the-Line: blockade of / });
  await expect(theirs).toBeVisible();
  await expect(theirs.getByTestId('squadron-mission')).toHaveCount(1);
  // FR-1622: a ship about a tile wide (42 px here) on the open water, no box; FR-1623: one ship shows no count
  await expect(theirs).toHaveText('');
  for (const mark of [ours, theirs]) {
    expect(await mark.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopWidth])).toEqual(['rgba(0, 0, 0, 0)', '0px']);
    expect((await mark.locator('[data-testid="squadron-ship"] img').boundingBox())!.width).toBe(44);
    await expect(mark.getByTestId('squadron-flag')).toBeVisible();
  }
  for (const mark of await marks.all()) {
    const tileId = await mark.getAttribute('data-tile-id');
    await expect(page.locator(`[data-testid="tile"][data-tile-id="${tileId}"]`)).toHaveAttribute('data-terrain', /water|coast/i);
  }
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/sea-map.png` });

  // FR-890: our squadron is selected on the map (no Capital, no City); FR-1093 (replaces FR-891's orders dialog): a click
  // on a capital's coast only sails it there and holds; no dialog, the selection drops and the map line says it
  await ours.click();
  await expect(ours).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('map-status')).toContainText('Testland squadron selected.');
  // FR-1610, FR-1611: no cell of the sea is refused; open water, far from any land, names the coast and sails there
  await expect(page.locator('[data-testid="tile"][data-blocked="true"]:is([data-terrain="water"], [data-terrain="coast"])')).toHaveCount(0);
  const openSea = page.locator(`[data-testid="tile"][data-tile-id="${openSeaId}"]`);
  await expect(openSea).toHaveAttribute('title', /^Sail to .+/);
  const coast = (await openSea.getAttribute('title'))!.replace('Sail to ', '');
  await openSea.click();
  await expect(page.getByTestId('map-status')).toContainText(`Testland squadron sails to ${coast} and holds there at End Turn.`);
  await expect(ours).toHaveAttribute('aria-pressed', 'false');
  // FR-1624: at once off that coast, faded under the compass; not at its port, though it leaves only at End Turn
  await expect(ours).toHaveAccessibleName(new RegExp(`: on the way to ${coast}, .*arrives in \\d turns? \\(now in the `));
  expect(await ours.getAttribute('data-tile-id')).not.toBe(port);
  await expect(ours.getByTestId('squadron-navigation')).toBeVisible();
  await expect(ours.getByTestId('squadron-ship')).toHaveCSS('opacity', '0.55');
  await ours.click();
  await expect(ours).toHaveAttribute('aria-pressed', 'true');
  const capitalTile = page.locator('[data-testid="tile"][data-terrain="capital"]').first();
  // FR-1661: no ship over the land: "not allowed", and the click gives no order
  await expect(capitalTile).toHaveAttribute('data-blocked', 'true');
  await expect(page.locator('[data-testid="tile"]:not([data-blocked]):not([data-terrain="water"]):not([data-terrain="coast"])')).toHaveCount(0);
  await capitalTile.dispatchEvent('click');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(ours).toHaveAttribute('aria-pressed', 'true');
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/sea-orders.png` });
  expect(errors).toEqual([]);
});
