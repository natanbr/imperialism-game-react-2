// @vitest-environment jsdom
// FR-236 (M6 QA fix round, item 1): every game dialog is built on one shared component (components/Modal.tsx) and
// behaves as a modal dialog: role "dialog", aria-modal, named by its visible title (aria-labelledby); the focus moves
// into it on open and back to the button that opened it on close; Tab and Shift+Tab stay inside; Escape closes it;
// a click on the backdrop outside it closes it. Only the top dialog of a stack answers. Accept Offer: the dialog
// itself takes the focus and Escape rejects (FR-175). Game over has no close: Escape and the backdrop do nothing.
// QA review F2: the next offer takes the focus again; Accept Offer, Game over and Construction Options give it back.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { HUD } from '@/components/HUD';
import { TopBar } from '@/components/HUD/TopBar';
import { WarehouseModal } from '@/components/WarehouseModal';
import { CapitalModal } from '@/components/CapitalModal';
import { MarketModal } from '@/components/MarketModal';
import { DealBookModal } from '@/components/DealBookModal';
import { DiplomacyModal } from '@/components/DiplomacyModal';
import { AcceptOfferModal } from '@/components/AcceptOfferModal';
import { GameOverModal } from '@/components/GameOverModal';
import { ConstructionOptionsModal } from '@/components/ConstructionOptionsModal';
import TransportAllocationModal from '@/components/TransportAllocationModal';
import { BattleModal } from '@/components/BattleModal';
import { CouncilModal } from '@/components/CouncilModal';
import { useGameStore } from '@/store/rootStore';
import { councilVote, newGame, proposalAnswer, type BattleReport, type CouncilMetEvent, type Order } from '@/engine';
import type { GameState } from '@/types/GameState';
import { failOnActWarnings } from './actWarnings';
import { text } from './domText';
import { chooseEntry } from './pane';

failOnActWarnings();

const ROOT = join(__dirname, '..', '..');
const N1 = 'nation-1';
const N2 = 'nation-2';

let submitted: Order[] = [];

function show(state: GameState, ui: Partial<ReturnType<typeof useGameStore.getState>> = {}) {
  submitted = [];
  useGameStore.setState({ ...useGameStore.getInitialState(), game: state, activeNationId: N1, ...ui });
  const submitOrder = useGameStore.getState().submitOrder;
  useGameStore.setState({
    submitOrder: (order: Order) => {
      submitted.push(order);
      return submitOrder(order);
    },
  });
}

/**
 * The page's top bar, HUD and dialogs as page.tsx mounts them, without the map. M12b (FR-466): the dialog openers and
 * About moved from the right pane to the top bar, so the bar is mounted too (was the HUD alone).
 */
const Dialogs: React.FC = () => {
  const isTransportOpen = useGameStore((s) => s.isTransportAllocationOpen);
  const closeTransport = useGameStore((s) => s.closeTransportAllocation);
  return (
    <>
      <TopBar />
      <HUD />
      <WarehouseModal />
      <CapitalModal />
      <MarketModal />
      <DealBookModal />
      <DiplomacyModal />
      <ConstructionOptionsModal />
      <GameOverModal />
      <AcceptOfferModal />
      {isTransportOpen && <TransportAllocationModal capacity={4} onClose={closeTransport} />}
    </>
  );
};

const start = (): GameState => newGame({ seed: 1, world: 'continent' });
const focused = () => document.activeElement as HTMLElement;
const press = (key: string, shiftKey = false) => fireEvent.keyDown(focused(), { key, shiftKey });
/** A click that starts and ends on the element, as the browser sends it. */
const clickOn = (el: HTMLElement) => {
  fireEvent.mouseDown(el);
  fireEvent.mouseUp(el);
  fireEvent.click(el);
};
/** The backdrop is the element right around the dialog. */
const backdropOf = (dialog: HTMLElement) => dialog.parentElement!;

/** Clicks the button the way a player does: it takes the focus, then it is clicked. */
function openWith(button: HTMLElement) {
  act(() => button.focus());
  fireEvent.click(button);
}

/** Tab from the first control until the focus comes back to it: the controls in Tab order (at most 200 presses). */
function tabCycle(dialog: HTMLElement): HTMLElement[] {
  const first = focused();
  const seen: HTMLElement[] = [first];
  for (let i = 0; i < 200; i++) {
    press('Tab');
    expect(dialog.contains(focused()), `Tab ${i + 1} left the dialog for ${focused().outerHTML.slice(0, 80)}`).toBe(true);
    if (focused() === first) return seen;
    seen.push(focused());
  }
  throw new Error('Tab never came back to the first control');
}

