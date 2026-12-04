// @vitest-environment jsdom
// FR-651 (M18l; Imp1 diplomatic map, rules 11 section 3.1: an Information mode that "rates Military and Industry in
// words (Poor, Fair, Good, Excellent, Awesome)"): Market -> Trade policies offers Information beside the other modes, on
// the same map and List. Each country shows the provinces it owns, Military as a word from its land strength against
// ours (below 0.5 Poor, 0.8 Fair, 1.25 Good, 2 Excellent, else Awesome; inferred), and for a Great Power the settled
// FR-610 industry placing. NR-041: a read of settled facts only.
// FR-881 (owner 2026-12-04, roadmap Q-05 "Stats strength"; changes FR-651): that strength is the Stats strength (FR-204,
// `militaryStrength`: FPN x health / 100 of the non-militia regiments), no longer the FR-226 defence of the provinces
// (which counted militia and fort protection). The words and steps are unchanged. Tests re-recorded for FR-881 say so
// in a "Re-recorded (FR-881)" comment: what each pinned before and pins now.
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TradePolicies, type MapMode } from '@/components/market/TradePolicies';
import { diplomaticCountries, MILITARY_WORDS, militaryWord } from '@/components/market/diplomaticMapView';
import { MarketModal } from '@/components/MarketModal';
import { militaryStrength, newGame, resolveTurn, transferProvince, tryApplyOrder, type Order } from '@/engine';
import { useGameStore } from '@/store/rootStore';
import type { RankRecord } from '@/store/rankHistory';
import { MILITARY_COLORS } from '@/styles/theme';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair, setWarehouse } from '../engine/fixtures';
import { addRegiments, ARVELIA, ARVELIA_P, clearArmy, NE1, NE2, relocate, SUNDMARK, SW1, SW2 } from '../engine/armyFixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
const start = () => newGame({ world: 'continent', seed: 1 });

function renderInformation(game: GameState, history?: RankRecord[]) {
  const submit = vi.fn(() => ({ ok: true as const }));
  function Policies({ state, rankings }: { state: GameState; rankings?: RankRecord[] }) {
    const [mode, setMode] = useState<MapMode>('Trade policies');
    return <TradePolicies game={state} nationId={N1} submitOrder={submit} mode={mode} onModeChange={setMode} rankHistory={rankings} />;
  }
  const rendered = render(<Policies state={game} rankings={history} />);
  mode('Information');
  return { ...rendered, submit, update: (state: GameState) => rendered.rerender(<Policies state={state} rankings={history} />) };
}
function mode(name: string) {
  const select = screen.getByRole('combobox', { name: 'Map mode' });
  fireEvent.change(select, { target: { value: (within(select).getByRole('option', { name }) as HTMLOptionElement).value } });
}
const map = () => within(screen.getByRole('group', { name: 'Information map' }));
const detail = () => text(screen.getByRole('region', { name: 'Selected country' }));
const land = (country: Element) => country.querySelector('path')!.getAttribute('fill');
const fillOf = (word: string) => MILITARY_COLORS[MILITARY_WORDS.indexOf(word as never)];
/** Each List row as its visible text, our own first. */
function listRows(): string[] {
  fireEvent.click(screen.getByRole('button', { name: 'List' }));
  const table = screen.getByRole('table', { name: 'Information by country' });
  return within(table).getAllByRole('row').slice(1).map(text);
}
/** Hand-built: Testland and Valdoria with only these regiments (the minors keep their Minutemen). */
function onlyPowerArmies(s: GameState, ours: [string, 'regulars'[]], theirs: [string, 'regulars'[]]): GameState {
  const bare = { ...s, armies: s.armies.filter(a => a.ownerId !== N1 && a.ownerId !== N2) };
  return addRegiments(addRegiments(bare, N1, ours[0], ours[1]), N2, theirs[0], theirs[1]);
}
function queued(game: GameState, order: Order) {
  const result = tryApplyOrder(game, order);
  expect(result.result).toEqual({ ok: true });
  return result.state;
}

