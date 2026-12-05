// @vitest-environment jsdom
// FR-883: the Foreign Minister's auto-subsidy on Board of Trade > Trade policies (rules 06 section 5, "select a subsidy,
// hold Ctrl, click a Minor Nation"). Ctrl-click on a Minor Nation on the map, or the "Auto subsidy" button in its policy
// row (touch and keyboard), sends the existing setTradePolicy Order with the smallest subsidy step that makes us its
// favourite (`autoSubsidy`), or 100% when none does. A step is always selected in the remake's rows (None counts), so
// the gesture needs no earlier click on a step. A plain click only selects the country; Great Powers and refused
// countries take no auto-subsidy. The Order is the one the step buttons send: the standing boycott is kept.
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TradePolicies, type MapMode } from '@/components/market/TradePolicies';
import { newGame } from '@/engine';
import type { SubsidyPercent } from '@/types/Diplomacy';
import type { GameState } from '@/types/GameState';
import { N1, N2, setPair } from '../engine/fixtures';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';

failOnActWarnings();
const arvelia = 'minor-1';
const sundmark = 'minor-2';
const start = () => newGame({ world: 'continent', seed: 1 });

interface Setup {
  ours: number;
  rival: number;
  consulate?: boolean;
  ourSubsidy?: SubsidyPercent;
  boycott?: boolean;
  /** Valdoria's consulate in Arvelia, so it may trade there (FR-185); held unless said. */
  rivalConsulate?: boolean;
}

/**
 * Arvelia with Testland at `ours` points and Valdoria at `rival` (no subsidy of Valdoria's); a consulate of each unless
 * said (Valdoria starts with none, and a rival that may not trade with Arvelia does not count).
 */
function arvelian(setup: Setup): GameState {
  const { ours, rival, consulate = true, ourSubsidy, boycott, rivalConsulate = true } = setup;
  const withOurs = setPair(start(), N1, arvelia, {
    points: ours,
    consulates: consulate ? [N1] : [],
    subsidies: ourSubsidy ? { [N1]: ourSubsidy } : {},
    boycotts: boycott ? [N1] : [],
  });
  return setPair(withOurs, N2, arvelia, { points: rival, consulates: rivalConsulate ? [N2] : [], subsidies: {} });
}

const renderPolicies = (game: GameState) => {
  const submit = vi.fn(() => ({ ok: true as const }));
  function Policies({ state }: { state: GameState }) {
    const [mode, setMode] = useState<MapMode>('Trade policies');
    return <TradePolicies game={state} nationId={N1} submitOrder={submit} mode={mode} onModeChange={setMode} />;
  }
  return { ...render(<Policies state={game} />), submit };
};

const countryOnMap = (name: RegExp, mapName = 'Trade policy map') => within(screen.getByRole('group', { name: mapName })).getByRole('button', { name });
const ctrlClick = (element: Element) => fireEvent.click(element, { ctrlKey: true });
const autoButton = (row: HTMLElement) => within(row).getByRole('button', { name: /auto subsidy/i });
const policyOrder = (targetId: string, subsidyPercent: number, boycott = false) =>
  ({ kind: 'setTradePolicy', nationId: N1, targetId, subsidyPercent, boycott });

describe('FR-883 Ctrl-click on a Minor Nation sets the smallest subsidy that makes us its favourite', () => {
  it('FR-883 needs 25%: Ctrl-click on Arvelia on the map sends the setTradePolicy Order for 25%, no boycott', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 25));
  });

  it('FR-883 already the favourite at the lowest step: Ctrl-click sends 5%', () => {
    const { submit } = renderPolicies(arvelian({ ours: 20, rival: 10 }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 5));
  });

  it('FR-883 impossible: a rival too far ahead for any step gets 100%', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 80 }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 100));
  });

  it('FR-883 the subsidy standing is replaced by the answer (favourite at 5%, standing 50%: sends 5%)', () => {
    const { submit } = renderPolicies(arvelian({ ours: 20, rival: 10, ourSubsidy: 50 }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 5));
  });

  it('FR-883 the boycott standing is kept, as the step buttons keep it', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12, boycott: true }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 25, true));
  });

  it('FR-883 FR-185 Valdoria at 45 points with no consulate in Arvelia (as it starts) does not count: Ctrl-click sends 5%, not 100%, and the button says 5%', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 45, rivalConsulate: false }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 5));
    expect(autoButton(screen.getByTestId(`policy-row-${arvelia}`)).getAttribute('title') ?? '').toMatch(/: 5%\./);
  });

  it('FR-883 a plain click only selects the country and sends no Order', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    const country = countryOnMap(/^Arvelia,/);
    fireEvent.click(country);
    expect(country.getAttribute('aria-pressed')).toBe('true');
    expect(submit).not.toHaveBeenCalled();
  });

  it('FR-883 no consulate: Ctrl-click sends nothing, as the disabled steps do (FR-237), and the button is refused with the same reason', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12, consulate: false }));
    const country = countryOnMap(/^Arvelia,/);
    ctrlClick(country);
    expect(submit).not.toHaveBeenCalled();
    const button = autoButton(screen.getByTestId(`policy-row-${arvelia}`));
    expect((button as HTMLButtonElement).disabled).toBe(true);
    const reason = button.getAttribute('aria-describedby');
    expect(reason).toBeTruthy();
    expect(text(document.getElementById(reason!)!)).toContain('we need a consulate there first');
    fireEvent.click(button);
    expect(submit).not.toHaveBeenCalled();
  });

  it('FR-883 a Great Power takes no auto-subsidy: Ctrl-click on Valdoria sends nothing and its row has no Auto subsidy button', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    ctrlClick(countryOnMap(/^Valdoria,/));
    expect(submit).not.toHaveBeenCalled();
    expect(within(screen.getByTestId(`policy-row-${N2}`)).queryByRole('button', { name: /auto subsidy/i })).toBeNull();
  });

  it('FR-883 outside Trade policies (Information, Relationships) Ctrl-click only selects', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    const select = screen.getByRole('combobox', { name: 'Map mode' });
    for (const name of ['Information', 'Relationships']) {
      fireEvent.change(select, { target: { value: (within(select).getByRole('option', { name }) as HTMLOptionElement).value } });
      ctrlClick(countryOnMap(/^Arvelia,/, `${name} map`));
    }
    expect(submit).not.toHaveBeenCalled();
  });
});

