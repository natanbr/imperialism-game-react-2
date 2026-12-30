import React, { useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { InkPicture } from "../../art/ArtPicture";
import { NAVAL_MARK_ART } from "../../art/inkArt";
import { Card } from "../../card/Card";
import { cameraOnTileId } from "../../camera";
import { fleetName } from "../../navy/fleetOnMap";
import { squadronMarks } from "../../navy/squadronView";
import { fleetOrderRefusal, squadronSituation, pendingOrderLine, SquadronPanel } from "../../navy/SquadronPanel";
import { selectNextArmy } from "../../army/NextArmyButton";
import { HudAction, HudActions } from "./HudAction";
import styles from "./Orders.module.css";

/**
 * FR-1307 (owner 2026-12-11: "fleet - actions + allowing to select the fleet to use"): the squadron selected on the map
 * (FR-890) in the HUD: every squadron of ours to pick from, where this one is, and its orders as unit buttons: Next unit,
 * Set landing site, Return to berth, Cancel fleet order, a relief sortie per blockaded port (FR-829), No orders this turn,
 * Sleep and Details (Fleet operations with the Task Force Report and aggression, in a card). A coast click on the map
 * still sails it (FR-1093). A refused order is "not allowed" with its reason on hover (FR-1306), never an error line.
 */
export const FleetOrders: React.FC<{ fleetId: string }> = ({ fleetId }) => {
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const skipped = useGameStore((s) => s.skippedUnitIds);
  const sleeping = useGameStore((s) => s.sleepingUnitIds);
  const [details, setDetails] = useState(false);
  const fleet = game.fleets.find((f) => f.id === fleetId);
  if (!fleet || !nation || fleet.ownerNationId !== nation.id || fleet.ships.length === 0) return null;
  const { submitOrder, selectFleet, moveCamera, skipUnit, sleepUnit, wakeUnit } = useGameStore.getState();
  const situation = squadronSituation(game, nation.id, fleet);
  const { coast, isDeployed, isUnderway, ownPending, oneAtSea, sortieCoasts, nameOf, order } = situation;
  const marks = squadronMarks(game, nation.id).filter((m) => game.fleets.some((f) => f.id === m.fleetId && f.ownerNationId === nation.id));
  const pendingLine = pendingOrderLine(game, fleet, ownPending, coast);
  const asleep = sleeping.includes(fleet.id);
  const free = !fleet.voyage && !ownPending;
  const name = fleetName(game, fleet);
  const fleetLabel = (id: string) => {
    const f = game.fleets.find((x) => x.id === id);
    return f ? `${fleetName(game, f)}, ${f.ships.length} ${f.ships.length === 1 ? "ship" : "ships"}` : id;
  };
  const send = (o: ReturnType<typeof order>) => submitOrder(o);
  const button = (o: ReturnType<typeof order>, label: string, icon: Parameters<typeof HudAction>[0]["icon"]) => (
    <HudAction key={label} name={label} icon={icon} refusal={fleetOrderRefusal(game, o, oneAtSea)} onClick={() => send(o)} />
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
        <HudAction name="Cancel fleet order" icon="cancel" refusal={ownPending ? fleetOrderRefusal(game, order("cancel"), oneAtSea) : "It has no order this turn to cancel."} onClick={() => send(order("cancel"))} />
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

      {marks.length > 1 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Squadrons</h4>
          <div className={styles.chooser} role="group" aria-label="Our squadrons" data-testid="fleet-chooser">
            {marks.map((m) => (
              <button key={m.fleetId} type="button" className={styles.chooserItem} aria-pressed={m.fleetId === fleet.id} aria-label={fleetLabel(m.fleetId)} title={fleetLabel(m.fleetId)}
                onClick={() => {
                  selectFleet(m.fleetId);
                  const camera = cameraOnTileId(game, m.tileId);
                  if (camera) moveCamera(camera.x, camera.y);
                }}>
                <InkPicture src={m.art} alt="" size={36} />
                <span className={styles.chooserCount}>{m.ships}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={styles.hint}>{coast ? `Click the sea here to patrol, or elsewhere to sail. In war, click ${nameOf(coast)} to land troops, or its dock to blockade.` : "Click anywhere on the sea to sail there."}</p>

      {details && (
        <Card title={name} icon={NAVAL_MARK_ART.fleet} onClose={() => setDetails(false)} closeLabel="Close Fleet operations" portal>
          <SquadronPanel game={game} nation={nation} fleet={fleet} submitOrder={submitOrder} />
        </Card>
      )}
    </section>
  );
};