/** FR-1401: a named opener is an entry of the Game or Help menu, whose button has the focus and gets it back. */
function openFrom(opener: RegExp | string): HTMLElement {
  if (typeof opener === 'string') return chooseEntry(opener);
  const button = screen.getByRole('button', { name: opener });
  openWith(button);
  return button;
}

/** `fr`: the requirements the row's tests cover, named in their titles. */
const HUD_DIALOGS: { name: string; opener: RegExp | string; close: string; fr: string }[] = [
  { name: 'Diplomacy — Testland', opener: /^Diplomacy$/, close: 'Close diplomacy', fr: 'FR-236' },
  { name: 'Warehouse', opener: 'Warehouse', close: 'Close Warehouse', fr: 'FR-236 FR-1064' },
  { name: 'Capital — Testland', opener: 'Capital', close: 'Close capital', fr: 'FR-236' },
  // FR-250 (FR-236's list with the M7 dialogs): the continent's market is "partners", so its market dialog is the Board of
  // Trade (two-islands keeps the World market: tests/ui/boardOfTrade.test.tsx); FR-195 adds the Deal Book
  { name: 'Board of Trade — Testland', opener: /Open Market/, close: 'Close Board of Trade', fr: 'FR-236 FR-250' },
  { name: 'Deal Book — Testland', opener: 'Deal Book', close: 'Close Deal Book', fr: 'FR-236 FR-250' },
  { name: 'Transportation of Commodities', opener: /Transportation of Commodities/, close: 'Close transport', fr: 'FR-236' },
  { name: 'About', opener: 'About', close: 'Close about', fr: 'FR-236' },
];