describe('FR-883 the Auto subsidy button, for touch and keyboard', () => {
  it('FR-883 on the map the selected Minor Nation\'s row has it; a click sends the same Order as the Ctrl-click would', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    fireEvent.click(countryOnMap(/^Arvelia,/));
    const button = autoButton(screen.getByTestId(`policy-row-${arvelia}`));
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 25));
  });

  it('FR-883 in the List every Minor Nation has its own button, each answering for its own ranking', () => {
    // Sundmark: Testland at 0 against Valdoria at 24 needs 50%; Arvelia: 20 against 10 needs 5%
    const game = setPair(setPair(arvelian({ ours: 20, rival: 10 }), N1, sundmark, { points: 0, consulates: [N1], subsidies: {} }),
      N2, sundmark, { points: 24, consulates: [N2], subsidies: {} });
    const { submit } = renderPolicies(game);
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    fireEvent.click(autoButton(screen.getByTestId(`policy-row-${sundmark}`)));
    fireEvent.click(autoButton(screen.getByTestId(`policy-row-${arvelia}`)));
    expect(submit.mock.calls).toEqual([[policyOrder(sundmark, 50)], [policyOrder(arvelia, 5)]]);
  });

  it('FR-883 the button says what it does: its title names the smallest subsidy that makes us the favourite', () => {
    renderPolicies(arvelian({ ours: 0, rival: 12 }));
    fireEvent.click(countryOnMap(/^Arvelia,/));
    const button = autoButton(screen.getByTestId(`policy-row-${arvelia}`));
    expect(button.getAttribute('title') ?? '').toMatch(/smallest subsidy/i);
    expect(button.getAttribute('title') ?? '').toMatch(/favou?rite/i);
  });

  it('FR-883 the answer is the step in force (5% standing, 5% answered): the button reads pressed, as that step does, and neither it nor a Ctrl-click sends an Order', () => {
    // Review of C8: the button stayed unpressed and a click silently did nothing
    const { submit } = renderPolicies(arvelian({ ours: 20, rival: 10, ourSubsidy: 5 }));
    ctrlClick(countryOnMap(/^Arvelia,/));
    const row = screen.getByTestId(`policy-row-${arvelia}`);
    const button = autoButton(row);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(within(row).getByRole('button', { name: '5%' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(button);
    expect(submit).not.toHaveBeenCalled();
  });

  it('FR-883 an answer other than the step in force reads unpressed (25% answered, none standing)', () => {
    renderPolicies(arvelian({ ours: 0, rival: 12 }));
    fireEvent.click(countryOnMap(/^Arvelia,/));
    expect(autoButton(screen.getByTestId(`policy-row-${arvelia}`)).getAttribute('aria-pressed')).toBe('false');
  });

  it('FR-883 the help names the map\'s Ctrl-click only where there is a map: on the map it does, in the List it does not', () => {
    renderPolicies(arvelian({ ours: 0, rival: 12 }));
    fireEvent.click(countryOnMap(/^Arvelia,/));
    expect(autoButton(screen.getByTestId(`policy-row-${arvelia}`)).getAttribute('title')).toBe(
      "Set the smallest subsidy that makes us Arvelia's favourite trading partner by our ranking: 25%. Ctrl-click on the map does the same.");
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    expect(autoButton(screen.getByTestId(`policy-row-${arvelia}`)).getAttribute('title')).toBe(
      "Set the smallest subsidy that makes us Arvelia's favourite trading partner by our ranking: 25%.");
  });
});

describe('FR-883 the other ways to Ctrl-click on the map', () => {
  it('FR-883 Cmd-click (a Mac) on Arvelia sends the same Order as Ctrl-click', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    fireEvent.click(countryOnMap(/^Arvelia,/), { metaKey: true });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 25));
  });

  it('FR-883 Ctrl-click on Arvelia\'s name and marker (the label over the land) sends the Order too; a plain click there only selects', () => {
    const { submit } = renderPolicies(arvelian({ ours: 0, rival: 12 }));
    const label = screen.getByRole('group', { name: 'Trade policy map' }).querySelector(`[data-annotation-for="${arvelia}"]`)!;
    fireEvent.click(label);
    expect(countryOnMap(/^Arvelia,/).getAttribute('aria-pressed')).toBe('true');
    expect(submit).not.toHaveBeenCalled();
    ctrlClick(label);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(policyOrder(arvelia, 25));
  });
});
