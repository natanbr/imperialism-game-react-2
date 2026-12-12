// @vitest-environment jsdom
// FR-790 to FR-795 (roadmap "New-player guidance", 2026-12-02): a guided tutorial for a new player's first turn, a view
// only. It starts from How to play or About, shows one step at a time in a card that is not a dialog, moves on by itself
// when the store shows a step done, and rings the control the step names.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Tutorial, targetBox } from '@/components/tutorial/Tutorial';
import { tutorialSnapshot, tutorialSteps } from '@/components/tutorial/tutorialSteps';
import { HowToPlay, howToPlayText } from '@/components/HowToPlay';
import { TopBar } from '@/components/HUD/TopBar';
import { EndTurnButton } from '@/components/HUD/EndTurnButton';
import { CityButton } from '@/components/city/CityView';
import { useGameStore } from '@/store/rootStore';
import { newGame } from '@/engine';
import { WorkerStatus } from '@/types/Workers';
import { DEMO_START } from '@/engine/world/demoStart';
import type { GameState } from '@/types/GameState';
import { text } from './domText';

const N1 = 'nation-1';
const STEP_IDS = ['goal', 'civilians', 'city', 'building', 'production', 'diplomacy', 'market', 'army', 'end-turn', 'finish'];
const store = () => useGameStore.getState();
const card = () => screen.getByTestId('tutorial');
const stepId = () => card().getAttribute('data-step');

function setUp(step: number | null = 0, game: GameState = newGame({ seed: 1, world: 'continent' })) {
  useGameStore.setState({ ...useGameStore.getInitialState(), game, activeNationId: N1, tutorialStep: step });
}

/** The game with one of the player's available civilians given a job: FR-432's idle count one lower. */
function withOneCivilianBusy(game: GameState): GameState {
  let done = false;
  const tiles = game.map.tiles.map((row) =>
    row.map((tile) => ({
      ...tile,
      workers: tile.workers.map((w) => {
        if (done || w.nationId !== N1 || w.status !== WorkerStatus.Available) return w;
        done = true;
        return { ...w, status: WorkerStatus.Working };
      }),
    }))
  );
  return { ...game, map: { ...game.map, tiles } };
}

beforeEach(() => setUp(null));
afterEach(() => vi.restoreAllMocks());

describe('FR-790 the tutorial starts from How to play and About, and a new game ends it', () => {
  it('FR-790 How to play holds "Start the tutorial": it closes How to play, records it as closed and shows step 1, focused', () => {
    setUp(null);
    useGameStore.setState({ isHowToPlayOpen: true });
    const onClose = vi.fn(() => store().closeHowToPlay());
    render(
      <>
        <HowToPlay onClose={onClose} />
        <Tutorial />
      </>
    );
    expect(screen.queryByTestId('tutorial')).toBeNull();
    fireEvent.click(within(screen.getByRole('dialog', { name: 'How to play' })).getByRole('button', { name: 'Start the tutorial' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(store().isHowToPlayOpen).toBe(false);
    expect(store().tutorialStep).toBe(0);
    expect(stepId()).toBe('goal');
    expect(document.activeElement).toBe(card());
  });

  it('FR-790 How to play keeps Close as its last control (FR-529 focus)', () => {
    setUp(null);
    render(<HowToPlay onClose={() => undefined} />);
    const buttons = within(screen.getByRole('dialog', { name: 'How to play' })).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Start the tutorial', 'Close']);
    expect(document.activeElement?.textContent).toBe('Close');
  });

  it('FR-790 About holds "Tutorial": About closes and the tutorial starts on step 1', () => {
    setUp(null);
    render(
      <>
        <TopBar />
        <Tutorial />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: /About/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'About' })).getByRole('button', { name: 'Tutorial' }));
    expect(screen.queryByRole('dialog', { name: 'About' })).toBeNull();
    expect(stepId()).toBe('goal');
  });

  it('FR-790 a new game and a restored game end a running tutorial', () => {
    setUp(3);
    act(() => store().startNewGame({ seed: 2 }));
    expect(store().tutorialStep).toBeNull();
    setUp(3);
    const { game, activeNationId } = store();
    act(() => store().restoreGame({ game, replayBoundary: 0, activeNationId, eventLog: [], rankHistory: [], orderLog: [], ordersThisTurn: [], turnStartTreasuries: {} } as never));
    expect(store().tutorialStep).toBeNull();
  });
});

