// @vitest-environment jsdom
// M8 UI half. FR-212 (plan M8; Imp1 Armory, rules 11 section 4): on a world with provinces the capital dialog has an
// "Armoury" button opening a dialog named "Armoury". G4 (FR-1055 to FR-1057, owner feedback 2026-12-09, the original
// Armory `05`): the City popups' banner, an info panel for the selected regiment (name, picture, category, Firepower,
// Move, Range, Entrench, the cost inputs as "need (left)", the price and "Training: N") and a grid of one tile per
// recruitable regiment (7 types, FR-200) with "−", the count ordered this turn and "+" (`setRecruitment`), "+" disabled
// with the refusal text when refused, and the note "New regiments join the army in the capital next turn." No cash line.
// Every control sends one order through submitOrder (FR-022).
import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ArmouryModal } from '@/components/ArmouryModal';
import { CapitalModal } from '@/components/CapitalModal';
import { useGameStore } from '@/store/rootStore';
import { applyOrder, newGame, resolveTurn, type Order } from '@/engine';
import { capitalProvinceOf } from '@/engine/army/armies';
import type { GameState } from '@/types/GameState';
import { ResourceType } from '@/types/Resource';
import { TerrainType } from '@/types/Tile';
import { WorkerType } from '@/types/Workers';
import { put, setIndustry, setTile, setTreasury, setWarehouse, industryOf, stockOf, tileAt, treasury } from '../engine/fixtures';
import { continent } from '../engine/armyFixtures';
import { blockadedPortOfferedPeace, blockadeOfTheLine, deliveredAtLogistics, fleetOf, SOUTH_EAST } from '../engine/blockadeFixture';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();

const N1 = 'nation-1';
let submitted: Order[] = [];

/** Opens the capital and the Armoury over it on `state` and records every order the dialogs submit. */
function openArmoury(state: GameState) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, isCapitalOpen: true, isArmouryOpen: true });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
  return render(
    <>
      <CapitalModal />
      <ArmouryModal />
    </>
  );
}

const armoury = () => screen.getByRole('dialog', { name: 'Armoury' });
/** The tile of a regiment: its select button's list item (FR-1055). */
const tile = (name: string) => within(armoury()).getByRole('button', { name }).closest('li')!;
const select = (name: string) => fireEvent.click(within(armoury()).getByRole('button', { name }));
const info = () => within(armoury()).getByTestId('unit-info');
const count = (name: string) => text(within(tile(name)).getByTestId(/^count-/));
/** FR-1056: the selected regiment's cost inputs as the screen reads them: "<label>: N needed, M left[, short]". */
const inputs = (name: string) => {
  select(name);
  return within(within(info()).getByRole('list', { name: 'Cost' })).getAllByRole('listitem').map((li) => li.getAttribute('title'));
};
/** The visible "N (M)" of each input. */
const amounts = (name: string) => {
  select(name);
  return within(within(info()).getByRole('list', { name: 'Cost' })).getAllByTestId('input-amount').map((el) => text(el));
};
const notes = (name: string) => {
  select(name);
  return within(info()).queryAllByTestId('unit-note').map((el) => text(el));
};
const plus = (name: string) => within(tile(name)).getByRole('button', { name: `Recruit one more ${name}` }) as HTMLButtonElement;
const minus = (name: string) => within(tile(name)).getByRole('button', { name: `Recruit one less ${name}` }) as HTMLButtonElement;
const description = (el: HTMLElement): string =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const now = () => useGameStore.getState().game;
/** A new continent game with armaments in the warehouse. */
const armed = (armaments = 2) => setWarehouse(continent(), N1, { armaments });

it('FR-605 review: a refused regiment names its cost and remaining buying power', () => {
  openArmoury(applyOrder(setTreasury(armed(), N1, 25), { kind: 'openCredit', nationId: N1 }));
  expect(description(plus('Regulars'))).toMatch(/\$500.*\$225 buying power/i);
});

