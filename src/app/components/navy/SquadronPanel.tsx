"use client";
// FR-706, FR-785, FR-829, FR-1062: a squadron's orders. Moved from the Shipyard's Fleet panel to the map (roadmap G3):
// the Task Force Report and the Fleet operations of the squadron selected on the map.
import { useId, useState, type KeyboardEvent } from "react";
import { capitalProvinceOf, provinceById, validateOrder, type Order } from "@/engine";
import { sortieTargets } from "@/engine/navy/ports";
import { approachesOf, deployedFleet, firstLandingTurn, fleetApproach, fleetArms, fleetFirepower, fleetUnderway, homeApproach, homeFleet, isPortClosed, pendingFleetMission, standingMission, threatenedPorts } from "@/engine/navy/fleets";
import { squadronSpeed, turnsToArrival, voyageRoute, voyageTurns } from "@/engine/navy/voyages";
import { WARSHIPS, WARSHIP_TYPES } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { FLEET_AGGRESSIONS, type Fleet, type FleetAggression, type FleetMissionIntent } from "@/types/Navy";
import { InkPicture } from "../art/ArtPicture";
import { NAVAL_MARK_ART } from "../art/inkArt";
import { REFUSAL_TEXT } from "../gameText";

const sentence = (words: string): string => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
import { squadronSea, turnsText } from "./squadronView";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { fleetName, landingNextTurnText, missionName } from "./fleetOnMap";
import styles from "./Squadron.module.css";

interface Props {
  game: GameState;
  nation: Nation;
  submitOrder: (order: Order) => void;
}

function composition(fleet: Fleet) {
  return WARSHIP_TYPES.flatMap(type => {
    const count = fleet.ships.filter(ship => ship.type === type).length;
    return count > 0 ? [`${count} ${count === 1 ? WARSHIPS[type].name : WARSHIPS[type].plural}`] : [];
  }).join(", ");
}

type FleetOrder = Extract<Order, { kind: "setFleetMission" }>;

/**
 * Why the engine would refuse a squadron's order, in words; undefined when it would take it. FR-1062 (review fix):
 * `oneAtSea` is the refusal when another squadron of ours is the one at sea (the engine's "invalid-target").
 * FR-1306: every reason is a sentence of ours, never the engine's raw "not possible on that tile".
 */
export function fleetOrderRefusal(game: GameState, order: FleetOrder, oneAtSea?: string): string | undefined {
  const result = validateOrder(game, order);
  if (result.ok) return undefined;
  if (oneAtSea && result.reason === "invalid-target") return oneAtSea;
  if (order.mission === "sail" && result.reason === "invalid-target") return "Choose a different coast.";
  if (order.mission === "sail" && result.reason === "invalid-site") return "This coast is on disconnected waters.";
  if (order.mission === "station" && result.reason === "already-in-place") return "The squadron already has a landing site here.";
  if (order.mission === "sail" && result.reason === "already-in-place") return "The squadron is already bound for this coast.";
  if (result.reason === "already-in-place") return "The squadron already has these orders here.";
  if ((order.mission === "blockade" || order.mission === "station") && result.reason === "not-at-war") return "Only off a coast of a country we are at war with.";
  if (result.reason === "invalid-target" && order.mission !== "cancel" && order.mission !== "return") return "Only one squadron can be at sea. Choose its own coast or recall it first.";
  if (result.reason === "invalid-target") return order.mission === "return" ? "The squadron is already at its home berth." : "The squadron has no order to cancel.";
  return sentence(REFUSAL_TEXT[result.reason]);
}

/**
 * One squadron order's button. FR-1306 (owner 2026-12-11: errors beside the fleet's actions; K1's rule FR-1140): a refused
 * order is never offered as an error line: the button is disabled with the "not allowed" cursor and says why on hover
 * (its tooltip and accessible description).
 */
export function FleetButton({ game, order, submitOrder, label, oneAtSea }: {
  game: GameState; order: FleetOrder; submitOrder: Props["submitOrder"]; label: string;
  /** FR-1062 (review fix): the refusal when another squadron of ours is the one at sea (the engine's "invalid-target"). */
  oneAtSea?: string;
}) {
  const reasonId = useId();
  const refusal = fleetOrderRefusal(game, order, oneAtSea);
  return (
    <div className={styles.fleetAction}>
      <button type="button" className={styles.secondaryButton} disabled={!!refusal} title={refusal} data-blocked={refusal ? "true" : undefined}
        aria-describedby={refusal ? reasonId : undefined} onClick={() => submitOrder(order)}>{label}</button>
      {refusal && <span className={styles.hiddenReason} id={reasonId}>{refusal}</span>}
    </div>
  );
}

