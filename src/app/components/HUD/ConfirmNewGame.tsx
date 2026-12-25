import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { parseMapSeed } from "@/engine";
import { powerFoundings, START_NATION_ID } from "@/engine/world/startWorld";
import { startGameOnCapital } from "@/hooks/mapActions";
import { NEW_GAME_WORLD } from "@/store/gameSlice";
import { GREAT_POWER_COUNTS_BY_SIZE, MINOR_NATION_COUNTS, type GreatPowerCount, type MinorNationCount, type RandomMapSize } from "@/types/World";
import type { Difficulty } from "@/types/GameState";
import { DIFFICULTY_LABEL, GREAT_POWERS_LABEL, leftInWindow, NEW_GAME_DIFFICULTIES, NEW_GAME_MAP_LABEL, NEW_GAME_MAPS, SIZE_LABEL, type NewGameMap } from "./hudView";

export const CONFIRM_NEW_GAME_ID = "confirm-new-game";

/**
 * The choices of a new game and its start: the top bar's panel and the start menu (FR-1456) show the same ones. `onDone`
 * runs once the game has started; `cancelLabel` names the button that leaves without starting (`onCancel`, `onDone` when
 * not given). FR-1149: the original's world is the first map and staged; it is a Random map of its own size and counts, so
 * it shows the seed and no size or count choice.
 */
export const NewGameForm: React.FC<{ onDone: () => void; cancelLabel: string; onCancel?: () => void }> = ({ onDone, cancelLabel, onCancel = onDone }) => {
  const id = useId();
  const [map, setMap] = useState<NewGameMap>("original");
  const [size, setSize] = useState<RandomMapSize>("standard");
  const [stagedPowers, setGreatPowers] = useState<GreatPowerCount>(2);
  const [stagedMinors, setMinorNations] = useState<MinorNationCount>(4);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [playAs, setPlayAs] = useState<string>(START_NATION_ID);
  const [fixedSeedOpen, setFixedSeedOpen] = useState(false);
  const [seedText, setSeedText] = useState("");
  const original = map === "original";
  const randomMap = map === "random";
  const showSeed = original || randomMap || fixedSeedOpen;
  const seed = parseMapSeed(showSeed ? seedText : "");
  const invalid = seed.kind === "invalid";
  // FR-846: the counts the staged size holds; a staged count it does not hold is 2 (or 4 minors) until Large comes back
  const powerCounts = GREAT_POWER_COUNTS_BY_SIZE[size];
  const greatPowers = powerCounts.includes(stagedPowers) ? stagedPowers : 2;
  const minorNations = size === "large" ? stagedMinors : 4;
  // FR-813: the Great Powers of the map as staged; a choice the map no longer has falls back to Testland
  const powers = powerFoundings(original ? NEW_GAME_WORLD.greatPowers : randomMap ? greatPowers : 2);
  const player = powers.some(p => p.id === playAs) ? playAs : START_NATION_ID;

  function start(level: Difficulty) {
    if (seed.kind === "invalid") return;
    startGameOnCapital({
      // FR-1149: the original's world sends its size and counts
      ...(original ? NEW_GAME_WORLD : { world: map }), difficulty: level,
      ...(randomMap && { randomMapSize: size }),
      // FR-806: only the Random map holds more than two (FR-801); the stock count is not passed, as before
      ...(randomMap && greatPowers !== 2 && { greatPowers }),
      // FR-846: more minors only on Large, and the stock 4 is not passed
      ...(randomMap && minorNations !== 4 && { minorNations }),
      ...(seed.kind === "seed" && { seed: seed.seed }),
      // FR-813: only another Great Power than Testland is passed, so the stock start is the call it was
      ...(player !== START_NATION_ID && { playAs: player }),
    });
    onDone();
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); start(difficulty); }}>
      <div className="confirm-field">
        <label htmlFor={`${id}-map`}>Map</label>
        <select id={`${id}-map`} name="world" value={map} onChange={e => setMap(e.target.value as NewGameMap)}>
          {NEW_GAME_MAPS.map(value => <option key={value} value={value}>{NEW_GAME_MAP_LABEL[value]}</option>)}
        </select>
      </div>
      {randomMap ? (
        <>
          <div className="confirm-field">
            <label htmlFor={`${id}-size`}>Random size</label>
            <select id={`${id}-size`} name="randomMapSize" value={size} onChange={e => setSize(e.target.value as RandomMapSize)}>
              {(["standard", "large"] as const).map(value => <option key={value} value={value}>{SIZE_LABEL[value]}</option>)}
            </select>
          </div>
          <div className="confirm-field">
            <label htmlFor={`${id}-powers`}>Great Powers</label>
            <select id={`${id}-powers`} name="greatPowers" value={greatPowers}
              onChange={e => setGreatPowers(Number(e.target.value) as GreatPowerCount)}>
              {powerCounts.map(value => <option key={value} value={value}>{GREAT_POWERS_LABEL[value]}</option>)}
            </select>
          </div>
          {size === "large" && (
            <div className="confirm-field">
              <label htmlFor={`${id}-minors`}>Minor nations</label>
              <select id={`${id}-minors`} name="minorNations" value={minorNations}
                onChange={e => setMinorNations(Number(e.target.value) as MinorNationCount)}>
                {MINOR_NATION_COUNTS.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>
          )}
        </>
      ) : !original && (
        <button type="button" className="btn btn-plain btn-sm confirm-disclosure" aria-expanded={fixedSeedOpen}
          aria-controls={`${id}-seed-field`} onClick={() => setFixedSeedOpen(!fixedSeedOpen)}>
          Set replay seed
        </button>
      )}
      <div id={`${id}-seed-field`} className="confirm-field" hidden={!showSeed}>
        <label htmlFor={`${id}-seed`}>Seed</label>
        <input id={`${id}-seed`} name="seed" type="text" value={seedText} onChange={e => setSeedText(e.target.value)}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off"
          aria-invalid={invalid} aria-describedby={invalid ? `${id}-seed-hint ${id}-seed-error` : `${id}-seed-hint`} />
        <span className="confirm-hint" id={`${id}-seed-hint`}>Enter a number or key word, or leave blank for a new seed.</span>
        <span className="confirm-error" id={`${id}-seed-error`} aria-live="polite">{invalid &&
          "Use a whole number from 0 to 4294967295, or 1–64 letters (A–Z), digits, spaces or hyphens with at least one letter."}</span>
      </div>
      <div className="confirm-field">
        <label htmlFor={`${id}-play-as`}>You play</label>
        <select id={`${id}-play-as`} name="playAs" value={player} onChange={e => setPlayAs(e.target.value)}>
          {powers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div className="confirm-field">
        <label htmlFor={`${id}-difficulty`}>Difficulty</label>
        <select id={`${id}-difficulty`} name="difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value as Difficulty)}>
          {NEW_GAME_DIFFICULTIES.map(value => <option key={value} value={value}>{DIFFICULTY_LABEL[value]}</option>)}
        </select>
      </div>
      <div className="confirm-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={invalid}>Start new game</button>
        <button type="button" className="btn btn-plain btn-sm" onClick={onCancel}>{cancelLabel}</button>
      </div>
      <div className="confirm-demo">
        <button type="button" className="btn btn-plain btn-sm" aria-describedby={`${id}-demo`}
          disabled={invalid} onClick={() => start("demo")}>Start Demo game</button>
        <p id={`${id}-demo`} className="confirm-note">
          Demo: more cash and troops, and a dashboard of every nation&apos;s numbers.
        </p>
      </div>
    </form>
  );
};