describe('FR-651 Information on the diplomatic map', () => {
  it('FR-651 the Military word steps at 0.5, 0.8, 1.25 and 2 times our strength (inferred thresholds)', () => {
    expect(MILITARY_WORDS).toEqual(['Poor', 'Fair', 'Good', 'Excellent', 'Awesome']);
    // Their strength against ours of 100: ratios 0, 0.49, 0.5, 0.79, 0.8, 1, 1.24, 1.25, 1.99 and 2, then any against none
    const strengths = [[0, 100], [49, 100], [50, 100], [79, 100], [80, 100], [100, 100], [124, 100], [125, 100], [199, 100], [200, 100], [1, 0]];
    expect(strengths.map(([theirs, ours]) => militaryWord(theirs, ours))).toEqual(
      ['Poor', 'Poor', 'Fair', 'Fair', 'Good', 'Good', 'Good', 'Excellent', 'Excellent', 'Awesome', 'Awesome']);
  });

  it('FR-651 FR-881 equal strength reads Good and a minor without regiments Poor; map, key, List and detail agree', () => {
    // Re-recorded (FR-881): the comment said each Great Power defended with 155 (FR-226); the Stats strength (FR-204) of each
    // start army is 36 (2 Regulars and 1 Artillery), so the word is still Good. Arvelia here has no regiment
    const game = { ...start(), armies: start().armies.filter(a => a.ownerId !== ARVELIA) };
    const { submit } = renderInformation(game);
    const valdoria = map().getByRole('button', { name: /^Valdoria, Military Good, 4 provinces, Industry / });
    expect(land(valdoria)).toBe(fillOf('Good'));
    expect(valdoria.getAttribute('tabindex')).toBe('0');
    const arvelia = map().getByRole('button', { name: 'Arvelia, Military Poor, 1 province' });
    expect(land(arvelia)).toBe(fillOf('Poor'));
    // Our own country: Home on the map, not a counterpart to select
    const home = map().getByRole('img', { name: /^Testland, Home, Our forces, 4 provinces, Industry / });
    expect(home.hasAttribute('tabindex')).toBe(false);
    fireEvent.keyDown(valdoria, { key: 'Enter' });
    expect(valdoria.getAttribute('aria-pressed')).toBe('true');
    expect(detail()).toMatch(/^Information: Valdoria Provinces 4 Military Good Industry /);
    fireEvent.click(arvelia);
    expect(detail()).toBe('Information: Arvelia Provinces 1 Military Poor');
    const key = text(screen.getByRole('group', { name: 'Information key' }));
    for (const word of [...MILITARY_WORDS, 'Home', 'Colony']) expect(key).toContain(word);
    expect(key).not.toContain('No relations');
    const rows = listRows();
    expect(rows[0]).toMatch(/^Testland 4 Our forces /);
    expect(rows).toContain('Arvelia 1 Poor —');
    expect(rows.find(row => row.startsWith('Valdoria'))).toMatch(/^Valdoria 4 Good /);
    // Selecting in the List shows the same detail as the map
    fireEvent.click(screen.getByRole('button', { name: 'Valdoria' }));
    expect(detail()).toMatch(/^Information: Valdoria Provinces 4 Military Good Industry /);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(submit).not.toHaveBeenCalled();
    // The existing modes still work after it
    mode('Relationships');
    expect(screen.getByRole('group', { name: 'Relationships key' })).toBeTruthy();
    mode('Trade policies');
    fireEvent.click(within(screen.getByTestId('policy-row-' + N2)).getByRole('checkbox'));
    expect(submit).toHaveBeenCalledWith({ kind: 'setTradePolicy', nationId: N1, targetId: N2, subsidyPercent: 0, boycott: true });
  });

  it('FR-651 FR-881 a rival twice our strength reads Awesome; a minor of 1.25 times ours reads Excellent', () => {
    // Re-recorded (FR-881): this pinned Arvelia's 3 Minutemen (FR-226 defence 18.75 against our 14.3) as Excellent. Militia
    // has no Stats strength (FR-204), so that reads Poor now (the next tests); Excellent is pinned with Regulars instead.
    // Ours: 4 Regulars (strength 40); Valdoria's 8 (80, twice ours: Awesome); Arvelia 5 (50, 1.25 times ours: Excellent).
    const regulars = (n: number) => Array<'regulars'>(n).fill('regulars');
    renderInformation(addRegiments(onlyPowerArmies(start(), [SW1, regulars(4)], [SW2, regulars(8)]), ARVELIA, ARVELIA_P, regulars(5)));
    const valdoria = map().getByRole('button', { name: /^Valdoria, Military Awesome, 4 provinces/ });
    expect(land(valdoria)).toBe(fillOf('Awesome'));
    const arvelia = map().getByRole('button', { name: 'Arvelia, Military Excellent, 1 province' });
    expect(land(arvelia)).toBe(fillOf('Excellent'));
    const rows = listRows();
    expect(rows.find(row => row.startsWith('Valdoria'))).toMatch(/^Valdoria 4 Awesome /);
    expect(rows).toContain('Arvelia 1 Excellent —');
  });

  it('FR-651 FR-881 a strength exactly at a step reads the higher word (Codex task 66)', () => {
    // Re-recorded (FR-881): the FR-226 defence sums of Regulars behind the capital forts (14.3 each) rounded a hair under
    // the step (eight of ours against four: 0.49999999999999994). The Stats strengths (FR-204) of Regulars are whole
    // numbers (FPN 10 x health 100 / 100), so each ratio is exactly its step: the premise is now `toBe(limit)`, and each
    // must read the higher word on the map, the detail and the List: 4 against 8, 16 against 20, 10 against 8, 12 against 6.
    const cases: [ours: number, theirs: number, limit: number, word: string][] =
      [[8, 4, 0.5, 'Fair'], [20, 16, 0.8, 'Good'], [8, 10, 1.25, 'Excellent'], [6, 12, 2, 'Awesome']];
    for (const [ours, theirs, limit, word] of cases) {
      const regulars = (n: number) => Array<'regulars'>(n).fill('regulars');
      const game = onlyPowerArmies(start(), [SW1, regulars(ours)], [SW2, regulars(theirs)]);
      expect(militaryStrength(game, N2) / militaryStrength(game, N1)).toBe(limit);
      const view = renderInformation(game);
      const valdoria = map().getByRole('button', { name: new RegExp(`^Valdoria, Military ${word}, 4 provinces`) });
      expect(land(valdoria)).toBe(fillOf(word));
      fireEvent.click(valdoria);
      expect(detail()).toMatch(new RegExp(`^Information: Valdoria Provinces 4 Military ${word} Industry `));
      expect(listRows().find(row => row.startsWith('Valdoria'))).toMatch(new RegExp(`^Valdoria 4 ${word} `));
      view.unmount();
    }
  });

  it('FR-651 FR-881 a large garrison exactly at a step reads the higher word: 170 Regulars against our 340 is Fair (Codex task 68)', () => {
    // Re-recorded (FR-881): the FR-226 sums of 170 and 340 Regulars behind the capital forts rounded to 0.4999999999999981.
    // The Stats strengths are 1700 and 3400, exactly one half.
    const regulars = (n: number) => Array<'regulars'>(n).fill('regulars');
    const game = onlyPowerArmies(start(), [SW1, regulars(340)], [SW2, regulars(170)]);
    expect(militaryStrength(game, N2) / militaryStrength(game, N1)).toBe(0.5);
    renderInformation(game);
    const valdoria = map().getByRole('button', { name: /^Valdoria, Military Fair, 4 provinces/ });
    expect(land(valdoria)).toBe(fillOf('Fair'));
    fireEvent.click(valdoria);
    expect(detail()).toMatch(/^Information: Valdoria Provinces 4 Military Fair Industry /);
    expect(listRows().find(row => row.startsWith('Valdoria'))).toMatch(/^Valdoria 4 Fair /);
  });

  it('FR-651 FR-881 a strength a billionth under a step reads the lower word: their Regulars at 49.99999995 health against ours at 100 is Poor (Codex task 67)', () => {
    // Fractional health comes only from an edited save. The strengths compare exactly, so 49.99999995 against 100 is
    // below one half, while 50 against 100 is at it. Re-recorded (FR-881): the ratio is read from the Stats strengths.
    const bare = { ...start(), armies: start().armies.filter(a => a.ownerId !== N1 && a.ownerId !== N2) };
    const game = addRegiments(addRegiments(bare, N1, SW1, ['regulars']), N2, SW2, ['regulars'], 49.99999995);
    expect(militaryStrength(game, N2) / militaryStrength(game, N1)).toBeCloseTo(0.4999999995, 15);
    expect([militaryWord(49.99999995, 100), militaryWord(50, 100)]).toEqual(['Poor', 'Fair']);
    renderInformation(game);
    const valdoria = map().getByRole('button', { name: /^Valdoria, Military Poor, 4 provinces/ });
    expect(land(valdoria)).toBe(fillOf('Poor'));
    fireEvent.click(valdoria);
    expect(detail()).toMatch(/^Information: Valdoria Provinces 4 Military Poor Industry /);
    expect(listRows().find(row => row.startsWith('Valdoria'))).toMatch(/^Valdoria 4 Poor /);
  });

  it('FR-651 FR-881 a colony is counted under its ruler: its land and the ruler\'s regiments there; the colony itself has none', () => {
    let game = transferProvince(start(), ARVELIA_P, N2);
    game = { ...game, minorNations: game.minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)),
      armies: game.armies.filter(a => a.ownerId !== ARVELIA) };
    // Re-recorded (FR-881): four Regulars of Valdoria's in the colony were 205 against our 155 (FR-226), 1.32, Excellent;
    // four are 76 against our 36 by Stats strength, 2.1, Awesome. Two Regulars: 56 against 36 is 1.56, Excellent.
    game = addRegiments(game, N2, ARVELIA_P, ['regulars', 'regulars']);
    renderInformation(game);
    expect(map().getByRole('button', { name: /^Valdoria, Military Excellent, 5 provinces/ })).toBeTruthy();
    expect(map().queryByRole('button', { name: /^Arvelia,/ })).toBeNull();
    const rows = listRows();
    expect(rows).toContain('Arvelia 0 Colony, counted under Valdoria —');
    fireEvent.click(screen.getByRole('button', { name: 'Arvelia' }));
    // Review M18l: a colony has no Military word of its own, so its detail drops the "Military" label
    expect(detail()).toBe('Information: Arvelia Provinces 0 Colony, counted under Valdoria');
  });

  it('FR-651 a colony won by conquest: the province and its count pass to the conqueror, the colony row names it', () => {
    // Testland's 1st Regulars march from Testland North-East into undefended Arvelia, at war with it, and take it (FR-224)
    let game = setPair(relocate(clearArmy(start(), ARVELIA, ARVELIA_P), ['regiment-1'], NE1), N1, ARVELIA,
      { war: { aggressors: [N1], since: 1 }, consulates: [], embassies: [], pact: false, alliance: false });
    game = queued(game, { kind: 'moveArmy', nationId: N1, fromProvinceId: NE1, regimentIds: ['regiment-1'], toProvinceId: ARVELIA_P });
    game = resolveTurn(game, {}).state;
    expect(game.minorNations.find(m => m.id === ARVELIA)!.colonyOf).toBe(N1);
    renderInformation(game);
    expect(map().getByRole('img', { name: /^Testland, Home, Our forces, 5 provinces,/ })).toBeTruthy();
    expect(map().queryByRole('button', { name: /^Arvelia,/ })).toBeNull();
    const rows = listRows();
    expect(rows[0]).toMatch(/^Testland 5 Our forces /);
    expect(rows).toContain('Arvelia 0 Colony, counted under Testland —');
  });

  it('FR-651 a colony that still held land would be labelled on the map without a Military word (hand-built)', () => {
    // Conquest passes a colony's land to its ruler, so this state is hand-built: Arvelia keeps its province
    const game = { ...start(), minorNations: start().minorNations.map(m => (m.id === ARVELIA ? { ...m, colonyOf: N2 } : m)) };
    renderInformation(game);
    const arvelia = map().getByRole('button', { name: 'Arvelia, Colony, counted under Valdoria, 1 province' });
    fireEvent.click(arvelia);
    expect(detail()).toBe('Information: Arvelia Provinces 1 Colony, counted under Valdoria');
  });

  it('FR-651 FR-881 with no regiment of ours an unarmed country reads Poor and one with a regiment Awesome, not Good (review: 0 against 0)', () => {
    // Testland and Arvelia without a regiment: both strengths are 0, which once fell back to a ratio of 1, Good
    // Re-recorded (FR-881): Sundmark's militia read Awesome against our none (FR-226 defence); militia has no Stats
    // strength, so Sundmark reads Poor until it holds a Regular.
    const game = { ...start(), armies: start().armies.filter(a => a.ownerId !== N1 && a.ownerId !== ARVELIA) };
    renderInformation(game);
    const arvelia = map().getByRole('button', { name: 'Arvelia, Military Poor, 1 province' });
    expect(land(arvelia)).toBe(fillOf('Poor'));
    expect(map().getByRole('button', { name: /^Valdoria, Military Awesome, 4 provinces/ })).toBeTruthy();
    expect(map().getByRole('button', { name: 'Sundmark, Military Poor, 1 province' })).toBeTruthy();
    expect(listRows()).toContain('Arvelia 1 Poor —');
  });

  it('FR-651 no regiment anywhere reads Poor for every country; Two islands, which has none, offers no Information mode', () => {
    const bare = { ...start(), armies: [] };
    expect(diplomaticCountries(bare, N1, 'Information').map(c => c.status)).toEqual(['Poor', 'Poor', 'Poor', 'Poor', 'Poor']);
    const islands = newGame({ world: 'two-islands', seed: 1 });
    expect(diplomaticCountries(islands, N1, 'Information').map(c => [c.name, c.status])).toEqual([['Valdoria', 'Poor']]);
    // Two islands keeps the world market (FR-073), whose dialog has no Trade policies tab and so no map modes
    useGameStore.setState({ ...useGameStore.getInitialState(), game: islands, activeNationId: N1, isMarketOpen: true });
    render(<MarketModal />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Trade policies' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Map mode' })).toBeNull();
  });

  it('FR-651 FR-881 the note says Military is the strength Stats shows, not the Attack preview\'s defence', () => {
    // Re-recorded (FR-881): the note said Military was the defence of the provinces, militia and forts included, as the Attack
    // preview counts it, and that the army ranking in Stats left them out. Now the measure is Stats' own, so the note names
    // Stats and no longer speaks of the Attack preview, militia or forts being included. The wording is the builder's.
    renderInformation(start());
    const note = text(screen.getByText(/^From Testland/));
    expect(note).toMatch(/^From Testland · Military /);
    expect(note).toContain('Stats');
    expect(note).toContain('Industry is the last settled placing.');
    expect(note).not.toContain('Attack preview');
    expect(note).not.toContain('forts included');
    expect(note).not.toContain('militia and forts');
  });

  it('FR-651 Industry is the settled FR-610 placing, for Great Powers only; none before the first settlement or for a missing turn', () => {
    const settled = resolveTurn(start(), {}).state;
    expect(settled.turn).toBe(2);
    const placings: RankRecord = { turn: 1, places: { industry: [{ nationId: N2, place: 1 }, { nationId: N1, place: 2 }] } };
    const ranked = renderInformation(settled, [placings]);
    expect(map().getByRole('button', { name: /^Valdoria, .*, Industry 1st of 2$/ })).toBeTruthy();
    expect(map().getByRole('img', { name: /^Testland, Home, .*, Industry 2nd of 2$/ })).toBeTruthy();
    const rows = listRows();
    expect(rows[0]).toBe('Testland 4 Our forces 2nd of 2');
    expect(rows.find(row => row.startsWith('Valdoria'))).toBe('Valdoria 4 Good 1st of 2');
    expect(rows.find(row => row.startsWith('Sundmark'))).toBe('Sundmark 1 Poor —');
    ranked.unmount();
    // Turn 1 has no placing yet; on turn 3 the record of turn 1 is not this turn's
    const first = renderInformation(start());
    expect(map().getByRole('button', { name: /^Valdoria, .*, Industry ranked after the first turn$/ })).toBeTruthy();
    first.unmount();
    renderInformation({ ...settled, turn: 3 }, [placings]);
    expect(map().getByRole('button', { name: /^Valdoria, .*, Industry unavailable$/ })).toBeTruthy();
  });

  it('NR-041 FR-881 a rival\'s private march, recruit and grant change neither layout in Normal or Demo until settlement', () => {
    // Equal strength (one Regulars each, 10): Good
    const game = setWarehouse(onlyPowerArmies(start(), [SW1, ['regulars']], [SW2, ['regulars']]), N2, { armaments: 4 });
    const marching = game.armies.find(a => a.ownerId === N2)!.regiments[0].id;
    let pending = queued(game, { kind: 'moveArmy', nationId: N2, fromProvinceId: SW2, regimentIds: [marching], toProvinceId: NE2 });
    pending = queued(pending, { kind: 'setRecruitment', nationId: N2, regiment: 'regulars', count: 1 });
    pending = queued(pending, { kind: 'giveGrant', nationId: N2, targetId: N1, amount: 1000, locked: false });
    const { container, update } = renderInformation(game);
    expect(map().getByRole('button', { name: /^Valdoria, Military Good,/ })).toBeTruthy();
    for (const layout of ['Map', 'List']) {
      fireEvent.click(screen.getByRole('button', { name: layout }));
      update(game);
      const before = container.innerHTML;
      for (const difficulty of ['normal', 'demo'] as const) {
        update({ ...pending, difficulty });
        expect(container.innerHTML).toBe(before);
      }
    }
    // At settlement the march and the recruit stand: two Regulars (20) against our one (10). Re-recorded (FR-881): by the
    // FR-226 defence this was 26.8 against 14.3, 1.88 times ours, Excellent; by Stats strength it is exactly twice, Awesome
    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    update(resolveTurn(pending, {}).state);
    expect(map().getByRole('button', { name: /^Valdoria, Military Awesome,/ })).toBeTruthy();
  });

  it('FR-651 the Board of Trade passes the store\'s settled rankings to the Information mode', () => {
    const settled = resolveTurn(start(), {}).state;
    useGameStore.setState({
      ...useGameStore.getInitialState(), game: settled, activeNationId: N1, isMarketOpen: true,
      rankHistory: [{ turn: 1, places: { industry: [{ nationId: N1, place: 1 }, { nationId: N2, place: 1 }] } }],
    });
    render(<MarketModal />);
    fireEvent.click(screen.getByRole('tab', { name: 'Trade policies' }));
    mode('Information');
    expect(map().getByRole('button', { name: /^Valdoria, .*, Industry 1st of 2$/ })).toBeTruthy();
    expect(map().getByRole('img', { name: /^Testland, Home, .*, Industry 1st of 2$/ })).toBeTruthy();
  });
});

