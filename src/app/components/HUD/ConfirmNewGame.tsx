import React, { useId, useState } from "react";
import { parseMapSeed } from "@/engine";
import { powerFoundings, START_NATION_ID } from "@/engine/world/startWorld";
import { startGameOnCapital } from "@/hooks/mapActions";
import { NEW_GAME_WORLD } from "@/store/gameSlice";
import { GREAT_POWER_COUNTS_BY_SIZE, MINOR_NATION_COUNTS, type GreatPowerCount, type MinorNationCount, type RandomMapSize } from "@/types/World";
import type { Difficulty } from "@/types/GameState";
import { UI_ART } from "../art/inkArt";
import { Card } from "../card/Card";
import { DIFFICULTY_LABEL, GREAT_POWERS_LABEL, NEW_GAME_DIFFICULTIES, NEW_GAME_MAP_LABEL, NEW_GAME_MAPS, SIZE_LABEL, type NewGameMap } from "./hudView";

export const CONFIRM_NEW_GAME_ID = "confirm-new-game";

/**
 * The choices of a new game and its start: the New game card and the start menu (FR-1456) show the same ones. `onDone`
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
        <button type="submit" className="btn btn-primary" disabled={invalid}>Start new game</button>
        <button type="button" className="btn btn-plain" onClick={onCancel}>{cancelLabel}</button>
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
 * New game throws the running game away, so it asks first (FR-109). FR-1409: the question is a Card like every other popup
 * (FR-1300), opened from the Game menu; it was a narrow panel hung under the button (FR-480). The dialog itself takes the
 * focus, not Start new game, so a stray Enter does not throw the game away (FR-111); Escape, × and Keep playing close it.
 */
export const ConfirmNewGame: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const id = useId();
  return (
    <Card portal title="New game" icon={UI_ART.newGame} onClose={onDone} closeLabel="Close new game" initialFocus="dialog"
      describedBy={`${id}-warning`} className="confirm-card">
      <div id={CONFIRM_NEW_GAME_ID} className="confirm-panel" role="group" aria-label="Confirm new game">
        <p id={`${id}-warning`} className="confirm-warning">Start a new game? This game will be lost.</p>
        <NewGameForm onDone={onDone} cancelLabel="Keep playing" />
      </div>
    </Card>
  );
};