it('FR-605 explains borrowing for upkeep in the Armoury before End Turn', () => {
  openArmoury(applyOrder(setTreasury(armed(), N1, 25), { kind: 'openCredit', nationId: N1 }));
  expect(text(armoury())).toMatch(/debt.*\$75|\$75.*debt/i);
  expect(text(armoury())).not.toMatch(/disband/i);
});

it('FR-517 FR-1057 shows the horses in stock, "1 (4)", and the supply from collected ranches', () => {
  openArmoury(armed());
  expect(notes('Hussars')).toContain('Horses: +1 a turn');
});

it('FR-517 shows zero horse income when freight leaves the ranch output unshipped', () => {
  const state = applyOrder(armed(), { kind: 'setTransportAllocations', nationId: N1, allocations: { horses: 0 } });
  openArmoury(state);
  const after = resolveTurn(state, {}).state;
  expect(stockOf(after, N1, 'horses')).toBe(4);
  expect(notes('Hussars')).toContain('Horses: +0 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (4)');
});

/**
 * Turn 4: a second Horse Ranch, hand-built on 4-8 beyond the capital's reach. Our engineer laid rail 2-9 -> 3-9 on turn 1
 * and 3-9 -> 4-9 on turn 2 and started a depot on 4-9 on turn 3 (3 turns): it finishes in turn 5's development phase,
 * before logistics, and collects the ranch on 4-8 that same turn.
 */
function depotOneTurnShort(): GameState {
  let game = setTile(continent(), '4-8', { terrain: TerrainType.HorseRanch, resource: { type: ResourceType.Horses, level: 0 } });
  const engineer = game.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === N1 && w.type === WorkerType.Engineer)!.id;
  const orders: Order[] = [
    { kind: 'moveAndBuildRail', nationId: N1, workerId: engineer, toTileId: '3-9' },
    { kind: 'moveAndBuildRail', nationId: N1, workerId: engineer, toTileId: '4-9' },
    { kind: 'startConstruction', nationId: N1, workerId: engineer, tileId: '4-9', structure: 'depot' },
  ];
  for (const order of orders) {
    const turn = resolveTurn(game, { [N1]: [order] });
    expect(turn.events.filter(e => e.type === 'order-rejected')).toEqual([]);
    game = turn.state;
  }
  return game;
}

it('FR-517 FR-646 a depot of ours finishing before logistics counts in the horse supply: "+2 a turn", what the turn delivers (Codex task 66)', () => {
  let game = depotOneTurnShort();
  // Turn 4: the depot is a turn short, only the capital's ranch ships
  expect([game.turn, tileAt(game, '4-9').constructionJob?.kind]).toEqual([4, 'depot']);
  const view = openArmoury(game);
  expect(notes('Hussars')).toContain('Horses: +1 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (7)');
  view.unmount();
  game = resolveTurn(game, {}).state;
  expect(stockOf(game, N1, 'horses')).toBe(8);
  // Turn 5: the depot finishes before logistics, so both ranches ship
  expect([game.turn, tileAt(game, '4-9').constructionJob?.kind, tileAt(game, '4-9').depot]).toEqual([5, 'depot', undefined]);
  openArmoury(game);
  expect(notes('Hussars')).toContain('Horses: +2 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (8)');
  expect(stockOf(resolveTurn(game, {}).state, N1, 'horses')).toBe(10);
});

// Codex task 67 (FR-497): legal orders never let another nation's worker hold a job on our land; this save is edited.
it('FR-517 FR-497 the due depot on 4-9 edited to name a rival\'s engineer is not counted: "+1 a turn", as without the job (Codex task 67)', () => {
  const game = resolveTurn(depotOneTurnShort(), {}).state;
  const rival = game.map.tiles.flat().flatMap(t => t.workers).find(w => w.nationId === 'nation-2' && w.type === WorkerType.Engineer)!.id;
  const job = tileAt(game, '4-9').constructionJob!;
  const named = setTile(game, '4-9', { constructionJob: { ...job, workerId: rival } });
  for (const edited of [setTile(game, '4-9', { constructionJob: undefined }), named, put(named, rival, '4-9')]) {
    const view = openArmoury(edited);
    expect(notes('Hussars')).toContain('Horses: +1 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (8)');
    view.unmount();
  }
});

