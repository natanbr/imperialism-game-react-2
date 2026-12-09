// D4 (FR-1014 to FR-1016; BACKLOG T-004): the warships the scripted Great Power wants beyond coastal defence (FR-557):
// a war fleet while it is at war with a Great Power it can blockade (FR-672), and enough Frigates to outgun a hostile
// squadron off a coast of its own sea. Pure reads of public positions (FR-497); the economy makes the next Frigate's
// materials and orders it (economy.ts `planRun`, `planWarships`), the squadron sails by FR-672.
import { isWarship, WARSHIPS, WARSHIP_TYPES } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import type { NationId } from "@/types/Common";
import { warActive } from "../diplomacy/queries";
import { warAimHeld } from "../diplomacy/scriptedAnswers";
import { upkeepOf } from "../army/armies";
import { fleetFirepower, homeApproach } from "../navy/fleets";
import { nationById } from "../orders/queries";
import { turnLimitOf } from "../turn/gameOver";
import { computerSettings, type ComputerSettings } from "./computerSettings";
import { armsWanted } from "./scriptedArmy";

/** The ship the war fleet is built of: the start's fast ship, which escorts, intercepts and blockades (rules 08 section 6). */
export const WAR_FLEET_SHIP = "frigate" as const;

/**
 * A Frigate ordered now is commissioned at this turn's end, sails the next and blockades from the one after (FR-672,
 * FR-781): none is wanted with fewer turns than this left, when it would cost its materials and close no port.
 */
export const WAR_FLEET_MIN_TURNS = 4;

/** The nation's warships afloat (every squadron, at sea or at its berth) and on its slips. */
export function warshipsHeld(state: GameState, nationId: NationId): number {
  const afloat = state.fleets.filter((f) => f.ownerNationId === nationId)
    .reduce((n, f) => n + f.ships.filter((ship) => isWarship(ship.type)).length, 0);
  const pending = nationById(state, nationId)?.pendingWarships ?? {};
  return afloat + WARSHIP_TYPES.reduce((n, type) => n + (pending[type] ?? 0), 0);
}

/**
 * `warshipsWanted` by state, then by the level's row (a test or harness may swap a row in place, FR-996: the same state
 * read under another row is measured again), then by nation.
 */
const wantedCache = new WeakMap<GameState, WeakMap<ComputerSettings, Map<NationId, number>>>();

/**
 * FR-1014, FR-1015: the warships the nation wants afloat or on the slips now, on a level whose `navy` row builds a war
 * fleet; 0 otherwise, on a world without provinces, with no home approach (an inland capital: no shipyard) and in its
 * last `WAR_FLEET_MIN_TURNS` turns. FR-1014: `navy.warFrigates` while at active war with a Great Power whose home
 * approach lies on its own sea (one its squadron can blockade, FR-672), unless it holds that war's aim (FR-489), its
 * army wants arms (`armsWanted`: FR-213's threat, FR-274's campaign recruit) or its treasury is below the level's
 * recruit floor or its army's pay for the turns left (FR-1023, `fundsAFleet`). FR-1015: up to `navy.contestFrigates`, one
 * Frigate more than the firepower of the strongest squadron of a country at active war with it standing off a coast of
 * its sea (Frigate firepower 3: a squadron of 3 asks for 2). The larger of the two.
 */
export function warshipsWanted(state: GameState, nationId: NationId): number {
  let byRow = wantedCache.get(state);
  if (!byRow) wantedCache.set(state, (byRow = new WeakMap()));
  const row = computerSettings(state, nationId);
  let byNation = byRow.get(row);
  if (!byNation) byRow.set(row, (byNation = new Map()));
  const cached = byNation.get(nationId);
  if (cached !== undefined) return cached;
  const wanted = measureWanted(state, nationId);
  byNation.set(nationId, wanted);
  return wanted;
}

/**
 * FR-1014: the treasury is at the level's recruit floor (`garrison.treasuryFloor`, Normal $2,000) or above: below it the
 * Frigate's run (its armaments, lumber and fabric) would cost the goods whose sales pay the army (see `measureWanted`).
 * FR-1023: and it pays the army's upkeep for every turn left, this one included (`upkeepOf` x (turns left + 1), as D5's
 * invention purchase checks, FR-497). With the floor alone aggressor seed 11 on Normal wanted its Frigate on turns 6 and
 * 7 ($2,835 against $3,500 of pay), its run made steel and an armament instead of a clothing sale, its campaign
 * recruited a turn earlier with them, and two turns of reserve did not carry 10 regiments through turns 16 and 17
 * (5 lost for want of pay; docs/journal/task-D4.md, BACKLOG T-036).
 */
const fundsAFleet = (state: GameState, nationId: NationId): boolean =>
  (nationById(state, nationId)?.treasury ?? 0) >= Math.max(computerSettings(state, nationId).garrison.treasuryFloor,
    upkeepOf(state, nationId) * (Math.max(0, turnLimitOf(state) - state.turn) + 1));

function measureWanted(state: GameState, nationId: NationId): number {
  const { warFrigates, contestFrigates } = computerSettings(state, nationId).navy;
  if ((warFrigates <= 0 && contestFrigates <= 0) || state.provinces.length === 0) return 0;
  if (turnLimitOf(state) - state.turn < WAR_FLEET_MIN_TURNS) return 0;
  const enemies = state.nations.map((n) => n.id).filter((id) => id !== nationId && warActive(state, nationId, id));
  if (enemies.length === 0) return 0;
  const home = homeApproach(state, nationId);
  if (!home) return 0;
  let wanted = 0;
  // Not for a war whose aim it holds (FR-489): it offers peace and its blockade would end before it began. Not while its
  // army wants arms (FR-213's threat, FR-274's campaign recruit, `armsWanted`): its land war comes first, and the
  // Frigate's armaments would go to recruits while its kept lumber and fabric cost the goods that pay its army
  // (measured without this gate and the treasury's: aggressor seed 7 on Normal and seed 6 on Hard lost 4 and 5 regiments
  // for want of pay on turn 17; docs/journal/task-D4.md)
  const blockade = warFrigates > 0 && !armsWanted(state, nationId) && fundsAFleet(state, nationId)
    && enemies.some((id) => !warAimHeld(state, nationId, id) && homeApproach(state, id)?.seaId === home.seaId);
  if (blockade) wanted = warFrigates;
  if (contestFrigates > 0) {
    const hostile = Math.max(0, ...state.fleets
      .filter((f) => f.approach?.seaId === home.seaId && enemies.includes(f.ownerNationId))
      .map(fleetFirepower));
    if (hostile > 0) wanted = Math.max(wanted, Math.min(contestFrigates, Math.floor(hostile / WARSHIPS[WAR_FLEET_SHIP].firepower) + 1));
  }
  return wanted;
}

/** FR-1014, FR-1015: the Frigates still to order: those wanted (`warshipsWanted`) less the warships held. */
export const warshipShortfall = (state: GameState, nationId: NationId): number =>
  Math.max(0, warshipsWanted(state, nationId) - warshipsHeld(state, nationId));