/** FR-706: a move's pending line (FR-1211: the missions are named by `missionName`). */
const MISSION_TEXT = {
  move: { pending: "Move to" },
} as const;

/** FR-785: the coast a squadron under way is bound for, in words ("Arvelia North" or "the home berth"). */
const boundFor = (game: GameState, fleet: Fleet) =>
  fleet.voyage?.to ? provinceById(game, fleet.voyage.to.provinceId)?.name ?? fleet.voyage.to.provinceId : "the home berth";

/**
 * FR-785: how many turns a voyage to `provinceId` would take from where the squadron is, counting the coming End Turn;
 * undefined when it is already there or no water of its sea joins them.
 */
export function voyageEstimate(game: GameState, fleet: Fleet, provinceId: string | undefined): number | undefined {
  if (!provinceId || fleet.approach?.provinceId === provinceId) return undefined;
  const sea = (fleet.voyage ? fleet.voyage.to ?? homeApproach(game, fleet.ownerNationId) : fleetApproach(game, fleet))?.seaId;
  const to = approachesOf(game, provinceId).find(a => a.seaId === sea);
  const route = to && voyageRoute(game, fleet, to);
  return route ? voyageTurns(route, squadronSpeed(fleet)) : undefined;
}

/** FR-785: the turns the voyage home takes from where the squadron is. */
function returnEstimate(game: GameState, fleet: Fleet): number | undefined {
  const route = fleet.approach || fleet.voyage?.to ? voyageRoute(game, fleet, undefined) : undefined;
  return route ? voyageTurns(route, squadronSpeed(fleet)) : undefined;
}

/** FR-706: the squadron's standing orders, in words. */
function ordersText(fleet: Fleet, coastName: string | undefined, game?: GameState): string {
  if (fleet.voyage && game) {
    // FR-785: under way, the mission it takes up on arrival
    if (!fleet.voyage.to) return "Returning to the home berth.";
    const on = fleet.voyage.mission === "patrol" ? "Patrol" : fleet.voyage.mission === "move" ? "Hold" : "Blockade";
    return `Sailing to ${boundFor(game, fleet)}; ${on} on arrival.`;
  }
  switch (standingMission(fleet)) {
    case "patrol": return `Patrol off ${coastName}.`;
    case "blockade": return `Blockade of ${coastName}.`;
    case "landing": return `Landing site off ${coastName}.`;
    case "move": return `Holding off ${coastName}; ports stay open.`;
    default: return "In port.";
  }
}

/** FR-1116, FR-1197: each aggression setting in one line (FR-1196's rule). */
export const AGGRESSION_TEXT: Record<FleetAggression, { label: string; line: string }> = {
  low: { label: "Low", line: "Avoids battle and slips away from slower enemies; fights only when cornered." },
  normal: { label: "Normal", line: "Seeks battle with an enemy squadron no stronger than itself; fights back when attacked." },
  high: { label: "High", line: "Always fights an enemy squadron it meets." },
};

/**
 * FR-1197: the squadron's aggression as three radio buttons, each with its line; a choice sends `setFleetAggression`
 * at once (the engine judges it; refused, e.g. after the last turn, the buttons are disabled).
 */