describe('FR-236 every dialog is a modal dialog', () => {
  it.each(HUD_DIALOGS)('$fr $name: role dialog, aria-modal, named by its visible title', ({ name, opener }) => {
    show(start());
    render(<Dialogs />);
    openFrom(opener);

    const dialog = screen.getByRole('dialog', { name });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.hasAttribute('aria-label')).toBe(false);
    const title = document.getElementById(dialog.getAttribute('aria-labelledby') ?? '');
    expect(title && dialog.contains(title)).toBe(true);
    expect(text(title!)).toBe(name);
  });

  it.each(HUD_DIALOGS)('$fr $name: the focus moves to its first control on open and back to the opener on close', ({ name, opener, close }) => {
    show(start());
    render(<Dialogs />);
    const button = openFrom(opener);

    const dialog = screen.getByRole('dialog', { name });
    const controls = tabCycle(dialog);
    expect(controls[0]).toBe(focused());
    // The first control in the page order of the dialog
    const firstInOrder = [...dialog.querySelectorAll<HTMLElement>('button, select, input, a[href]')].find((el) => !(el as HTMLButtonElement).disabled);
    expect(focused()).toBe(firstInOrder);

    fireEvent.click(within(dialog).getByRole('button', { name: close }));
    expect(screen.queryByRole('dialog', { name })).toBeNull();
    expect(focused()).toBe(button);
  });

  it.each(HUD_DIALOGS)('$fr $name: Tab and Shift+Tab stay inside, from the last control to the first and back', ({ name, opener }) => {
    show(start());
    render(<Dialogs />);
    openFrom(opener);
    const dialog = screen.getByRole('dialog', { name });

    const controls = tabCycle(dialog);
    // Tab visits every control of the dialog that takes the focus, in page order (jsdom moves no focus on its own); a
    // control in a closed part (`hidden`, the Capital's other sections: FR-565) takes none
    const enabled = [...dialog.querySelectorAll<HTMLElement>('button, select, input, a[href], [tabindex]')].filter(
      (el) => !(el as HTMLButtonElement).disabled && el.tabIndex >= 0 && !el.closest('[hidden]')
    );
    expect(enabled.length).toBeGreaterThan(0);
    expect(controls).toEqual(enabled);
    // Back from the first control: the last one
    press('Tab', true);
    expect(focused()).toBe(controls[controls.length - 1]);
    press('Tab');
    expect(focused()).toBe(controls[0]);
  });

  it.each(HUD_DIALOGS)('$fr $name: Escape closes it and the focus goes back to the opener', ({ name, opener }) => {
    show(start());
    render(<Dialogs />);
    const button = openFrom(opener);
    expect(screen.getByRole('dialog', { name })).toBeTruthy();

    press('Escape');
    expect(screen.queryByRole('dialog', { name })).toBeNull();
    expect(focused()).toBe(button);
  });

  it.each(HUD_DIALOGS)('$fr $name: a click on the backdrop closes it; a click inside, or a drag that ends outside, does not', ({ name, opener }) => {
    show(start());
    render(<Dialogs />);
    const button = openFrom(opener);
    const dialog = screen.getByRole('dialog', { name });

    clickOn(dialog);
    fireEvent.mouseDown(dialog);
    fireEvent.mouseUp(backdropOf(dialog));
    fireEvent.click(backdropOf(dialog));
    expect(screen.getByRole('dialog', { name })).toBe(dialog);

    clickOn(backdropOf(dialog));
    expect(screen.queryByRole('dialog', { name })).toBeNull();
    expect(focused()).toBe(button);
  });

  it('FR-236 Construction Options: a modal dialog named by its title; Escape and the backdrop close it', () => {
    const opened = { isConstructionModalOpen: true, constructionModalTileId: '2-9', constructionModalWorkerId: 'worker-nation-1-7' };
    show(start(), opened);
    const { unmount } = render(<ConstructionOptionsModal />);
    let dialog = screen.getByRole('dialog', { name: 'Construction Options' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.contains(focused())).toBe(true);
    press('Escape');
    expect(useGameStore.getState().isConstructionModalOpen).toBe(false);
    unmount();

    show(start(), opened);
    render(<ConstructionOptionsModal />);
    dialog = screen.getByRole('dialog', { name: 'Construction Options' });
    clickOn(backdropOf(dialog));
    expect(useGameStore.getState().isConstructionModalOpen).toBe(false);
    expect(submitted).toEqual([]);
  });

  it('FR-236 Construction Options: the focus on its first control, Tab and Shift+Tab stay inside, Escape gives the focus back to the element that opened it (QA review F2)', () => {
    show(start());
    render(
      <>
        <button>Engineer</button>
        <ConstructionOptionsModal />
      </>
    );
    const opener = screen.getByRole('button', { name: 'Engineer' });
    act(() => opener.focus());
    act(() => useGameStore.setState({ isConstructionModalOpen: true, constructionModalTileId: '2-9', constructionModalWorkerId: 'worker-nation-1-7' }));
    const dialog = screen.getByRole('dialog', { name: 'Construction Options' });
    // FR-1133: on the capital the fort's upgrade comes first
    expect(focused()).toBe(within(dialog).getByRole('button', { name: 'Upgrade Fort to level 2' }));

    const controls = tabCycle(dialog);
    expect(controls.map(text)).toEqual(['Upgrade Fort to level 2', 'Build Depot', 'Cancel']);
    press('Tab', true);
    expect(focused()).toBe(controls[controls.length - 1]);
    press('Tab');
    expect(focused()).toBe(controls[0]);

    press('Escape');
    expect(screen.queryByRole('dialog', { name: 'Construction Options' })).toBeNull();
    expect(focused()).toBe(opener);
  });
});

