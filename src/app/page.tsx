'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { HUD } from './components/HUD';
import { CapitalSitePane } from './components/HUD/CapitalSitePane';
import { TopBar } from './components/HUD/TopBar';
import { CapitalSiteCards } from './components/CapitalSiteCards';
import { selectIsChoosingCapital } from './store/capitalSiteView';
import { MapView } from './components/MapView';
import { WarehouseModal } from './components/WarehouseModal';
import { CapitalModal } from './components/CapitalModal';
import { CityView } from './components/city/CityView';
import { selectNextOfKind } from './components/army/NextArmyButton';
import { CityBuildingModal } from './components/city/CityBuildingModal';
import { DealBookModal } from './components/DealBookModal';
import { MarketRoundModal } from './components/MarketRoundModal';
import { OfferSheetModal } from './components/OfferSheetModal';
import { ImperialTimesModal } from './components/ImperialTimesModal';
import { InterceptionsModal } from './components/InterceptionsModal';
import { SeaBattleModal } from './components/navy/SeaBattleModal';
import { RewardModal } from './components/RewardModal';
import { DiplomacyModal } from './components/DiplomacyModal';
import { AcceptOfferModal } from './components/AcceptOfferModal';
import { DefenderPrompt } from './components/DefenderPrompt';
import { ArmyModal } from './components/ArmyModal';
import { ArmouryModal } from './components/ArmouryModal';
import { AttackModal } from './components/AttackModal';
import { BattleModal } from './components/BattleModal';
import { CouncilModal } from './components/CouncilModal';
import { GameOverModal } from './components/GameOverModal';
import { SavedGameDialog } from './components/SavedGameDialog';
import { StartMenu } from './components/StartMenu';
import { HowToPlay } from './components/HowToPlay';
import TransportAllocationModal from './components/TransportAllocationModal';
import { ConstructionOptionsModal } from './components/ConstructionOptionsModal';
import { useGameStore } from './store/rootStore';
import { selectActiveNationCapacity } from './store/selectors';
import { HOW_TO_PLAY_SEEN_KEY, readFlag, readSave, startAutosave, writeFlag, type SaveSlot } from './store/persistence';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { showScreen } from './components/card/ScreenSwitch';
import { beginTutorial, endTurnAndGoOn, openMap, selectNextCivilian, startNewGameOnCapital } from './hooks/mapActions';
import { Toasts } from './components/Toasts';
import { Tutorial } from './components/tutorial/Tutorial';

// FR-1216: F6 and F7 cycle one kind of unit each
/** FR-1402, FR-1417: the original's four screens; from one to another without the map in between. */
const SCREEN_KEYS = { 1: () => showScreen('transport'), 2: () => showScreen('city'), 3: () => showScreen('trade'), 4: () => showScreen('diplomacy') };
const selectNextArmyOnly = () => selectNextOfKind('army');
const selectNextSquadron = () => selectNextOfKind('squadron');

// Keep the market screens in their own production chunk. Merging them into the map page
// exceeds Turbopack 15's source-position limit during code generation.
const MarketModal = dynamic(() => import('./components/MarketModal').then(module => module.MarketModal), {
  // Give the closed Market its own Suspense boundary so the HUD can hydrate independently.
  loading: () => null,
});

/**
 * The game in play (FR-359, FR-360, FR-362): at the start the page reads the save slot once (the only place that loads a
 * save). A save, usable or not, waits for the player's choice in the "Saved game" dialog. An empty slot is a first visit
 * and opens the start menu (FR-1456), unless this browser has closed How to play before (its save is gone): that plays the
 * store's new game at once. Once the game in play is decided the autosave keeps the slot up to date (FR-357, FR-358) and the
 * page asks before leaving only while the game is not stored (FR-363). A game started or continued here opens How to play
 * in a browser that has not closed it before (FR-430): the first game autosaves at once, so a reload before Close offers
 * that game to continue (M12 review L3-03).
 */
function useSavedGame() {
  const [offered, setOffered] = useState<Exclude<SaveSlot, { kind: 'empty' }> | null>(null);
  const [firstVisit, setFirstVisit] = useState(false);
  const [playing, setPlaying] = useState(false);
  // Read once per page load: React's development double effects must not read the slot the first run just wrote
  const decided = useRef(false);

  useEffect(() => {
    if (decided.current) return;
    decided.current = true;
    const slot = readSave();
    if (slot.kind !== 'empty') setOffered(slot);
    else if (readFlag(HOW_TO_PLAY_SEEN_KEY)) setPlaying(true);
    else setFirstVisit(true);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const autosave = startAutosave(useGameStore);
    // The game now in play: a new one, or the restored one with a fresh date
    autosave.saveNow();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!autosave.beforeUnload()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      autosave.stop();
    };
  }, [playing]);

  const decide = (start: () => void) => {
    start();
    setOffered(null);
    setFirstVisit(false);
    setPlaying(true);
  };
  return {
    offered,
    firstVisit,
    // The menu's form has started the game (startGameOnCapital closes every dialog), so How to play opens after it
    onStarted: () => decide(offerHowToPlay),
    onTutorial: () =>
      decide(() => {
        startNewGameOnCapital();
        // As from How to play: starting the tutorial counts as having seen it (FR-430, FR-790)
        writeFlag(HOW_TO_PLAY_SEEN_KEY);
        beginTutorial();
      }),
    onContinue: () =>
      decide(() => {
        if (offered?.kind === 'usable') useGameStore.getState().restoreGame(offered.save);
        openMap();
        // The restore closes every dialog, so How to play opens after it
        offerHowToPlay();
      }),
    onNewGame: () =>
      decide(() => {
        // The new game closes every dialog (startNewGame), so How to play opens after it
        startNewGameOnCapital();
        offerHowToPlay();
      }),
  };
}

