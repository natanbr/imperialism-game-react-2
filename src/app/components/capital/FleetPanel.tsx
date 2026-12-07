import { useId, useState } from "react";
import { capitalProvinceOf, provinceById, validateOrder, type Order } from "@/engine";
import { sortieTargets } from "@/engine/navy/ports";
import { approachesOf, deployedFleet, firstLandingTurn, fleetApproach, fleetArms, fleetFirepower, fleetUnderway, homeApproach, homeFleet, isPortClosed, pendingFleetMission, standingMission, threatenedPorts } from "@/engine/navy/fleets";
import { squadronSpeed, turnsToArrival, voyageRoute, voyageTurns } from "@/engine/navy/voyages";
import { WARSHIPS, WARSHIP_TYPES } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { Fleet } from "@/types/Navy";
import { InkPicture } from "../art/ArtPicture";
import { NAVAL_MARK_ART } from "../art/inkArt";
import { REFUSAL_TEXT } from "../gameText";
import { squadronSea, turnsText } from "../navy/squadronView";
import styles from "./Capital.module.css";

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

export function FleetButton({ game, order, submitOrder, label }: { game: GameState; order: FleetOrder; submitOrder: Props["submitOrder"]; label: string }) {
  const reasonId = useId();
  const result = validateOrder(game, order);
  let refusal: string | undefined;
  if (!result.ok) {
    if (order.mission === "sail" && result.reason === "invalid-target") refusal = "Choose a different coast.";
    else if (order.mission === "sail" && result.reason === "invalid-site") refusal = "This coast is on disconnected waters.";
    else if (order.mission === "station" && result.reason === "already-in-place") refusal = "The squadron already has a landing site here.";
    else if (order.mission === "sail" && result.reason === "already-in-place") refusal = "The squadron is already bound for this coast.";
    else if (result.reason === "already-in-place") refusal = "The squadron already has these orders here.";
    else if (order.mission === "blockade" && result.reason === "not-at-war") refusal = "Blockade only a coast of a country we are at war with.";
    else if (result.reason === "invalid-target" && order.mission !== "cancel" && order.mission !== "return") refusal = "Only one squadron can be at sea. Choose its own coast or recall it first.";
    else refusal = REFUSAL_TEXT[result.reason];
  }
  return (
    <div className={styles.fleetAction}>
      <button type="button" className={styles.secondaryButton} disabled={!!refusal} aria-describedby={refusal ? reasonId : undefined} onClick={() => submitOrder(order)}>{label}</button>
      {refusal && <span className={styles.note} id={reasonId}>{refusal}</span>}
    </div>
  );
}

/** FR-706: each Task Force Report mission: its name, what it does, and the pending line. */
const MISSION_TEXT = {
  patrol: { label: "Patrol", help: "Guard the coast and intercept enemy merchants anywhere on this sea. Ports stay open.", pending: "Patrol off" },
  blockade: { label: "Blockade", help: "Close the enemy port to embarkation and sea freight, and catch its merchants.", pending: "Blockade" },
  landing: { label: "Landing", help: "Hold a landing site here so troops can cross from an open port next turn.", pending: "Landing site at" },
  move: { label: "Move", help: "Sail to the coast and hold there without closing its ports.", pending: "Move to" },
} as const;
type Mission = keyof typeof MISSION_TEXT;
const MISSIONS: Mission[] = ["patrol", "blockade", "landing", "move"];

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

interface ReportProps {
  game: GameState;
  squadron: Fleet;
  coastName?: string;
  targetId?: string;
  targetName: string;
  order: (mission: FleetOrder["mission"], provinceId?: string) => FleetOrder;
  submitOrder: Props["submitOrder"];
}

/**
 * Task Force Report (FR-706; Imp1, rules 11 section 5.3): where the force is, its composition and admiral, its orders,
 * and the four missions. Patrol, Blockade and Move take the destination coast (sailing there first when it is another
 * one); Landing is set at the coast the squadron already holds. OK builds the `setFleetMission` Order.
 */
export function TaskForceReport({ game, squadron, coastName, targetId, targetName, order, submitOrder }: ReportProps) {
  const groupId = useId();
  const [mission, chooseMission] = useState<Mission>("patrol");
  const sea = squadronSea(game, squadron);
  const current = squadron.approach?.provinceId;
  const chosen: FleetOrder | undefined = mission === "landing"
    ? (current && current === targetId ? order("station", current) : undefined)
    : order(mission, targetId);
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
      <fieldset className={styles.taskForceMissions} aria-describedby={groupId}>
        <legend>New orders at {targetName}</legend>
        {MISSIONS.map(m => (
          <label key={m} className={styles.taskForceMission}>
            <input type="radio" name={`${groupId}-mission`} value={m} checked={mission === m} onChange={() => chooseMission(m)} />
            {MISSION_TEXT[m].label}
          </label>
        ))}
        <p className={styles.note} id={groupId}>{MISSION_TEXT[mission].help}</p>
      </fieldset>
      {chosen
        ? <FleetButton game={game} order={chosen} submitOrder={submitOrder} label="OK" />
        : <p className={styles.note}>Move to {targetName} first; a landing site is set at the coast the squadron holds.</p>}
    </section>
  );
}

/** FR-785: " It arrives in 2 turns." for a voyage longer than one turn; nothing otherwise. */
const arrivalNote = (turns: number | undefined) => (turns && turns > 1 ? ` It arrives in ${turnsText(turns)}.` : "");