describe('FR-236 a stack of dialogs: only the top one answers', () => {
  it('FR-236 Diplomacy over Capital: Escape closes Diplomacy only, the focus goes back to the capital\'s button; Escape again closes Capital', () => {
    show(start());
    render(<Dialogs />);
    const openCapital = chooseEntry('Capital');
    const capital = screen.getByRole('dialog', { name: 'Capital — Testland' });
    const fromCapital = within(capital).getByRole('button', { name: 'Diplomacy' });
    openWith(fromCapital);
    const diplomacy = screen.getByRole('dialog', { name: 'Diplomacy — Testland' });
    expect(diplomacy.contains(focused())).toBe(true);
    tabCycle(diplomacy);

    press('Escape');
    expect(screen.queryByRole('dialog', { name: 'Diplomacy — Testland' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Capital — Testland' })).toBe(capital);
    expect(focused()).toBe(fromCapital);

    press('Escape');
    expect(screen.queryByRole('dialog', { name: 'Capital — Testland' })).toBeNull();
    expect(focused()).toBe(openCapital);
  });

  it('FR-236 the transport plan over Capital: its backdrop closes it alone', () => {
    show(start());
    render(<Dialogs />);
    chooseEntry('Capital');
    const capital = screen.getByRole('dialog', { name: 'Capital — Testland' });
    // FR-565: the button is in the Transport section
    fireEvent.click(within(capital).getByRole('button', { name: 'Transport' }));
    const fromCapital = within(capital).getByRole('button', { name: 'Transportation of Commodities' });
    openWith(fromCapital);
    const transport = screen.getByRole('dialog', { name: 'Transportation of Commodities' });

    clickOn(backdropOf(transport));
    expect(screen.queryByRole('dialog', { name: 'Transportation of Commodities' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Capital — Testland' })).toBe(capital);
    expect(focused()).toBe(fromCapital);
  });
});

describe('FR-236 FR-175 Accept Offer', () => {
  const withOffer = (): GameState => ({ ...start(), turn: 2, proposals: [{ id: 'proposal-1-1', fromId: N2, toId: N1, kind: 'alliance', turn: 1 }] });

  it('FR-236 a modal dialog named "Accept Offer" that takes the focus itself (Enter accepts); Tab stays inside', () => {
    show(withOffer());
    render(<AcceptOfferModal />);
    const dialog = screen.getByRole('dialog', { name: 'Accept Offer' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(text(document.getElementById(dialog.getAttribute('aria-labelledby')!)!)).toBe('Accept Offer');
    expect(focused()).toBe(dialog);

    press('Tab');
    const controls = tabCycle(dialog);
    expect(controls.map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(['Close offer', 'Reject', 'Accept']);
  });

  it('FR-236 FR-175 a click on the backdrop closes it as its × button does: no answer, the proposal stays', () => {
    show(withOffer());
    render(<AcceptOfferModal />);
    clickOn(backdropOf(screen.getByRole('dialog', { name: 'Accept Offer' })));
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    expect(submitted).toEqual([]);
    expect(proposalAnswer(useGameStore.getState().game, 'proposal-1-1')).toBeUndefined();
    expect(useGameStore.getState().dismissedProposalIds).toEqual(['proposal-1-1']);
  });

  it('FR-236 FR-175 the next offer takes the focus again (focusKey): after a click left the focus on Reject, Enter accepts the next offer (QA review F2)', () => {
    const second = { id: 'proposal-1-2', fromId: N2, toId: N1, kind: 'alliance' as const, turn: 1 };
    show({ ...withOffer(), proposals: [...withOffer().proposals!, second] });
    render(<AcceptOfferModal />);
    const dialog = screen.getByRole('dialog', { name: 'Accept Offer' });
    const reject = within(dialog).getByRole('button', { name: 'Reject' });
    // A mouse click focuses the button in Chrome; jsdom moves no focus on a click, so the test focuses it first
    act(() => reject.focus());
    fireEvent.click(reject);

    // The same dialog shows the next offer, and the focus is on the dialog again, not on the button clicked
    expect(screen.getByRole('dialog', { name: 'Accept Offer' })).toBe(dialog);
    expect(focused()).toBe(dialog);
    press('Enter');
    expect(submitted).toEqual([
      { kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false },
      { kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-2', accept: true },
    ]);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
  });

  it('FR-236 FR-175 once answered, Accept Offer gives the focus back to the element that had it when the offer opened (QA review F2)', () => {
    show(start());
    render(
      <>
        <button>End turn</button>
        <AcceptOfferModal />
      </>
    );
    const before = screen.getByRole('button', { name: 'End turn' });
    act(() => before.focus());
    act(() => useGameStore.setState({ game: withOffer() }));
    const dialog = screen.getByRole('dialog', { name: 'Accept Offer' });
    expect(focused()).toBe(dialog);

    press('Escape');
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: false }]);
    expect(screen.queryByRole('dialog', { name: 'Accept Offer' })).toBeNull();
    expect(focused()).toBe(before);
  });
});

describe('FR-409 one dialog at a time: the Battle screens, the Council screen, then each offer', () => {
  const ARVELIA_P = 'province-minor-1';
  /** A one-round battle the player fought at Arvelia, enough for the Battle screen. */
  const battle: BattleReport = {
    nationId: N1,
    provinceId: ARVELIA_P,
    attackerIds: [N1],
    defenderId: 'minor-1',
    fortLevel: 0,
    regiments: [
      { id: 'regiment-1', ownerId: N1, type: 'regulars', name: '1st Regulars', side: 'attacker', startHealth: 100, endHealth: 90, fate: 'standing' },
      { id: 'regiment-39', ownerId: 'minor-1', type: 'minutemen', name: '1st Minutemen', side: 'defender', startHealth: 100, endHealth: 0, fate: 'destroyed' },
    ],
    rounds: [{ shots: [{ shooterId: 'regiment-1', targetId: 'regiment-39', hit: true, damage: 100 }] }],
    result: 'attacker-won',
    provinceTaken: true,
  };
  const offerTurn = (): GameState => ({ ...start(), turn: 2, proposals: [{ id: 'proposal-1-1', fromId: N2, toId: N1, kind: 'alliance', turn: 1 }] });
  const meeting = (s: GameState): CouncilMetEvent => ({ type: 'council-met', turn: 10, year: 1817, ...councilVote(s)! });
  const titles = () => screen.queryAllByRole('dialog').map((d) => d.getAttribute('aria-labelledby') && text(document.getElementById(d.getAttribute('aria-labelledby')!)!));

  it('FR-409 a battle, a Council meeting and an offer queued: one dialog in the DOM at a time, in that order; Enter in the Battle and Council screens answers no offer', () => {
    show(offerTurn(), { battleQueue: [battle], councilShown: meeting(start()) });
    render(
      <>
        <CouncilModal />
        <BattleModal />
        <AcceptOfferModal />
      </>
    );
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(titles()[0]).not.toBe('Accept Offer');
    expect(titles()[0]).not.toBe('Council of Governors');
    press('Enter');
    expect(submitted).toEqual([]);

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(titles()).toEqual(['Council of Governors']);
    press('Enter');
    expect(submitted).toEqual([]);

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(titles()).toEqual(['Accept Offer']);
    press('Enter');
    expect(submitted).toEqual([{ kind: 'answerProposal', nationId: N1, proposalId: 'proposal-1-1', accept: true }]);
    expect(screen.queryAllByRole('dialog')).toEqual([]);
  });

  it.each([
    ['Capital — Testland', { isCapitalOpen: true }],
    ['Diplomacy — Testland', { isDiplomacyOpen: true }],
  ] as const)('FR-409 an offer waits while another dialog is open (%s) and opens once it is closed', (name, ui) => {
    show(offerTurn(), ui);
    render(<Dialogs />);
    expect(titles()).toEqual([name]);

    press('Escape');
    expect(titles()).toEqual(['Accept Offer']);
    expect(submitted).toEqual([]);
  });
});

describe('FR-236 Game over has no close', () => {
  const finished = (): GameState => ({ ...start(), gameOver: { turn: 40, year: 1824, scores: [] } });

  it('FR-236 a modal dialog named "Game over"; the focus on its first control; Escape and the backdrop do nothing; Tab stays inside', () => {
    show(finished());
    render(<GameOverModal />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(focused()).toBe(within(dialog).getByRole('button', { name: 'Back to the map' }));

    press('Escape');
    clickOn(backdropOf(dialog));
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBe(dialog);
    expect(useGameStore.getState().isGameOverHidden).toBe(false);

    const controls = tabCycle(dialog);
    expect(controls.map(text)).toEqual(['Back to the map', 'New game']);
  });

  it('FR-236 "Back to the map" closes it and the focus goes back to the element that had it when the game ended (QA review F2)', () => {
    show(start());
    render(
      <>
        <button>Advance turn</button>
        <GameOverModal />
      </>
    );
    const before = screen.getByRole('button', { name: 'Advance turn' });
    act(() => before.focus());
    act(() => useGameStore.setState({ game: finished() }));
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(focused()).toBe(within(dialog).getByRole('button', { name: 'Back to the map' }));

    fireEvent.click(focused());
    expect(screen.queryByRole('dialog', { name: 'Game over' })).toBeNull();
    expect(focused()).toBe(before);
  });
});

describe('FR-236 one shared component, not per-dialog copies', () => {
  it('FR-236 every dialog renders components/Modal.tsx (directly or as a Card, FR-1300); no other component sets role="dialog" or aria-modal itself', () => {
    const dir = join(ROOT, 'src/app/components');
    const files = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx$/.test(e.name) ? [join(d, e.name)] : []));
    const shared = join(dir, 'Modal.tsx');
    expect(readFileSync(shared, 'utf8')).toMatch(/role="dialog"/);
    const setsRole = files(dir)
      .filter((f) => f !== shared)
      .filter((f) => /role=["']dialog["']|aria-modal/.test(readFileSync(f, 'utf8')));
    expect(setsRole.map((f) => f.slice(dir.length + 1))).toEqual([]);

    const dialogs = [
      'DiplomacyModal.tsx',
      'AcceptOfferModal.tsx',
      'WarehouseModal.tsx',
      'CapitalModal.tsx',
      'MarketModal.tsx',
      join('market', 'BoardOfTrade.tsx'),
      'DealBookModal.tsx',
      'TransportAllocationModal.tsx',
      'ConstructionOptionsModal.tsx',
      'GameOverModal.tsx',
      // M10 (FR-298): the Council screen
      'CouncilModal.tsx',
      join('HUD', 'AboutPanel.tsx'),
      // M12 (spec trap 1, review L3-05): Saved game, How to play, ConfirmSpend and the Cancel question (Tile Info)
      'SavedGameDialog.tsx',
      'HowToPlay.tsx',
      'ConfirmSpend.tsx',
      // FR-1304: the Cancel and Disband questions moved from Tile Info to one question card
      join('HUD', 'orders', 'QuestionCard.tsx'),
      // the army dialogs, which rendered Modal before the list named them
      'ArmyModal.tsx',
      'AttackModal.tsx',
      'BattleModal.tsx',
      'ArmouryModal.tsx',
    ];
    const withoutModal = dialogs.filter((f) => !/<(Modal|Card)\b/.test(readFileSync(join(dir, f), 'utf8')));
    expect(withoutModal).toEqual([]);
  });
});

// FR-425 (UIV-13) and FR-428 (MKT-15): the Board of Trade's layout at 800x600 and at 390x844. jsdom has no layout, so the
// rules are read from the style sheet; e2e/m12-dialogs.spec.ts measures them in the browser.
describe('FR-425 FR-428 the Board of Trade on smaller windows', () => {
  const css = () => readFileSync(join(ROOT, 'src/app/components/market/Market.module.css'), 'utf8');
  const block = (query: string) => {
    const at = css().indexOf(`@media ${query} {`);
    expect(at, `no @media ${query}`).toBeGreaterThanOrEqual(0);
    return /\{([\s\S]*?)\n\}/.exec(css().slice(at))?.[1] ?? '';
  };

  it('FR-425 up to 1000 px the Minor nations column wraps its chips and the step lines narrow, so it needs no sideways scroll', () => {
    const rules = block('(max-width: 1000px)');
    expect(rules).toMatch(/\.partner \{[^}]*white-space: normal;/);
    expect(rules).toMatch(/\.partners \{[^}]*flex-direction: column;/);
    expect(rules).toMatch(/\.stepNote \{[^}]*width: \d+px;/);
    expect(rules).toMatch(/\.boardTable th \{[^}]*white-space: normal;/);
  });

  it('FR-428 below 600 px each row is a block: the name, then price and stock, then Bid and Offer side by side, then the minors', () => {
    const rules = block('(max-width: 599.98px)');
    expect(rules).toMatch(/\.board \{[^}]*width: calc\(var\(--win-w\) - 16px\);/);
    // FR-608: Board-only selectors → Board and World market share the accessible header and two-column layout.
    expect(rules).toMatch(/\.boardTable thead,\s*\.worldTable thead \{[^}]*position: absolute;/);
    expect(rules).toMatch(/\.boardTable tr,\s*\.worldTable tr \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/);
    expect(rules).toMatch(/\.boardTable td:nth-child\(1\),\s*\.boardTable td:nth-child\(6\) \{[^}]*grid-column: 1 \/ -1;/);
  });

  // Re-recorded by M18c FR-574: old Commodity, Price, In warehouse, Buy, Sell, Minor nations; still six columns in the
  // places the narrow rules count on (1 the name, 6 the minors), now name, price, stock, the Buy/Sell choice, its stepper
  it('FR-428 FR-574 the Board keeps the columns its narrow rules count on: name, price, stock, order, quantity, market', () => {
    show(start(), { isMarketOpen: true });
    render(<MarketModal />);
    const head = within(screen.getByRole('dialog', { name: 'Board of Trade — Testland' }).querySelector('table')!).getAllByRole('columnheader').map((th) => text(th));
    expect(head).toEqual(['Commodity', 'Price', 'Available', 'Order', 'Amount', 'Who trades it']);
  });
});