export function AggressionChoice({ game, fleet, submitOrder }: { game: GameState; fleet: Fleet; submitOrder: Props["submitOrder"] }) {
  const name = useId();
  const other = FLEET_AGGRESSIONS.find(a => a !== fleet.aggression)!;
  const disabled = !validateOrder(game, { kind: "setFleetAggression", nationId: fleet.ownerNationId, fleetId: fleet.id, aggression: other }).ok;
  return (
    <fieldset className={styles.aggression} disabled={disabled}>
      <legend>Aggression</legend>
      {FLEET_AGGRESSIONS.map(aggression => (
        <label key={aggression} className={styles.aggressionOption}>
          <input type="radio" name={name} value={aggression} checked={fleet.aggression === aggression}
            onChange={() => submitOrder({ kind: "setFleetAggression", nationId: fleet.ownerNationId, fleetId: fleet.id, aggression })} />
          <span><strong>{AGGRESSION_TEXT[aggression].label}</strong> <span className={styles.note}>{AGGRESSION_TEXT[aggression].line}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

interface ReportProps {
  game: GameState;
  squadron: Fleet;
  coastName?: string;
}

/**
 * Task Force Report (FR-706; Imp1, rules 11 section 5.3): where the force is, its composition and admiral, and its orders.
 * FR-1097 (owner 2026-12-10 "we don't need the type of travel type for ships"; replaces FR-706's mission radios and OK):
 * no mission to choose here. A coast click on the map sends the squadron, and once it is there a click on the province or
 * its dock lands, blockades or patrols (FR-1093); the report says so.
 */
export function TaskForceReport({ game, squadron, coastName }: ReportProps) {
  const sea = squadronSea(game, squadron);
  return (
    <section className={styles.taskForce} aria-label="Task Force Report">
      <h5 className={styles.fleetHeading}>Task Force Report</h5>
      {/* FR-699: the original's "Force currently located in [sea zone]", with the coast it holds */}
      {squadron.voyage
        // FR-785: at sea between coasts
        ? <p>Force currently at sea{sea ? ` in the ${sea}` : ""}, bound for {boundFor(game, squadron)}; arrives in {turnsText(turnsToArrival(squadron))}.</p>
        : <p>Force currently located {coastName ? `off ${coastName}` : "at the home berth"}{sea ? `, in the ${sea}` : ""}.</p>}
      <dl className={styles.taskForceFacts}>
        <dt>Composition</dt>
        <dd>{composition(squadron)}</dd>
        <dt>Admiral</dt>
        <dd>{squadron.admiral ? squadron.admiral.name : "None"}</dd>
        <dt>Orders</dt>
        <dd>{ordersText(squadron, coastName, game)}</dd>
      </dl>
      <p className={styles.note} data-testid="task-force-how">
        {coastName
          ? "Click this coast's province to land troops (at war) or patrol (at peace), or its dock to blockade (at war); click another coast to sail there."
          : "Click a coast on the map to sail there; once there, click its province or dock for the orders."}
      </p>
    </section>
  );
}

export interface SeaWatchView {
  /** The names of the provinces whose ports a rival's squadron closes (FR-820). */
  closedPorts: string[];
  /** The rivals' squadrons sighted, in words: off a coast, or at sea (FR-785). */
  sightings: { id: string; text: string }[];
}

/**
 * FR-1062, FR-1063 (review fix): our ports closed by a blockade and the rivals' squadrons sighted. They do not depend on
 * a squadron of ours, so the Shipyard shows them too, for a nation with no warships.
 */
export function seaWatch(game: GameState, nationId: string): SeaWatchView {
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const closedPorts = threatenedPorts(game, nationId).filter(port => isPortClosed(game, nationId, port.provinceId, port.seaId)).map(port => nameOf(port.provinceId));
  const sightings = game.nations.flatMap(rival => {
    if (rival.id === nationId) return [];
    const atSea = fleetUnderway(game, rival.id);
    if (atSea) {
      // FR-785: a rival squadron between coasts: where it is, not where it is going
      const sea = squadronSea(game, atSea);
      return [{ id: atSea.id, text: `${rival.name} at sea${sea ? ` in the ${sea}` : ""} · ${fleetFirepower(atSea)} firepower` }];
    }
    const fleet = deployedFleet(game, rival.id);
    const approach = fleet?.approach;
    if (!fleet || !approach) return [];
    return [{ id: fleet.id, text: `${rival.name} off ${nameOf(approach.provinceId)} · ${fleetFirepower(fleet)} firepower${fleet.siteSinceTurn !== undefined ? " · Landing site" : ""}${fleet.contested ? " · Contested" : ""}` }];
  });
  return { closedPorts, sightings };
}

/** FR-1062, FR-1063: the read-only closed-ports notice and Sighted squadrons list; nothing when there is neither. */
export function SeaWatch({ game, nationId, className }: { game: GameState; nationId: string; className?: string }) {
  const { closedPorts, sightings } = seaWatch(game, nationId);
  if (closedPorts.length === 0 && sightings.length === 0) return null;
  return (
    <div className={className} data-testid="sea-watch">
      {closedPorts.length > 0 && <p role="status" className={styles.note} data-testid="closed-ports">
        <InkPicture src={NAVAL_MARK_ART.blockade} alt="" inline />
        {closedPorts.join(", ")} · Ports closed to embarkation and sea freight.
      </p>}
      {sightings.length > 0 && <ul className={styles.fleetSightings} aria-label="Sighted squadrons">
        {sightings.map(s => <li key={s.id}><InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />{s.text}</li>)}
      </ul>}
    </div>
  );
}

/** FR-785: " It arrives in 2 turns." for a voyage longer than one turn; nothing otherwise. */
const arrivalNote = (turns: number | undefined) => (turns && turns > 1 ? ` It arrives in ${turnsText(turns)}.` : "");

interface PanelProps extends Props {
  /** The squadron selected on the map (FR-890): the orders are its own. */
  fleet: Fleet;
  /** Its Close: drops the selection. */
  onClose?: () => void;
  /** FR-1307: inside the Details card, whose banner names the squadron: no header of its own. */
  bare?: boolean;
}

/** FR-1120, FR-1211, FR-1307: the pending order of a squadron of ours in words; `mission` when it is a named mission. */
export function pendingOrderLine(game: GameState, squadron: Fleet, ownPending: FleetMissionIntent | undefined, coast: string | undefined): { text: string; mission: boolean } | undefined {
  if (!ownPending) return undefined;
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const pendingMission = missionName(ownPending.mission, nameOf(ownPending.provinceId ?? coast ?? ""));
  if (pendingMission) {
    return { mission: true, text: `Mission: ${pendingMission}.${ownPending.mission === "station" ? ` ${landingNextTurnText(nameOf(ownPending.provinceId ?? coast ?? ""), squadron)}` : ""}` };
  }
  return {
    mission: false,
    text: ownPending.mission === "return" ? `Return to berth at End Turn.${arrivalNote(returnEstimate(game, squadron))}` : ownPending.mission === "sail"
      ? `Sail to ${nameOf(ownPending.provinceId ?? "")} at End Turn.${arrivalNote(voyageEstimate(game, squadron, ownPending.provinceId))}`
      : ownPending.mission === "sortie"
        ? `Relief sortie against the blockade off ${nameOf(ownPending.provinceId ?? "")} at End Turn.`
        : `${MISSION_TEXT.move.pending} ${nameOf(ownPending.provinceId ?? "")} at End Turn.${arrivalNote(voyageEstimate(game, squadron, ownPending.provinceId))}`,
  };
}

/** FR-1062, FR-1307: where a squadron of ours stands and what it may be ordered, for Fleet operations and the HUD. */
export function squadronSituation(game: GameState, nationId: string, squadron: Fleet) {
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const home = homeFleet(game, nationId);
  const deployed = deployedFleet(game, nationId);
  const underway = fleetUnderway(game, nationId);
  const isDeployed = deployed?.id === squadron.id;
  const isUnderway = underway?.id === squadron.id;
  const isHome = home?.id === squadron.id;
  const pending = pendingFleetMission(game, nationId);
  const ownPending = pending && pending.fleetId === squadron.id ? pending : undefined;
  const coast = isDeployed ? squadron.approach?.provinceId : undefined;
  const homeProvince = capitalProvinceOf(game, nationId);
  // FR-1062 (review fix): a pending order of another squadron of ours (one per nation), and the one at sea if not this one
  const otherPending = pending && pending.fleetId !== squadron.id ? game.fleets.find(f => f.id === pending.fleetId) : undefined;
  const otherAtSea = [deployed, underway].find(f => f && f.id !== squadron.id);
  const oneAtSea = otherAtSea && !isDeployed && !isUnderway
    ? `Only one squadron can be at sea: ${fleetName(game, otherAtSea)} is ${otherAtSea.voyage ? `at sea, bound for ${boundFor(game, otherAtSea)}` : `off ${nameOf(otherAtSea.approach?.provinceId ?? "")}`}. Return it to berth first.`
    : undefined;
  // FR-829 (review fix): only coasts of our blockaded ports (FR-820) on the home berth's sea
  const sortieCoasts = isHome && !deployed && !underway ? sortieTargets(game, nationId).map(target => target.provinceId) : [];
  const where = isUnderway
    ? `At sea, bound for ${boundFor(game, squadron)}, arrives in ${turnsText(turnsToArrival(squadron))}`
    : coast ? `Off ${nameOf(coast)}` : `Home berth${homeProvince ? ` in ${homeProvince.name}` : ""}`;
  const status = `${where} · ${composition(squadron)} · ${fleetArms(squadron)} ARMS · ${fleetFirepower(squadron)} firepower`;
  const order = (mission: FleetOrder["mission"], provinceId?: string): FleetOrder => ({ kind: "setFleetMission", nationId, fleetId: squadron.id, mission, provinceId });
  return { nameOf, home, deployed, underway, isDeployed, isUnderway, isHome, ownPending, coast, homeProvince, otherPending, oneAtSea, sortieCoasts, status, order };
}

/**
 * FR-1062 (roadmap G3, replaces the Shipyard's Fleet panel and FR-698's Capital): the Fleet operations of the squadron
 * selected on the map, beside the map: where it is (FR-785 at sea), its ships, ARMS and firepower, the ships waiting at the
 * home berth, its landing site, the pending order, the destination coast with the voyage's length, the Task Force Report
 * (FR-706), Sail, Set landing site, Return to berth, Cancel fleet order, the relief sortie (FR-829), our closed ports and
 * the rivals' squadrons sighted, and (FR-1197) its aggression. Every button sends the `setFleetMission` Order the Fleet
 * panel sent, the aggression `setFleetAggression`; the engine judges them.
 */
export function SquadronPanel({ game, nation, fleet: squadron, submitOrder, onClose, bare = false }: PanelProps) {
  const coastId = useId();
  const titleId = useId();
  const [chosenCoast, chooseCoast] = useState("");
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const home = homeFleet(game, nation.id);
  const deployed = deployedFleet(game, nation.id);
  const underway = fleetUnderway(game, nation.id);
  const isDeployed = deployed?.id === squadron.id;
  const isUnderway = underway?.id === squadron.id;
  const isHome = home?.id === squadron.id;
  const pending = pendingFleetMission(game, nation.id);
  const ownPending = pending && pending.fleetId === squadron.id ? pending : undefined;
  const coast = isDeployed ? squadron.approach?.provinceId : undefined;
  const homeProvince = capitalProvinceOf(game, nation.id);
  const coasts = game.provinces.filter(province => approachesOf(game, province.id).length > 0);
  const target = coasts.find(province => province.id === chosenCoast) ?? coasts.find(province => province.id === (coast ?? (isUnderway ? squadron.voyage?.to?.provinceId : undefined))) ?? coasts[0];
  // FR-1062 (review fix): a pending order of another squadron of ours (one per nation), and the one at sea if not this one
  const otherPending = pending && pending.fleetId !== squadron.id ? game.fleets.find(f => f.id === pending.fleetId) : undefined;
  const otherAtSea = [deployed, underway].find(f => f && f.id !== squadron.id);
  const oneAtSea = otherAtSea && !isDeployed && !isUnderway
    ? `Only one squadron can be at sea: ${fleetName(game, otherAtSea)} is ${otherAtSea.voyage ? `at sea, bound for ${boundFor(game, otherAtSea)}` : `off ${nameOf(otherAtSea.approach?.provinceId ?? "")}`}. Return it to berth first.`
    : undefined;
  // FR-829 (review fix): only coasts of our blockaded ports (FR-820) on the home berth's sea
  const sortieCoasts = sortieTargets(game, nation.id).map(target => target.provinceId);
  const estimate = voyageEstimate(game, squadron, target?.id);
  // FR-1211: the pending mission's name, "Landing site X" (a move, a sail, a return or a sortie has none)
  const pendingLine = pendingOrderLine(game, squadron, ownPending, coast);
  const order = (mission: FleetOrder["mission"], provinceId?: string): FleetOrder => ({ kind: "setFleetMission", nationId: nation.id, fleetId: squadron.id, mission, provinceId });

  // FR-1062 (review fix): Escape closes the panel from any of its parts, its fields too (the map's keys skip fields)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || !onClose) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  return (
    <section className={bare ? styles.barePanel : styles.panel} aria-label="Fleet operations" data-testid="squadron-panel" onKeyDown={onKeyDown}>
      {!bare && <header className={styles.header}>
        <h2 id={titleId} className={styles.title}><InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />{fleetName(game, squadron)}</h2>
        {onClose && (
          <button type="button" className={styles.close} aria-label="Close Fleet operations" title="Close (Escape)" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        )}
      </header>}
      <div className={styles.body}>
        <p role="status">
          {isUnderway
            ? `At sea, bound for ${boundFor(game, squadron)}, arrives in ${turnsText(turnsToArrival(squadron))}`
            : coast ? `Off ${nameOf(coast)}` : `Home berth${homeProvince ? ` in ${homeProvince.name}` : ""}`} · {composition(squadron)} · {fleetArms(squadron)} ARMS · {fleetFirepower(squadron)} firepower
        </p>
        {(isDeployed || isUnderway) && home && <p className={styles.note}>At home berth: {composition(home)}. These ships join the squadron when it returns.</p>}
        {/* FR-1211: a landing site set: when the troops can attack from it, and how many (the squadron's ARMS) */}
        {isDeployed && coast && squadron.siteSinceTurn !== undefined && <p className={styles.note} data-testid="landing-site"><InkPicture src={NAVAL_MARK_ART.landing} alt="" inline />
          {squadron.contested
            ? `Landing site ${nameOf(coast)} contested.`
            : `Landing site ${nameOf(coast)}: troops can attack ${nameOf(coast)} ${game.turn >= firstLandingTurn(squadron.siteSinceTurn) ? "now" : `from turn ${firstLandingTurn(squadron.siteSinceTurn)}`}; force size up to ${fleetArms(squadron)}.`}
        </p>}
        {/* FR-1120, FR-1211: the mission picked, by its name, and for a landing site when the troops can attack */}
        {pendingLine && <p role="status" className={styles.note} data-testid={pendingLine.mission ? "fleet-mission" : undefined}>{pendingLine.text}</p>}
        {otherPending && <p className={styles.note} data-testid="other-pending">
          Orders pending for {fleetName(game, otherPending)}: select it to change them.
        </p>}
        <div className={styles.fleetField}>
          <label htmlFor={coastId}>Destination coast</label>
          <select className={styles.fleetSelect} id={coastId} value={target?.id ?? ""} onChange={event => chooseCoast(event.target.value)}>
            {coasts.map(province => <option key={province.id} value={province.id}>{province.name}</option>)}
          </select>
        </div>
        {estimate !== undefined && <p className={styles.note} data-testid="voyage-estimate">
          The voyage to {target?.name} takes {turnsText(estimate)} at {squadronSpeed(squadron)} sea zones a turn.
        </p>}
        <TaskForceReport game={game} squadron={squadron} coastName={coast ? nameOf(coast) : undefined} />
        <AggressionChoice game={game} fleet={squadron} submitOrder={submitOrder} />
        <div className={styles.fleetActions}>
          <FleetButton game={game} order={order("sail", target?.id)} submitOrder={submitOrder} label="Sail" oneAtSea={oneAtSea} />
          {coast && <FleetButton game={game} order={order("station", coast)} submitOrder={submitOrder} label="Set landing site" />}
          {(isDeployed || (isUnderway && squadron.voyage?.to)) && <FleetButton game={game} order={order("return")} submitOrder={submitOrder} label="Return to berth" />}
          {ownPending && <FleetButton game={game} order={order("cancel")} submitOrder={submitOrder} label="Cancel fleet order" />}
          {/* FR-829: from the home berth, a relief sortie against each blockade of our ports; it sails out the same turn */}
          {isHome && !deployed && !underway && sortieCoasts.map(provinceId => (
            <FleetButton key={provinceId} game={game} order={order("sortie", provinceId)} submitOrder={submitOrder} label={`Relief sortie to ${nameOf(provinceId)}`} />
          ))}
        </div>
        <SeaWatch game={game} nationId={nation.id} />
      </div>
    </section>
  );
}

/**
 * FR-1062: the Fleet operations of the squadron of ours selected on the map (FR-890), at the map area's top right, while
 * it stays selected; its Close drops the selection (as Escape and a second click on the squadron do).
 */
export function MapSquadronPanel() {
  const fleetSelection = useGameStore((s) => s.fleetSelection);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const fleet = fleetSelection ? game.fleets.find((f) => f.id === fleetSelection) : undefined;
  if (!fleet || !nation || fleet.ownerNationId !== nation.id || fleet.ships.length === 0) return null;
  const close = () => {
    const { selectFleet, clearMapStatus } = useGameStore.getState();
    selectFleet(null);
    clearMapStatus();
    // FR-1062 (review fix): focus goes back to the squadron's map mark, where the selection started
    const mark = [...document.querySelectorAll<HTMLElement>('[data-testid="squadrons"] button[data-fleet-id]')].find(el => el.getAttribute("data-fleet-id") === fleet.id);
    mark?.focus();
  };
  return <SquadronPanel key={fleet.id} game={game} nation={nation} fleet={fleet} submitOrder={submitOrder} onClose={close} />;
}