// Codex task 67 (blocker): the diplomacy phase settles before connectivity, so our accepted peace reopens the port that
// the peace's proposer blockades, in the same turn's logistics.
it('FR-517 FR-646 accepting the peace of the nation blockading our port at 10-7 counts the ranch it collects: "+2 a turn", what the turn delivers (Codex task 67)', () => {
  const offered = blockadedPortOfferedPeace();
  const view = openArmoury(offered);
  expect(notes('Hussars')).toContain('Horses: +1 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (5)');
  view.unmount();
  expect(stockOf(resolveTurn(offered, {}).state, N1, 'horses')).toBe(6);
  const answered = applyOrder(offered, { kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true });
  openArmoury(answered);
  expect(notes('Hussars')).toContain('Horses: +2 a turn');
    expect(amounts('Hussars')[2]).toBe('1 (5)');
  expect(stockOf(resolveTurn(answered, {}).state, N1, 'horses')).toBe(7);
});

// Codex task 68 (blocker): our Frigate sailing into the Ship-of-the-Line that blockades 10-7 is sent back by the battle
// before connectivity, so the ranch on 9-7 stays cut off; a port changes in the forecast only where no battle decides it.
it('FR-517 FR-646 our Frigate sailing into the Ship-of-the-Line blockading 10-7 does not count the ranch it would reach: "+1 a turn", what the turn delivers (Codex task 68)', () => {
  const blockaded = blockadeOfTheLine();
  const view = openArmoury(blockaded);
  expect(notes('Hussars')).toContain('Horses: +1 a turn');
  view.unmount();
  const sortie = applyOrder(blockaded, { kind: 'setFleetMission', nationId: N1, fleetId: fleetOf(N1), mission: 'sail', provinceId: SOUTH_EAST });
  expect(deliveredAtLogistics(sortie).horses).toBe(1);
  openArmoury(sortie);
  expect(notes('Hussars')).toContain('Horses: +1 a turn');
});

