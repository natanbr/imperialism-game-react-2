import { useId, useState } from "react";
import { capitalProvinceOf, provinceById, validateOrder, type Order } from "@/engine";
import { approachesOf, deployedFleet, firstLandingTurn, fleetArms, fleetFirepower, homeFleet, isPortClosed, pendingFleetMission, standingMission, threatenedPorts } from "@/engine/navy/fleets";
import { WARSHIPS, WARSHIP_TYPES } from "@/definisions/ships";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import type { Fleet } from "@/types/Navy";
import { InkPicture } from "../art/ArtPicture";
import { NAVAL_MARK_ART } from "../art/inkArt";
import { REFUSAL_TEXT } from "../gameText";
import { squadronSea } from "../navy/squadronView";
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

function FleetButton({ game, order, submitOrder, label }: { game: GameState; order: FleetOrder; submitOrder: Props["submitOrder"]; label: string }) {
  const reasonId = useId();
  const result = validateOrder(game, order);
  let refusal: string | undefined;
  if (!result.ok) {
    if (order.mission === "sail" && result.reason === "invalid-target") refusal = "Choose a different coast.";
    else if (order.mission === "sail" && result.reason === "invalid-site") refusal = "This coast is on disconnected waters.";
    else if (order.mission === "station" && result.reason === "already-in-place") refusal = "The squadron already has a landing site here.";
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

/** FR-706: the squadron's standing orders, in words. */
function ordersText(fleet: Fleet, coastName: string | undefined): string {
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
function TaskForceReport({ game, squadron, coastName, targetId, targetName, order, submitOrder }: ReportProps) {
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
      <p>Force currently located {coastName ? `off ${coastName}` : "at the home berth"}{sea ? `, in the ${sea}` : ""}.</p>
      <dl className={styles.taskForceFacts}>
        <dt>Composition</dt>
        <dd>{composition(squadron)}</dd>
        <dt>Admiral</dt>
        <dd>{squadron.admiral ? squadron.admiral.name : "None"}</dd>
        <dt>Orders</dt>
        <dd>{ordersText(squadron, coastName)}</dd>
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

export function FleetPanel({ game, nation, submitOrder }: Props) {
  const coastId = useId();
  const [chosenCoast, chooseCoast] = useState("");
  const nameOf = (id: string) => provinceById(game, id)?.name ?? id;
  const home = homeFleet(game, nation.id);
  const deployed = deployedFleet(game, nation.id);
  const squadron = deployed ?? home;
  const pending = pendingFleetMission(game, nation.id);
  const coast = deployed?.approach?.provinceId;
  const homeProvince = capitalProvinceOf(game, nation.id);
  const coasts = game.provinces.filter(province => approachesOf(game, province.id).length > 0);
  const target = coasts.find(province => province.id === chosenCoast) ?? coasts.find(province => province.id === coast) ?? coasts[0];
  const closed = threatenedPorts(game, nation.id).filter(port => isPortClosed(game, nation.id, port.provinceId, port.seaId));
  const observers = game.nations.flatMap(rival => {
    if (rival.id === nation.id) return [];
    const fleet = deployedFleet(game, rival.id);
    const approach = fleet?.approach;
    if (!fleet || !approach) return [];
    return [<li key={fleet.id}>
      <InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />
      {rival.name} off {nameOf(approach.provinceId)} · {fleetFirepower(fleet)} firepower
      {fleet.siteSinceTurn !== undefined && " · Landing site"}{fleet.contested && " · Contested"}
    </li>];
  });
  const order = (mission: FleetOrder["mission"], provinceId?: string): FleetOrder => ({ kind: "setFleetMission", nationId: nation.id, fleetId: squadron?.id ?? "", mission, provinceId });

  return (
    <section className={styles.fleet} aria-label="Fleet operations">
      <h4 className={styles.fleetHeading}>Fleet operations</h4>
      {squadron ? (
        <>
          <p role="status">
            <InkPicture src={NAVAL_MARK_ART.fleet} alt="" inline />
            {coast ? `Off ${nameOf(coast)}` : `Home berth${homeProvince ? ` in ${homeProvince.name}` : ""}`} · {composition(squadron)} · {fleetArms(squadron)} ARMS · {fleetFirepower(squadron)} firepower
          </p>
          {deployed && home && <p className={styles.note}>At home berth: {composition(home)}. These ships join the squadron when it returns.</p>}
          {deployed?.siteSinceTurn !== undefined && <p className={styles.note}><InkPicture src={NAVAL_MARK_ART.landing} alt="" inline />Landing site {deployed.contested ? "contested" : `usable from turn ${firstLandingTurn(deployed.siteSinceTurn)} from an open port`}.</p>}
          {pending && <p role="status" className={styles.note}>
            {pending.mission === "return" ? "Return to berth at End Turn." : pending.mission === "sail"
              ? `Sail to ${nameOf(pending.provinceId ?? "")} at End Turn.`
              : pending.mission === "station"
                ? `Landing site at ${nameOf(coast ?? "")} planned. Usable on turn ${firstLandingTurn(game.turn)}.`
                : `${MISSION_TEXT[pending.mission].pending} ${nameOf(pending.provinceId ?? "")} at End Turn.`}
          </p>}
          <div className={styles.fleetField}>
            <label htmlFor={coastId}>Destination coast</label>
            <select className={styles.fleetSelect} id={coastId} value={target?.id ?? ""} onChange={event => chooseCoast(event.target.value)}>
              {coasts.map(province => <option key={province.id} value={province.id}>{province.name}</option>)}
            </select>
          </div>
          <TaskForceReport game={game} squadron={squadron} coastName={coast ? nameOf(coast) : undefined} targetId={target?.id}
            targetName={target ? target.name : ""} order={order} submitOrder={submitOrder} />
          <div className={styles.fleetActions}>
            <FleetButton game={game} order={order("sail", target?.id)} submitOrder={submitOrder} label="Sail" />
            {coast && <FleetButton game={game} order={order("station", coast)} submitOrder={submitOrder} label="Set landing site" />}
            {deployed && <FleetButton game={game} order={order("return")} submitOrder={submitOrder} label="Return to berth" />}
            {pending && <FleetButton game={game} order={order("cancel")} submitOrder={submitOrder} label="Cancel fleet order" />}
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
