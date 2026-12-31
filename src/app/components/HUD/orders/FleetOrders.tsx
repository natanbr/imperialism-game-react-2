import React, { useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { InkPicture } from "../../art/ArtPicture";
import { NAVAL_MARK_ART } from "../../art/inkArt";
import { Card } from "../../card/Card";
import { cameraOnTileId } from "../../camera";
import { fleetName } from "../../navy/fleetOnMap";
import { harboursOf } from "../../navy/harbours";
import { sendShips } from "../../navy/sendShips";
import { squadronMarks, turnsText } from "../../navy/squadronView";
import { voyageEstimate } from "../../navy/fleetBound";
import { shipArt } from "../../art/inkArt";
import { WARSHIPS } from "@/definisions/ships";
import { NationFlag } from "../../NationFlag";
import { fleetOrderRefusal, squadronSituation, pendingOrderLine, SquadronPanel } from "../../navy/SquadronPanel";
import { selectNextArmy } from "../../army/NextArmyButton";
import { HudAction, HudActions } from "./HudAction";
import styles from "./Orders.module.css";

/**
 * FR-1307 (owner 2026-12-11: "fleet - actions + allowing to select the fleet to use"): the squadron selected on the map
 * (FR-890) in the HUD: every squadron of ours to pick from, where this one is, and its orders as unit buttons: Next unit,
 * Set landing site, Return to berth, Cancel fleet order, a relief sortie per blockaded port (FR-829), No orders this turn,
 * Sleep and Details (Fleet operations with the Task Force Report and aggression, in a card). A coast click on the map
 * still sails it (FR-1093). FR-1666: with more than one ship, the ships that go are picked here, as regiments are. A refused order is "not allowed" with its reason on hover (FR-1306), never an error line.
 */
export const FleetOrders: React.FC<{ fleetId: string }> = ({ fleetId }) => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const skipped = useGameStore((s) => s.skippedUnitIds);
  const sleeping = useGameStore((s) => s.sleepingUnitIds);
  const staying = useGameStore((s) => s.shipsStaying);
  const [details, setDetails] = useState(false);
  const fleet = game.fleets.find((f) => f.id === fleetId);
  if (!fleet || !nation || fleet.ownerNationId !== nation.id || fleet.ships.length === 0) return null;
  const { selectFleet, moveCamera, toggleShip, skipUnit, sleepUnit, wakeUnit } = useGameStore.getState();
  const situation = squadronSituation(game, nation.id, fleet);
  const { coast, isDeployed, isUnderway, ownPending, sortieCoasts, nameOf, order } = situation;
  const marks = squadronMarks(game, nation.id).filter((m) => m.own);
  const pendingLine = pendingOrderLine(game, fleet, ownPending, coast);
  const asleep = sleeping.includes(fleet.id);
  const free = !fleet.voyage && !ownPending;
  const name = fleetName(game, fleet);
  const harbours = harboursOf(game, nation.id);
  const going = fleet.ships.filter((s) => !staying.includes(s.id)).length;
  // FR-1666: every order is for the ships picked
  const send = sendShips;
  const look = (tileId: string) => {
    const camera = cameraOnTileId(game, tileId);
    if (camera) moveCamera(camera.x, camera.y);
  };
  const button = (o: ReturnType<typeof order>, label: string, icon: Parameters<typeof HudAction>[0]["icon"]) => (
    <HudAction key={label} name={label} icon={icon} refusal={fleetOrderRefusal(game, o)} onClick={() => send(o)} />
  );

  return (
    <section className={styles.panel} aria-label={`${name} orders`} data-testid="fleet-orders">
      <HudActions label="Squadron actions">
        <HudAction name="Next unit" icon="next" onClick={selectNextArmy} testId="fleet-next" />
        {asleep ? (
          <HudAction name="Wake" icon="wake" onClick={() => wakeUnit(fleet.id)} />
        ) : (
          <HudAction name="Sleep" icon="sleep" refusal={free ? undefined : "It already has its orders this turn."}
            onClick={() => {
              sleepUnit(fleet.id);
              selectNextArmy();
            }} />
        )}
        <HudAction name="No orders this turn" icon="skip" refusal={free ? undefined : "It already has its orders this turn."}
          onClick={() => {
            skipUnit(fleet.id);
            selectNextArmy();
          }} />
        <HudAction name="Cancel fleet order" icon="cancel" refusal={ownPending ? fleetOrderRefusal(game, order("cancel")) : "It has no order this turn to cancel."} onClick={() => send(order("cancel"))} />
        {coast && button(order("station", coast), "Set landing site", "anchor")}
        {(isDeployed || (isUnderway && fleet.voyage?.to)) && button(order("return"), "Return to berth", "home")}
        {sortieCoasts.map((provinceId) => button(order("sortie", provinceId), `Relief sortie to ${nameOf(provinceId)}`, "map"))}
        <HudAction name="Details" icon="details" onClick={() => setDetails(true)} testId="fleet-details" />
      </HudActions>

      <header className={styles.unitHeader}>
        <InkPicture src={NAVAL_MARK_ART.fleet} alt="" size={56} className={styles.unitPicture} />
        <div className={styles.unitTitle}>
          <h3 className={styles.unitName}>{name}</h3>
          <p className={styles.unitLine} data-testid="fleet-status">{situation.status}</p>
          {pendingLine && <p role="status" className={styles.unitLine} data-testid={pendingLine.mission ? "fleet-mission" : "fleet-pending"}>{pendingLine.text}</p>}
          {asleep && <p className={styles.unitLine}>Asleep</p>}
          {!asleep && skipped.includes(fleet.id) && <p className={styles.unitLine}>No orders this turn</p>}
        </div>
      </header>

      {fleet.ships.length > 1 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Ships to send</h4>
          <div className={styles.chooser} role="group" aria-label="Ships to send" data-testid="ship-chooser">
            {fleet.ships.map((s) => {
              const goes = !staying.includes(s.id);
              const name = `${WARSHIPS[s.type].name}, hull ${s.hull - (s.hullDamage ?? 0)} of ${s.hull}`;
              const last = goes && going === 1;
              return (
                <button key={s.id} type="button" className={styles.chooserItem} aria-pressed={goes} aria-label={name}
                  title={last ? `${name}: at least one ship goes` : goes ? `${name}: goes. Click to leave it here` : `${name}: stays here. Click to send it too`}
                  aria-disabled={last ? true : undefined} data-blocked={last ? "true" : undefined} onClick={last ? undefined : () => toggleShip(s.id)}>
                  <InkPicture src={shipArt(s.type)} alt="" size={36} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {marks.length > 1 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Squadrons</h4>
          {/* FR-1667: one row a squadron, wherever it is, with its place */}
          <div className={styles.places} role="group" aria-label="Our squadrons" data-testid="fleet-chooser">
            {marks.map((m) => (
              <button key={m.fleetId} type="button" className={styles.place} aria-pressed={m.fleetId === fleet.id} title={m.label}
                aria-label={`${m.where}, ${m.ships} ${m.ships === 1 ? "ship" : "ships"}`}
                onClick={() => {
                  selectFleet(m.fleetId);
                  look(m.tileId);
                }}>
                <InkPicture src={m.art} alt="" size={32} />
                <span className={styles.placeName}>{m.where}</span>
                <span className={styles.placeCount}>{m.ships}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {harbours.length > 0 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Foreign ports</h4>
          {/* FR-1668: the other Great Powers' capital ports: the name shows it on the map, the button blockades it in war */}
          <div className={styles.places} role="group" aria-label="Foreign ports" data-testid="harbour-list">
            {harbours.map((h) => {
              const turns = voyageEstimate(game, fleet, h.provinceId);
              const refusal = h.war ? fleetOrderRefusal(game, order("blockade", h.provinceId)) : `We are at peace with ${h.country}.`;
              const label = `Blockade ${h.province}`;
              return (
                <div key={h.nationId} className={styles.placeRow}>
                  <button type="button" className={styles.place} title={`Show ${h.province}, capital of ${h.country}`} aria-label={`Show ${h.province}, capital of ${h.country}`} onClick={() => look(h.tileId)}>
                    <NationFlag nationId={h.nationId} />
                    <span className={styles.placeName}>{h.country}</span>
                    {turns !== undefined && <span className={styles.placeCount}>{turnsText(turns)}</span>}
                  </button>
                  <button type="button" className={styles.blockade} aria-label={label} title={refusal ? `${label}: ${refusal}` : `${label}: take part of its shipments`}
                    aria-disabled={refusal ? true : undefined} data-blocked={refusal ? "true" : undefined}
                    onClick={refusal ? undefined : () => send(order("blockade", h.provinceId))}>
                    <InkPicture src={NAVAL_MARK_ART.blockade} alt="" size={26} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className={styles.hint}>{coast ? `Click the sea here to patrol, or elsewhere to sail. In war, click ${nameOf(coast)} to land troops, or an enemy port to blockade.` : "Click the sea to sail there, or in war an enemy port to blockade it."}</p>

      {details && (
        <Card title={name} icon={NAVAL_MARK_ART.fleet} onClose={() => setDetails(false)} closeLabel="Close Fleet operations" portal>
          <SquadronPanel game={game} nation={nation} fleet={fleet} submitOrder={send} />
        </Card>
      )}
    </section>
  );
};