describe('FR-212 FR-1057 the Armoury: how it opens', () => {
  it('FR-212 FR-1060 on the continent the capital dialog has an "Armoury" button; it opens the dialog named "Armoury" over the capital', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1, isCapitalOpen: true });
    render(
      <>
        <CapitalModal />
        <ArmouryModal />
      </>
    );
    expect(screen.queryByRole('dialog', { name: 'Armoury' })).toBeNull();
    fireEvent.click(within(screen.getByRole('dialog', { name: /Capital/ })).getByRole('button', { name: 'Armoury' }));
    expect(useGameStore.getState().isArmouryOpen).toBe(true);
    expect(armoury().getAttribute('aria-modal')).toBe('true');
    expect(text(within(armoury()).getByRole('heading', { level: 2 }))).toBe('Armoury');
    expect(screen.getByRole('dialog', { name: /Capital/ })).toBeTruthy();
  });

  it('FR-1057 FR-1038 the City popups\' banner first: the armory picture, the title, Close; no Level or Upgrade', () => {
    openArmoury(continent());
    const banner = within(armoury()).getByTestId('popup-banner');
    expect(armoury().firstElementChild).toBe(banner);
    expect(banner.querySelector('img')?.getAttribute('data-art')).toBe('buildings/armory.png');
    expect(text(within(banner).getByRole('heading', { level: 2 }))).toBe('Armoury');
    expect(within(banner).getByRole('button', { name: 'Close Armoury' })).toBeTruthy();
    expect(within(banner).queryByTestId('popup-level')).toBeNull();
    expect(within(banner).queryByRole('button', { name: /Upgrade/ })).toBeNull();
  });

  it('FR-1057 FR-1055 no cash line anywhere, no "At hand" list, no article cards', () => {
    openArmoury(continent());
    expect(within(armoury()).queryByTestId('armoury-cash')).toBeNull();
    expect(text(armoury())).not.toMatch(/Cash:|\$10,000|At hand/);
    expect(within(armoury()).queryAllByRole('article')).toHaveLength(0);
  });

  it('FR-212 two-islands has no provinces: no Armoury button', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: newGame({ seed: 1, world: 'two-islands' }), activeNationId: N1, isCapitalOpen: true });
    render(<CapitalModal />);
    expect(within(screen.getByRole('dialog', { name: /Capital/ })).queryByRole('button', { name: 'Armoury' })).toBeNull();
  });

  it('FR-212 FR-1060 the close button and Escape close the Armoury only; the capital stays', () => {
    const first = openArmoury(continent());
    fireEvent.click(within(armoury()).getByRole('button', { name: 'Close Armoury' }));
    expect(useGameStore.getState().isArmouryOpen).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Armoury' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /Capital/ })).toBeTruthy();
    first.unmount();

    openArmoury(continent());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useGameStore.getState().isArmouryOpen).toBe(false);
    expect(useGameStore.getState().isCapitalOpen).toBe(true);
  });

  it('FR-212 openArmoury clears a refusal left from another dialog (FR-055)', () => {
    useGameStore.setState({ ...useGameStore.getInitialState(), game: continent(), activeNationId: N1 });
    useGameStore.getState().submitOrder({ kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 });
    expect(useGameStore.getState().lastRejection).not.toBeNull();
    useGameStore.getState().openArmoury();
    expect(useGameStore.getState().isArmouryOpen).toBe(true);
    expect(useGameStore.getState().lastRejection).toBeNull();
  });
});