export function FleetPanel({ game, nation, submitOrder }: Props) {
  const coastId = useId();
  const [chosenCoast, chooseCoast] = useState("");
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const home = homeFleet(game, nation.id);
  const deployed = deployedFleet(game, nation.id);
  const underway = fleetUnderway(game, nation.id);
  const squadron = deployed ?? underway ?? home;
  const pending = pendingFleetMission(game, nation.id);
  const coast = deployed?.approach?.provinceId;
  const homeProvince = capitalProvinceOf(game, nation.id);
  const coasts = game.provinces.filter(province => approachesOf(game, province.id).length > 0);
  const target = coasts.find(province => province.id === chosenCoast) ?? coasts.find(province => province.id === (coast ?? underway?.voyage?.to?.provinceId)) ?? coasts[0];
  const closed = threatenedPorts(game, nation.id).filter(port => isPortClosed(game, nation.id, port.provinceId, port.seaId));
  // FR-829 (review fix): only coasts of our blockaded ports (FR-820) on the home berth's sea
  const sortieCoasts = sortieTargets(game, nation.id).map(target => target.provinceId);
  const observers = game.nations.flatMap(rival => {
    if (rival.id === nation.id) return [];
    const fleet = deployedFleet(game, rival.id);
    const approach = fleet?.approach;
    const atSea = fleetUnderway(game, rival.id);
    if (atSea) {
      // FR-785: a rival squadron between coasts: where it is, not where it is going
      const sea = squadronSea(game, atSea);
      return [<li key={atSea.id}>
        <InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />
        {rival.name} at sea{sea ? ` in the ${sea}` : ""} · {fleetFirepower(atSea)} firepower
      </li>];
    }
    if (!fleet || !approach) return [];
    return [<li key={fleet.id}>
      <InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />
      {rival.name} off {nameOf(approach.provinceId)} · {fleetFirepower(fleet)} firepower
      {fleet.siteSinceTurn !== undefined && " · Landing site"}{fleet.contested && " · Contested"}
    </li>];
  });
  const estimate = squadron ? voyageEstimate(game, squadron, target?.id) : undefined;
  const order = (mission: FleetOrder["mission"], provinceId?: string): FleetOrder => ({ kind: "setFleetMission", nationId: nation.id, fleetId: squadron?.id ?? "", mission, provinceId });

  return (
    <section className={styles.fleet} aria-label="Fleet operations">
      <h4 className={styles.fleetHeading}>Fleet operations</h4>
      {squadron ? (
        <>
          <p role="status">
            <InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />
            {underway && squadron === underway
              ? `At sea, bound for ${boundFor(game, underway)}, arrives in ${turnsText(turnsToArrival(underway))}`
              : coast ? `Off ${nameOf(coast)}` : `Home berth${homeProvince ? ` in ${homeProvince.name}` : ""}`} · {composition(squadron)} · {fleetArms(squadron)} ARMS · {fleetFirepower(squadron)} firepower
          </p>
          {(deployed ?? underway) && home && <p className={styles.note}>At home berth: {composition(home)}. These ships join the squadron when it returns.</p>}
          {deployed?.siteSinceTurn !== undefined && <p className={styles.note}><InkPicture src={NAVAL_MARK_ART.landing} alt="" inline />Landing site {deployed.contested ? "contested" : `usable from turn ${firstLandingTurn(deployed.siteSinceTurn)} from an open port`}.</p>}
          {pending && <p role="status" className={styles.note}>
            {pending.mission === "return" ? `Return to berth at End Turn.${arrivalNote(returnEstimate(game, squadron))}` : pending.mission === "sail"
              ? `Sail to ${nameOf(pending.provinceId ?? "")} at End Turn.${arrivalNote(voyageEstimate(game, squadron, pending.provinceId))}`
              : pending.mission === "station"
                ? `Landing site at ${nameOf(coast ?? "")} planned. Usable on turn ${firstLandingTurn(game.turn)}.`
                : pending.mission === "sortie"
                  ? `Relief sortie against the blockade off ${nameOf(pending.provinceId ?? "")} at End Turn.`
                  : `${MISSION_TEXT[pending.mission].pending} ${nameOf(pending.provinceId ?? "")} at End Turn.${arrivalNote(voyageEstimate(game, squadron, pending.provinceId))}`}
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
          <TaskForceReport game={game} squadron={squadron} coastName={coast ? nameOf(coast) : undefined} targetId={target?.id}
            targetName={target ? target.name : ""} order={order} submitOrder={submitOrder} />
          <div className={styles.fleetActions}>
            <FleetButton game={game} order={order("sail", target?.id)} submitOrder={submitOrder} label="Sail" />
            {coast && <FleetButton game={game} order={order("station", coast)} submitOrder={submitOrder} label="Set landing site" />}
            {(deployed || underway?.voyage?.to) && <FleetButton game={game} order={order("return")} submitOrder={submitOrder} label="Return to berth" />}
            {pending && <FleetButton game={game} order={order("cancel")} submitOrder={submitOrder} label="Cancel fleet order" />}
            {/* FR-829: from the home berth, a relief sortie against each blockade of our ports; it sails out the same turn */}
            {squadron === home && !deployed && !underway && sortieCoasts.map(provinceId => (
              <FleetButton key={provinceId} game={game} order={order("sortie", provinceId)} submitOrder={submitOrder} label={`Relief sortie to ${nameOf(provinceId)}`} />
            ))}
          </div>
        </>
      ) : <p className={styles.note}>Commission a warship to sail.</p>}
      {closed.length > 0 && <p role="status" className={styles.note}>
        <InkPicture src={NAVAL_MARK_ART.blockade} alt="" inline />
        {closed.map(port => nameOf(port.provinceId)).join(", ")} · Ports closed to embarkation and sea freight.
      </p>}
      {observers.length > 0 && <ul className={styles.fleetSightings} aria-label="Sighted squadrons">{observers}</ul>}
    </section>
  );
}