describe('FR-791 the card: not a dialog, one step at a time, Back, Next, Finish and End tutorial', () => {
  it('FR-791 no role="dialog" anywhere (so "n", "c" and the map keys keep working) and a complementary region named by the step', () => {
    setUp(0);
    render(<Tutorial />);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const region = screen.getByRole('complementary', { name: 'Welcome, Governor' });
    expect(text(region)).toContain('Tutorial · step 1 of 10');
  });

  it('FR-791 Back is off on step 1; Next and Back move one step; the last step has Finish, which ends the tutorial', () => {
    setUp(0);
    render(<Tutorial />);
    expect((screen.getByRole('button', { name: 'Back' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('civilians');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(stepId()).toBe('goal');
    for (let i = 1; i < STEP_IDS.length; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('finish');
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(store().tutorialStep).toBeNull();
    expect(screen.queryByTestId('tutorial')).toBeNull();
  });

  it('FR-791 the × button ends the tutorial on any step', () => {
    setUp(4);
    render(<Tutorial />);
    fireEvent.click(screen.getByRole('button', { name: 'End tutorial' }));
    expect(store().tutorialStep).toBeNull();
  });

  it('FR-791 the tutorial is a view only: walking every step leaves the game state as it was', () => {
    setUp(0);
    const before = store().game;
    render(<Tutorial />);
    for (let i = 1; i < STEP_IDS.length; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(store().game).toBe(before);
  });
});

describe('FR-792 the steps of the first turn', () => {
  it('FR-792 ten steps in order: goal, civilians, City, a mill, production, Diplomacy, Board of Trade, army, End Turn, finish', () => {
    expect(tutorialSteps(newGame({ seed: 1, world: 'continent' }), N1).map((s) => s.id)).toEqual(STEP_IDS);
  });

  it('FR-796 two islands (no provinces, the world market) leaves out Diplomacy, the Board of Trade and the army', () => {
    expect(tutorialSteps(newGame({ seed: 1, world: 'two-islands' }), N1).map((s) => s.id)).toEqual(
      STEP_IDS.filter((id) => !['diplomacy', 'market', 'army'].includes(id))
    );
  });

  it('FR-792 the production step names the Demo stock from the Demo rules', () => {
    expect(tutorialSteps(newGame({ seed: 1, world: 'continent' }), N1)[4].text.join(' ')).toContain(`starts with ${DEMO_START.stockFloor} of every resource`);
  });

  it('FR-792 the goal and the money step read How to play\'s numbers from the game (FR-431)', () => {
    const game = newGame({ seed: 1, world: 'continent' });
    const steps = tutorialSteps(game, N1);
    const howTo = howToPlayText(game);
    expect(steps[0].text[0]).toBe(howTo.goal);
    expect(steps[5].text[0]).toBe(howTo.money);
    const short = { ...game, turnLimit: 12 } as GameState;
    expect(tutorialSteps(short, N1)[0].text[0]).toBe(howToPlayText(short).goal);
  });

  it('FR-792 each step that asks for an action names its control on the screen', () => {
    const targets = Object.fromEntries(tutorialSteps(newGame({ seed: 1, world: 'continent' }), N1).map((s) => [s.id, s.target]));
    expect(targets).toEqual({
      goal: undefined,
      civilians: `[data-testid="worker-stack"][data-nation-id="${N1}"]`,
      city: '[data-tutorial="city"]',
      building: '[data-testid="city-textileMill"]',
      production: undefined,
      diplomacy: '[data-tutorial="diplomacy"]',
      market: '[data-tutorial="market"]',
      army: `button[data-testid="army-marker"][data-owner-id="${N1}"]`,
      'end-turn': '[data-tutorial="advance-turn"]',
      finish: undefined,
    });
  });

  it('FR-792 the controls carry the marks the steps look for', () => {
    setUp(null);
    render(
      <>
        <TopBar />
        <CityButton />
        <EndTurnButton />
      </>
    );
    expect(screen.getByRole('button', { name: /Diplomacy/ }).getAttribute('data-tutorial')).toBe('diplomacy');
    expect(screen.getByRole('button', { name: /Open Market/ }).getAttribute('data-tutorial')).toBe('market');
    expect(screen.getByRole('button', { name: /Advance Turn/ }).getAttribute('data-tutorial')).toBe('advance-turn');
    expect(screen.getByRole('button', { name: /City/ }).getAttribute('data-tutorial')).toBe('city');
  });

  it('FR-792 the army step says battles are fought for the player, lightly (the battle redesign is parked)', () => {
    const army = tutorialSteps(newGame({ seed: 1, world: 'continent' }), N1).find((s) => s.id === 'army')!;
    expect(army.text.join(' ')).toContain('Choose on map');
    expect(army.text.join(' ')).toContain('Battles are fought out at End Turn');
  });
});

describe('FR-793 a step the store shows done moves on by itself', () => {
  const at = (id: string) => STEP_IDS.indexOf(id);

  it('FR-793 civilians: one more civilian given a job moves to the City step; nothing done stays', () => {
    setUp(at('civilians'));
    render(<Tutorial />);
    expect(stepId()).toBe('civilians');
    act(() => useGameStore.setState({ game: withOneCivilianBusy(store().game) }));
    expect(stepId()).toBe('city');
  });

  it.each([
    ['city', { isCityOpen: true }, 'building'],
    ['building', { isCapitalOpen: true }, 'production'],
    ['diplomacy', { isDiplomacyOpen: true }, 'market'],
    ['market', { isMarketOpen: true }, 'army'],
    ['army', { armySelection: { provinceId: 'p', regimentIds: ['r'] }, armyProvinceId: null }, 'end-turn'],
  ] as const)('FR-793 %s moves on when the store shows it done', (from, change, to) => {
    setUp(at(from));
    render(<Tutorial />);
    expect(stepId()).toBe(from);
    act(() => useGameStore.setState(change as never));
    expect(stepId()).toBe(to);
  });

  it('FR-793 a City opened from the map moves through to the mill step as the player clicks', () => {
    setUp(at('city'));
    render(<Tutorial />);
    act(() => store().openCity());
    expect(stepId()).toBe('building');
    act(() => store().openCityTarget({ kind: 'building', building: 'textileMill' }));
    expect(stepId()).toBe('production');
    // FR-729: the mill's own popup is where the cards are; closing it moves on
    act(() => store().closeCityBuilding());
    expect(stepId()).toBe('diplomacy');
  });

  it('FR-793 End Turn: the next turn moves to the last step, which stays until Finish', () => {
    setUp(at('end-turn'));
    render(<Tutorial />);
    act(() => useGameStore.setState({ game: { ...store().game, turn: store().game.turn + 1 } }));
    expect(stepId()).toBe('finish');
    expect(store().tutorialStep).toBe(at('finish'));
  });

  it('FR-793 the welcome waits for Next; the production step moves on when the Capital it was shown over closes', () => {
    setUp(0);
    render(<Tutorial />);
    act(() => useGameStore.setState({ isCapitalOpen: true, isCityOpen: true }));
    expect(stepId()).toBe('goal');
    act(() => store().setTutorialStep(at('production')));
    expect(stepId()).toBe('production');
    act(() => useGameStore.setState({ isCapitalOpen: false }));
    expect(stepId()).toBe('diplomacy');
  });

  it('FR-793 regiments ticked on the open Army screen are not yet a march: the step waits until the screen closes (Choose on map)', () => {
    setUp(at('army'));
    render(<Tutorial />);
    act(() => useGameStore.setState({ armyProvinceId: 'p' }));
    act(() => store().selectRegiments('p', ['r']));
    expect(stepId()).toBe('army');
    act(() => useGameStore.setState({ armyProvinceId: null }));
    expect(stepId()).toBe('end-turn');
  });

  it('FR-793 Back onto a step that is already done stays there (the City still open), and Next goes on', () => {
    setUp(at('city'));
    render(<Tutorial />);
    act(() => store().openCity());
    expect(stepId()).toBe('building');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(stepId()).toBe('city');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(stepId()).toBe('building');
  });

  it('FR-793 a step counts from when it was shown: civilians already busy before it do not move it on', () => {
    setUp(at('civilians'), withOneCivilianBusy(newGame({ seed: 1, world: 'continent' })));
    render(<Tutorial />);
    expect(stepId()).toBe('civilians');
  });

  it('FR-793 the snapshot reads the store', () => {
    setUp(0);
    const snap = tutorialSnapshot(store());
    expect(snap).toMatchObject({ turn: store().game.turn, isCityOpen: false, regimentsSelected: false });
    expect(snap.idleCivilians).toBeGreaterThan(0);
  });
});

describe('FR-794 a ring around the step\'s control', () => {
  const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

  function placed(el: HTMLElement, box: DOMRect) {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(box);
  }

  it('FR-794 the ring is drawn 4 px outside the control and hidden from assistive technology', () => {
    setUp(STEP_IDS.indexOf('city'));
    render(<CityButton />);
    placed(screen.getByRole('button', { name: /City/ }), rect(12, 600, 90, 44));
    render(<Tutorial />);
    const ring = screen.getByTestId('tutorial-ring');
    expect(ring.getAttribute('aria-hidden')).toBe('true');
    expect([ring.style.left, ring.style.top, ring.style.width, ring.style.height]).toEqual(['8px', '596px', '98px', '52px']);
    expect(screen.queryByTestId('tutorial-hint')).toBeNull();
  });

  it('FR-794 no ring, and a hint, when the control is under an inert part (the map under the City) or not in the window', () => {
    document.body.innerHTML = '<div inert><button data-tutorial="city">City</button></div><button data-x="out">Out</button>';
    placed(document.querySelector('[data-tutorial="city"]')!, rect(12, 600, 90, 44));
    placed(document.querySelector('[data-x="out"]')!, rect(12, 5000, 90, 44));
    expect(targetBox('[data-tutorial="city"]')).toBeNull();
    expect(targetBox('[data-x="out"]')).toBeNull();
    expect(targetBox(undefined)).toBeNull();
    document.body.innerHTML = '';

    setUp(STEP_IDS.indexOf('city'));
    render(<Tutorial />);
    expect(screen.queryByTestId('tutorial-ring')).toBeNull();
    expect(text(screen.getByTestId('tutorial-hint'))).toContain('Close the screen in front of it, or scroll the map');
  });

  it('FR-794 a control covered by something else (a dialog\'s backdrop) has no ring', () => {
    document.body.innerHTML = '<button data-x="t">T</button><div data-x="cover"></div>';
    const target = document.querySelector<HTMLElement>('[data-x="t"]')!;
    placed(target, rect(10, 10, 20, 20));
    const cover = document.querySelector('[data-x="cover"]')!;
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => cover });
    expect(targetBox('[data-x="t"]')).toBeNull();
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target });
    expect(targetBox('[data-x="t"]')).not.toBeNull();
    delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    document.body.innerHTML = '';
  });

  it('FR-794 the first match that can be seen wins', () => {
    document.body.innerHTML = '<button class="t" hidden>A</button><button class="t">B</button>';
    const [, b] = [...document.querySelectorAll<HTMLElement>('.t')];
    placed(b, rect(100, 100, 20, 10));
    expect(targetBox('.t')).toEqual({ left: 100, top: 100, width: 20, height: 10 });
    document.body.innerHTML = '';
  });
});