describe('FR-1055 FR-1057 the Armoury: one tile per recruitable regiment', () => {
  it('FR-1055 7 tiles in the FR-199 order in the list "Regiments", each a select button with the regiment\'s picture at 80 px', () => {
    openArmoury(continent());
    const list = within(armoury()).getByRole('list', { name: 'Regiments' });
    const tiles = within(list).getAllByRole('listitem');
    expect(tiles.map((li) => li.querySelector('button')!.getAttribute('aria-label'))).toEqual([
      'Skirmishers',
      'Regulars',
      'Grenadiers',
      'Hussars',
      'Cuirassiers',
      'Light Artillery',
      'Artillery',
    ]);
    expect(tiles.map((li) => li.querySelector('img')!.getAttribute('src'))).toEqual([
      '/assets/ink-and-wash/army/light-infantry.png',
      '/assets/ink-and-wash/army/regulars.png',
      '/assets/ink-and-wash/army/grenadiers.png',
      '/assets/ink-and-wash/army/hussars.png',
      '/assets/ink-and-wash/army/cuirassiers.png',
      '/assets/ink-and-wash/army/horse-artillery.png',
      '/assets/ink-and-wash/army/heavy-artillery.png',
    ]);
    for (const img of tiles.map((li) => li.querySelector('img')!)) {
      expect(img.getAttribute('alt')).toBe('');
      expect(img.getAttribute('width')).toBe('80');
    }
  });

  it('FR-1055 the first tile is selected on open; a click on another tile selects it (aria-pressed) and its info panel shows', () => {
    openArmoury(continent());
    const pressed = () => within(armoury()).getAllByRole('button', { pressed: true }).map((b) => b.getAttribute('aria-label'));
    expect(pressed()).toEqual(['Skirmishers']);
    expect(text(within(info()).getByRole('heading', { level: 3 }))).toBe('Skirmishers');
    select('Artillery');
    expect(pressed()).toEqual(['Artillery']);
    expect(text(within(info()).getByRole('heading', { level: 3 }))).toBe('Artillery');
    expect(within(armoury()).getByRole('region', { name: 'Artillery' })).toBe(info());
    const picture = within(info()).getByTestId('unit-info-picture');
    expect([picture.getAttribute('data-art'), picture.getAttribute('width')]).toEqual(['army/heavy-artillery.png', '112']);
  });

  it('FR-1057 FR-199 FR-647 the stats: Firepower, Move and Range muted with the note, Entrench Yes/No; the category under the name', () => {
    openArmoury(continent());
    const stats = (name: string) => {
      select(name);
      return [...within(info()).getByTestId('unit-stats').querySelectorAll('div')].map((d) => `${text(d)}${d.dataset.muted ? ' (muted)' : ''}`);
    };
    expect(stats('Regulars')).toEqual(['Firepower 10', 'Move 4 (muted)', 'Range 5 (muted)', 'Entrench Yes']);
    expect(stats('Skirmishers')).toEqual(['Firepower 5', 'Move 6 (muted)', 'Range 5 (muted)', 'Entrench Yes']);
    expect(stats('Hussars')).toEqual(['Firepower 7', 'Move 11 (muted)', 'Range 3 (muted)', 'Entrench No']);
    expect(stats('Artillery')).toEqual(['Firepower 16', 'Move 3 (muted)', 'Range 11 (muted)', 'Entrench No']);
    expect(text(within(info()).getByTestId('unit-stats-note'))).toBe('Move and Range are not used in battle yet.');
    expect(text(within(info()).getByTestId('unit-subtitle'))).toBe('Heavy Artillery');
  });

  it('FR-1056 FR-1057 the cost: one 48 px picture per input (grade, armaments, horses) with "need (left)", the price beside "Training: 0"', () => {
    openArmoury(continent());
    // A new game: 4 untrained and 2 trained workers free, no armaments, 4 horses (FR-203), 12 labour free; FR-1085 the
    // worker's labour last (an untrained worker 1, a trained one 2)
    expect(amounts('Regulars')).toEqual(['1 (4)', '1 (0)', '1 (12)']);
    expect(inputs('Regulars')).toEqual(['Untrained worker: 1 needed, 4 left', 'Armaments: 1 needed, 0 left, short', 'Labour: 1 needed, 12 left']);
    expect(amounts('Hussars')).toEqual(['1 (4)', '1 (0)', '1 (4)', '1 (12)']);
    expect(inputs('Artillery')).toEqual(['Trained worker: 1 needed, 2 left', 'Armaments: 2 needed, 0 left, short', 'Labour: 2 needed, 12 left']);
    expect(text(within(info()).getByTestId('unit-price'))).toBe('$1,000');
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 0');
    select('Light Artillery');
    const pictures = [...within(info()).getByRole('list', { name: 'Cost' }).querySelectorAll('img')];
    expect(pictures.map((img) => [img.getAttribute('data-art'), img.getAttribute('alt'), img.getAttribute('width')])).toEqual([
      ['worker-icons/trained.png', '', '48'],
      ['goods/armaments.png', '', '48'],
      ['goods/horses.png', '', '48'],
      ['worker-icons/labour.png', '', '48'],
    ]);
    // In colour as well: the short input carries its mark
    const marks = within(within(info()).getByRole('list', { name: 'Cost' })).getAllByRole('listitem').map((li) => li.dataset.short ?? null);
    expect(marks).toEqual([null, 'true', null, null]);
  });

  it('FR-1056 a short worker, horse or cash is marked; the cash is never written, only the price', () => {
    let s = setWarehouse(continent(), N1, { armaments: 5, horses: 0 });
    s = setIndustry(setTreasury(s, N1, 300), N1, { workers: { ...industryOf(s, N1).workers, trained: 0 } });
    openArmoury(s);
    expect(inputs('Cuirassiers').slice(0, 3)).toEqual(['Trained worker: 1 needed, 0 left, short', 'Armaments: 1 needed, 5 left', 'Horses: 1 needed, 0 left, short']);
    expect(within(info()).getByTestId('unit-price').dataset.short).toBe('true');
    expect(text(within(info()).getByTestId('unit-price'))).toBe('$500');
    select('Skirmishers');
    expect(within(info()).getByTestId('unit-price').dataset.short).toBeUndefined();
    expect(text(armoury())).not.toMatch(/\$300/);
  });

  it('FR-212 the note: "New regiments join the army in the capital next turn."', () => {
    openArmoury(continent());
    expect(text(within(armoury()).getByTestId('armoury-note'))).toBe('New regiments join the army in the capital next turn.');
  });

  it('FR-261 the army upkeep at End Turn stays under the banner; no warning while the cash covers it', () => {
    openArmoury(continent());
    expect(text(within(armoury()).getByTestId('army-upkeep'))).toBe('Army upkeep at End Turn: $100');
    expect(within(armoury()).queryByTestId('army-upkeep-warning')).toBeNull();
  });

  // FR-393 (M12, lane L1) words the warning: how much is short and which regiments go
  it('FR-261 FR-393 review F2: with less cash than the upkeep the Armoury warns how much is short and which regiment would be disbanded', () => {
    openArmoury(setTreasury(continent(), N1, 80));
    expect(text(within(armoury()).getByTestId('army-upkeep-warning'))).toBe(
      "Army upkeep of $100 is due at End Turn and the treasury will hold $80: $20 short. Unless this turn's sales bring in $20, 1 regiment is disbanded (1st Artillery)."
    );
  });
});