describe('FR-881 One military strength on the Information map', () => {
  const regulars = (n: number) => Array<'regulars'>(n).fill('regulars');
  const words = (game: GameState) => Object.fromEntries(diplomaticCountries(game, N1, 'Information').map(c => [c.name, c.military]));

  it('FR-881 the Military word is the Stats strength (FR-204) of the country against ours, for every country', () => {
    // Ours 5 Regulars (50); Valdoria 6 (60: 1.2, Good); Arvelia 2 (20: 0.4, Poor); Sundmark 8 (80: 1.6, Excellent)
    let game = onlyPowerArmies(start(), [SW1, regulars(5)], [SW2, regulars(6)]);
    game = addRegiments(clearArmy(clearArmy(game, ARVELIA, ARVELIA_P), SUNDMARK, 'province-minor-2'), ARVELIA, ARVELIA_P, regulars(2));
    game = addRegiments(game, SUNDMARK, 'province-minor-2', regulars(8));
    expect([N1, N2, ARVELIA, SUNDMARK].map(id => militaryStrength(game, id))).toEqual([50, 60, 20, 80]);
    expect(words(game)).toEqual({ Valdoria: 'Good', Arvelia: 'Poor', Sundmark: 'Excellent', Lorran: 'Poor', Pellis: 'Poor' });
    for (const country of diplomaticCountries(game, N1, 'Information')) {
      expect(country.military).toBe(militaryWord(militaryStrength(game, country.id), militaryStrength(game, N1)));
    }
    renderInformation(game);
    expect(map().getByRole('button', { name: /^Valdoria, Military Good, 4 provinces/ })).toBeTruthy();
    expect(map().getByRole('button', { name: 'Arvelia, Military Poor, 1 province' })).toBeTruthy();
    expect(map().getByRole('button', { name: 'Sundmark, Military Excellent, 1 province' })).toBeTruthy();
    const rows = listRows();
    expect(rows).toContain('Arvelia 1 Poor —');
    expect(rows).toContain('Sundmark 1 Excellent —');
  });

  it('FR-881 a Minor Nation with only militia reads Poor, however much militia it holds (the known effect)', () => {
    // Ours one Regulars (10). Arvelia holds thirty militia of three kinds: 30 x 5 + 30 x 7 + 30 x 10 of FPN, which the FR-226
    // defence counted (so it read Awesome); the Stats strength of militia is 0, so it reads Poor, on the map, the key colour,
    // the detail and the List.
    const militia = [...Array<'minutemen'>(30).fill('minutemen'), ...Array<'militia'>(30).fill('militia'), ...Array<'conscripts'>(30).fill('conscripts')];
    const game = addRegiments(onlyPowerArmies(start(), [SW1, ['regulars']], [SW2, ['regulars']]), ARVELIA, ARVELIA_P, militia);
    expect(militaryStrength(game, ARVELIA)).toBe(0);
    expect(words(game).Arvelia).toBe('Poor');
    renderInformation(game);
    const arvelia = map().getByRole('button', { name: 'Arvelia, Military Poor, 1 province' });
    expect(land(arvelia)).toBe(fillOf('Poor'));
    fireEvent.click(arvelia);
    expect(detail()).toBe('Information: Arvelia Provinces 1 Military Poor');
    expect(listRows()).toContain('Arvelia 1 Poor —');
  });

  it('FR-881 the start game: every minor, holding only militia, reads Poor against our start army', () => {
    expect(words(start())).toEqual({ Valdoria: 'Good', Arvelia: 'Poor', Sundmark: 'Poor', Lorran: 'Poor', Pellis: 'Poor' });
    expect(militaryStrength(start(), N1)).toBe(36);
    renderInformation(start());
    expect(map().getByRole('button', { name: 'Arvelia, Military Poor, 1 province' })).toBeTruthy();
    expect(map().getByRole('button', { name: 'Sundmark, Military Poor, 1 province' })).toBeTruthy();
  });

  it('FR-881 one Regular in a minor against none of ours reads Awesome, militia beside it does not change that', () => {
    const base = { ...start(), armies: start().armies.filter(a => a.ownerId !== N1 && a.ownerId !== ARVELIA && a.ownerId !== SUNDMARK) };
    expect(words(base)).toEqual({ Valdoria: 'Awesome', Arvelia: 'Poor', Sundmark: 'Poor', Lorran: 'Poor', Pellis: 'Poor' });
    const armed = addRegiments(addRegiments(base, SUNDMARK, 'province-minor-2', ['regulars', 'minutemen']), ARVELIA, ARVELIA_P, ['minutemen']);
    expect(words(armed)).toEqual({ Valdoria: 'Awesome', Arvelia: 'Poor', Sundmark: 'Awesome', Lorran: 'Poor', Pellis: 'Poor' });
  });

  it('FR-881 fort protection no longer counts: the word follows the Stats ratio, not the FR-226 defence', () => {
    // Ours 5 Regulars in Testland North-East (no fort); Valdoria's 6 behind the capital fort in Valdoria South-West. Stats
    // strength 60 against 50 is 1.2, Good. The FR-226 defence gave their six the fort's protection (about 1.37 times
    // ours), which read Excellent.
    const game = onlyPowerArmies(start(), [NE1, regulars(5)], [SW2, regulars(6)]);
    expect(militaryStrength(game, N2) / militaryStrength(game, N1)).toBeCloseTo(1.2, 12);
    expect(words(game).Valdoria).toBe('Good');
    renderInformation(game);
    const valdoria = map().getByRole('button', { name: /^Valdoria, Military Good, 4 provinces/ });
    expect(land(valdoria)).toBe(fillOf('Good'));
    fireEvent.click(valdoria);
    expect(detail()).toMatch(/^Information: Valdoria Provinces 4 Military Good Industry /);
    expect(listRows().find(row => row.startsWith('Valdoria'))).toMatch(/^Valdoria 4 Good /);
  });

  it('FR-881 a wounded regiment counts by its health, as Stats does: 40 health against 100 is 0.4, Poor, with equal Regulars', () => {
    const bare = onlyPowerArmies(start(), [SW1, ['regulars']], [SW2, ['regulars']]);
    const wounded = addRegiments({ ...bare, armies: bare.armies.filter(a => a.ownerId !== N2) }, N2, SW2, ['regulars'], 40);
    expect(militaryStrength(wounded, N2)).toBe(4);
    expect(words(bare).Valdoria).toBe('Good');
    expect(words(wounded).Valdoria).toBe('Poor');
  });

  it('FR-651 FR-881 wounded regiments exactly at a step read the higher word: their 2 Regulars at 14 health against our 1 Artillery at 14 is 1.25, Excellent', () => {
    // Review of C6 (the rounding Codex tasks 66 and 68 fixed came back): the Stats strengths are FPN x health / 100 as
    // floats, 2.8 against 2.24, and 2.8 x 4 < 2.24 x 5 in floats, so the word read Good. Each pair is exactly 5/4.
    const cases: [theirs: [count: number, health: number], ours: number][] = [[[2, 14], 14], [[1, 14], 7], [[3, 22], 33]];
    for (const [[count, health], ourHealth] of cases) {
      const bare = { ...start(), armies: start().armies.filter(a => a.ownerId !== N1 && a.ownerId !== N2) };
      const game = addRegiments(addRegiments(bare, N1, SW1, ['artillery'], ourHealth), N2, SW2, regulars(count), health);
      const label = `${count} Regulars at ${health} against 1 Artillery at ${ourHealth}`;
      expect(10 * count * health * 4, label).toBe(16 * ourHealth * 5);
      expect(words(game).Valdoria, label).toBe('Excellent');
      const view = renderInformation(game);
      expect(land(map().getByRole('button', { name: /^Valdoria, Military Excellent, 4 provinces/ })), label).toBe(fillOf('Excellent'));
      view.unmount();
    }
  });

  it('FR-881 the five words and their steps stay: 0.5, 0.8, 1.25 and 2 of our Stats strength, by whole Regulars', () => {
    // Ours 20 Regulars (200); theirs 9, 10, 15, 16, 24, 25, 39, 40 and 41 Regulars: 0.45, 0.5, 0.75, 0.8, 1.2, 1.25, 1.95, 2, 2.05
    const cases: [number, string][] = [[9, 'Poor'], [10, 'Fair'], [15, 'Fair'], [16, 'Good'], [24, 'Good'], [25, 'Excellent'],
      [39, 'Excellent'], [40, 'Awesome'], [41, 'Awesome']];
    for (const [theirs, word] of cases) {
      expect(words(onlyPowerArmies(start(), [SW1, regulars(20)], [SW2, regulars(theirs)])).Valdoria, `${theirs} Regulars`).toBe(word);
    }
  });
});