/** FR-430: How to play until the browser has closed it once; the flag is written when it is closed, not when it opens. */
function offerHowToPlay() {
  if (!readFlag(HOW_TO_PLAY_SEEN_KEY)) useGameStore.getState().openHowToPlay();
}

export default function Home() {
  const isTransportAllocationOpen = useGameStore((s) => s.isTransportAllocationOpen);
  const closeTransportAllocation = useGameStore((s) => s.closeTransportAllocation);
  const capacity = useGameStore(selectActiveNationCapacity);
  const isHowToPlayOpen = useGameStore((s) => s.isHowToPlayOpen);
  const isCityOpen = useGameStore((s) => s.isCityOpen);
  const closeHowToPlay = useGameStore((s) => s.closeHowToPlay);
  const { offered, firstVisit, onStarted, onTutorial, onContinue, onNewGame } = useSavedGame();

  // FR-1577: no turn, unit or screen before the capital stands
  const choosingSite = useGameStore(selectIsChoosingCapital);
  const keysOff = isCityOpen || choosingSite;

  // Enable keyboard shortcuts: "n" ends the turn as Advance Turn does, under the same lock (FR-423); FR-1413: not from the
  // City, which covers the map and Advance Turn as the other three screens do
  // FR-1216: F5, F6, F7 the next civilian, army, squadron
  useKeyboardShortcuts({
    onAdvanceTurn: keysOff ? undefined : endTurnAndGoOn,
    onNextCivilian: keysOff ? undefined : selectNextCivilian,
    onNextArmy: keysOff ? undefined : selectNextArmyOnly,
    onNextSquadron: keysOff ? undefined : selectNextSquadron,
    // FR-1402: the pane's four screens, 1 to 4
    onScreen: choosingSite ? undefined : SCREEN_KEYS,
  });

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden" }}>
      {/* FR-535: in the order the eye meets them, so Tab runs the map, then the pane; each is placed by its own CSS, the bar drawn over the map by its z-index */}
      <TopBar />
      {/* FR-726: under the City the map and the pane are out of the Tab order and the accessibility tree */}
      <div style={{ display: "contents" }} inert={isCityOpen || undefined}>
        <MapView />
        {choosingSite ? <CapitalSitePane /> : <HUD />}
      </div>
      <CityView />
      {/* FR-569: refused orders and other messages slide in over the page */}
      <Toasts />
      <WarehouseModal />
      <CapitalModal />
      {/* FR-729: a City building's own popup */}
      <CityBuildingModal />
      <MarketModal />
      <DealBookModal />
      <ImperialTimesModal />
      <InterceptionsModal />
      <SeaBattleModal />
      <RewardModal />
      {/* FR-1183: after the Battle, Council and reward screens, before Accept Offer */}
      <OfferSheetModal />
      <MarketRoundModal />
      <DiplomacyModal />
      <ArmouryModal />
      <ArmyModal />
      <AttackModal />
      <ConstructionOptionsModal />
      <GameOverModal />
      {/* FR-299: after the Battle screens of an End Turn, before the game-over screen (each waits for the one before) */}
      <CouncilModal />
      {/* After the game-over screen: a conquest's last battle is seen first (FR-232) */}
      <BattleModal />
      <AcceptOfferModal />
      {/* FR-707: after the offers, the start of a turn names a threatened garrison */}
      <DefenderPrompt />
      {isTransportAllocationOpen && (
        <TransportAllocationModal
          capacity={capacity}
          onClose={closeTransportAllocation}
        />
      )}
      {/* FR-430: closing it, by Close or Escape, records that this browser has seen it */}
      {isHowToPlayOpen && (
        <HowToPlay
          onClose={() => {
            closeHowToPlay();
            writeFlag(HOW_TO_PLAY_SEEN_KEY);
          }}
        />
      )}
      {/* FR-1576: the Interior Minister's request, then the question on each site */}
      <CapitalSiteCards />
      {/* FR-791: over every dialog, outside the part the City makes inert */}
      <Tutorial />
      {/* FR-359: last, above every dialog the saved game may open (its game-over screen) */}
      {offered && <SavedGameDialog save={offered.kind === 'usable' ? offered.save : undefined} onContinue={onContinue} onNewGame={onNewGame} />}
      {firstVisit && <StartMenu onStarted={onStarted} onTutorial={onTutorial} />}
    </div>
  );
}