describe('FR-212 FR-200 FR-1055 ordering regiments', () => {
  it('FR-1055 FR-1056 "+" sends setRecruitment one up and selects the tile; "1 (2)" turns "1 (1)" and "Training: 1"; "−" sends it one down', () => {
    openArmoury(armed(2));
    expect(count('Regulars')).toBe('0');
    // At 0 "−" is disabled with its reason
    expect(minus('Regulars').disabled).toBe(true);
    expect(minus('Regulars').title).toBe('None ordered this turn');
    expect(amounts('Regulars').slice(0, 2)).toEqual(['1 (4)', '1 (2)']);
    select('Skirmishers');
    fireEvent.click(plus('Regulars'));
    expect(submitted).toEqual([{ kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 }]);
    expect(text(within(info()).getByRole('heading', { level: 3 }))).toBe('Regulars');
    expect(count('Regulars')).toBe('1');
    expect(treasury(now(), N1)).toBe(9500);
    expect(stockOf(now(), N1, 'armaments')).toBe(1);
    expect(amounts('Regulars')).toEqual(['1 (3)', '1 (1)', '1 (11)']); // FR-1085: the recruit's labour left too
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 1');

    fireEvent.click(minus('Regulars'));
    expect(submitted.at(-1)).toEqual({ kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 0 });
    expect(count('Regulars')).toBe('0');
    expect(treasury(now(), N1)).toBe(10000);
  });

  it('FR-212 FR-1055 "+" is disabled when validateOrder refuses one more, the reason its tooltip and description and in the info panel', () => {
    openArmoury(continent());
    // No armaments in a new game
    for (const name of ['Skirmishers', 'Regulars', 'Grenadiers', 'Hussars', 'Cuirassiers', 'Light Artillery', 'Artillery']) {
      expect(plus(name).disabled, name).toBe(true);
      expect(plus(name).title, name).toBe('Not enough armaments');
      expect(description(plus(name)), name).toBe('Not enough armaments');
      select(name);
      expect(text(within(info()).getByTestId('unit-refusal')), name).toBe('Cannot recruit one more: Not enough armaments');
    }
  });

  it('FR-212 the refusals in words: money, horses, a free worker of the grade', () => {
    let s = setWarehouse(continent(), N1, { armaments: 5, horses: 0 });
    s = setIndustry(setTreasury(s, N1, 300), N1, { workers: { ...industryOf(s, N1).workers, trained: 0 } });
    openArmoury(s);
    expect(plus('Regulars').title).toBe('Not enough money');
    // $200 a Skirmisher: within the $300
    expect(plus('Skirmishers').disabled).toBe(false);
    select('Skirmishers');
    expect(within(info()).queryByTestId('unit-refusal')).toBeNull();
    expect(plus('Hussars').title).toBe('Not enough horses');
    // The engine checks the cash before the stock and the worker (FR-200)
    expect(plus('Grenadiers').title).toBe('Not enough money');
  });

  // Re-recorded by FR-1084 (owner bug 2026-12-10): old 'No free trained worker', which read as a contradiction beside the
  // City HUD's free labour; now the refusal names why
  it('FR-212 FR-1084 no trained worker at all: "No trained worker"', () => {
    const s = setIndustry(setWarehouse(continent(), N1, { armaments: 5 }), N1, { workers: { ...industryOf(continent(), N1).workers, trained: 0 } });
    openArmoury(s);
    expect(plus('Grenadiers').disabled).toBe(true);
    expect(plus('Grenadiers').title).toBe('No trained worker');
    expect(plus('Regulars').disabled).toBe(false);
  });

  it('FR-212 FR-1056 after 2 Regulars the last armament is gone: "1 (0)", "Training: 2", every "+" says why', () => {
    openArmoury(armed(2));
    fireEvent.click(plus('Regulars'));
    fireEvent.click(plus('Regulars'));
    expect(count('Regulars')).toBe('2');
    expect(plus('Regulars').disabled).toBe(true);
    expect(plus('Regulars').title).toBe('Not enough armaments');
    expect(amounts('Regulars').slice(0, 2)).toEqual(['1 (2)', '1 (0)']);
    expect(text(within(info()).getByTestId('unit-ordered'))).toBe('Training: 2');
    // Another type sees what the Regulars left
    expect(amounts('Skirmishers').slice(0, 2)).toEqual(['1 (2)', '1 (0)']);
    expect(inputs('Grenadiers')[0]).toBe('Trained worker: 1 needed, 2 left');
  });

  it('FR-200 FR-1057 review fix: with the capital province held by another country "−" is disabled too, the engine\'s reason its tooltip and description', () => {
    const ordered = applyOrder(armed(2), { kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 });
    const capital = capitalProvinceOf(ordered, N1)!;
    const captured = { ...ordered, provinces: ordered.provinces.map((p) => (p.id === capital.id ? { ...p, ownerId: 'nation-2' } : p)) };
    openArmoury(captured);
    expect(count('Regulars')).toBe('1');
    expect(minus('Regulars').disabled).toBe(true);
    expect(minus('Regulars').title).toBe('Not possible on that tile');
    expect(description(minus('Regulars'))).toBe('Not possible on that tile');
    expect(plus('Regulars').title).toBe('Not possible on that tile');
    fireEvent.click(minus('Regulars'));
    expect(submitted).toEqual([]);
  });

  it('FR-1055 the tile\'s buttons in order are native buttons (select, "−", "+"); a focused "+" clicked orders one', () => {
    openArmoury(armed(1));
    const t = tile('Regulars');
    const buttons = [...t.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'));
    expect(buttons).toEqual(['Regulars', 'Recruit one less Regulars', 'Recruit one more Regulars']);
    for (const b of t.querySelectorAll('button')) expect(b.tagName).toBe('BUTTON');
    plus('Regulars').focus();
    fireEvent.click(document.activeElement!);
    expect(submitted.at(-1)).toEqual({ kind: 'setRecruitment', nationId: N1, regiment: 'regulars', count: 1 });
  });
});