/**
 * New game throws the running game away, so the top bar asks first (FR-109), in a panel under New game (FR-480). The panel
 * takes the focus when it opens (FR-111), so a keyboard or screen reader user lands on the question; it is the panel and
 * not Start new game, so a stray Enter does not throw the game away. Escape closes it like Keep playing, and is taken, so
 * the map's own Escape does not also drop the selection (hooks/useMapKeyboard.ts skips a key whose default is prevented).
 * It stands in the page right after New game, so the Tab order runs New game, the question, About (M12b review A11Y-1: in
 * the body, Shift+Tab left it for the pane and Tab from Keep playing left the page). Fixed under the bar, so the strip's
 * sideways scroll (below 1024 px) does not clip it; its left edge follows the button on a resize or a scroll.
 * Trap: it lies over the pane only because the bar does (TopBar.module.css, z-index). `data-edge-scroll` keeps the map
 * still under the pointer, as over the bar (FR-366).
 */
export const ConfirmNewGame: React.FC<{ anchor: React.RefObject<HTMLElement | null>; onDone: () => void }> = ({ anchor, onDone }) => {
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const place = () => {
      const button = anchor.current;
      const el = panel.current;
      if (!button || !el) return;
      // FR-480: under New game, kept 8 px inside the window
      el.style.left = `${leftInWindow(button.getBoundingClientRect().left, el.getBoundingClientRect().width, window.innerWidth)}px`;
    };
    place();
    window.addEventListener("resize", place);
    // Scroll events do not bubble: caught on the way down, the strip's among them
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);
  useEffect(() => {
    // Without scrolling: the panel is fixed, so the strip it sits in must not move to show it
    panel.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={panel}
      tabIndex={-1}
      id={CONFIRM_NEW_GAME_ID}
      className="confirm-panel"
      role="group"
      aria-label="Confirm new game"
      aria-describedby={`${id}-warning`}
      data-edge-scroll=""
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onDone();
      }}
    >
      <p id={`${id}-warning`} className="confirm-warning">Start a new game? This game will be lost.</p>
      <NewGameForm onDone={onDone} cancelLabel="Keep playing" />
    </div>
  );
};
