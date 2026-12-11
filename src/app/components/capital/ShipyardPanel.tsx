import { shipCost, shipTechnology, SHIPS, SHIP_TYPES, WARSHIPS, WARSHIP_TYPES, type MerchantShipType, type WarshipType } from "@/definisions/ships";
import { validateOrder, type Order } from "@/engine";
import { owns } from "@/engine/orders/queries";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { GoodsType, MaterialType } from "@/types/Resource";
import { InkPicture } from "../art/ArtPicture";
import { buildingArt, shipArt } from "../art/inkArt";
import { REFUSAL_TEXT } from "../gameText";
import { Stepper } from "../market/Stepper";
import { SeaWatch } from "../navy/SquadronPanel";
import styles from "./Capital.module.css";

/** FR-1177: a ship's materials with what the warehouse holds, and the ones short in words. */
function costOf(nation: Nation, ship: MerchantShipType | WarshipType) {
  const stock = nation.warehouse as Partial<Record<string, number>>;
  const materials = Object.entries(shipCost(ship)).map(([name, cost]) => ({ name, cost: cost!, stock: stock[name] ?? 0 }));
  const short = materials.filter(item => item.stock < item.cost);
  return {
    label: materials.map(item => `${item.cost} ${item.name}`).join(" · "),
    missing: short.map(item => `${item.cost} ${item.name} (${item.stock} on hand)`),
    /** The merchant rows' older, shorter wording: the first material short, "Needs 4 lumber (3)". */
    firstShort: short.length > 0 ? `Needs ${short[0].cost} ${short[0].name} (${short[0].stock})` : undefined,
  };
}

/** FR-1177: a ship that needs a technology is listed once it is owned, or while one is ordered. */
function offered(game: GameState, nation: Nation, ship: MerchantShipType | WarshipType, count: number) {
  const technology = shipTechnology(ship);
  return !technology || owns(game, nation.id, technology) || count > 0;
}

interface Props {
  game: GameState;
  nation: Nation;
  submitOrder: (order: Order) => void;
}

/**
 * The Capital's Shipyard section (FR-515, FR-525, FR-556): a stepper row per ship. The City's Shipyard popup is the unit
 * grid (FR-1061); squadrons are commanded on the map (FR-1062), so no Fleet operations here (FR-1063).
 */
export function ShipyardPanel({ game, nation, submitOrder }: Props) {
  const lumber = nation.warehouse[MaterialType.Lumber] ?? 0;
  const fabric = nation.warehouse[MaterialType.Fabric] ?? 0;
  const armaments = nation.warehouse[GoodsType.Armaments] ?? 0;
  const hasProvinces = game.provinces.length > 0;
  return (
    <section className={styles.panel} aria-label="Shipyard">
      <h3 className={styles.panelTitle}><InkPicture src={buildingArt("shipyard")} alt="" inline className={styles.buildingPicture} />Shipyard</h3>
      {/* FR-1209: the cargo ships and the warships under their own headings, as in the City's grid */}
      <h4 className={styles.fleetHeading}>Cargo ships</h4>
      <span className={styles.note} data-testid="shipyard-stock">In warehouse: {lumber} lumber, {fabric} fabric</span>
      <ul className={styles.orderRows} aria-label="Cargo ships">
        {SHIP_TYPES.map(ship => {
          const def = SHIPS[ship];
          const count = nation.merchantMarine.pendingShips?.[ship] ?? 0;
          if (!offered(game, nation, ship, count)) return null;
          const order = (n: number) => ({ kind: "setShipyard", nationId: nation.id, ship, count: n } as const);
          const result = validateOrder(game, order(count + 1));
          const cost = costOf(nation, ship);
          let reason: string | undefined;
          if (!result.ok) {
            reason = result.reason === "insufficient-resources" && cost.firstShort ? cost.firstShort : REFUSAL_TEXT[result.reason];
          }
          return (
            <li key={ship} className={styles.orderRow}>
              <strong><InkPicture src={shipArt(ship)} alt="" inline />{def.name} · {def.holds} holds</strong>
              <span className={styles.note}>{cost.label}</span>
              <Stepper label="Build" name={def.name} value={count} testId={`shipyard-${ship}`} onChange={n => submitOrder(order(n))} moreRefusal={reason} note={reason ? { text: reason, tone: "refusal" } : undefined} />
            </li>
          );
        })}
      </ul>
      <span className={styles.note}>New holds are available for trade next turn.</span>
      {hasProvinces && (
        <>
          <h4 className={styles.fleetHeading}>Warships</h4>
          <span className={styles.note}>In warehouse: {armaments} armaments</span>
          <ul className={styles.orderRows} aria-label="Warships">
            {WARSHIP_TYPES.map(ship => {
              const def = WARSHIPS[ship];
              const count = nation.pendingWarships?.[ship] ?? 0;
              if (!offered(game, nation, ship, count)) return null;
              const order = (n: number) => ({ kind: "setShipyard", nationId: nation.id, ship, count: n } as const);
              const result = validateOrder(game, order(count + 1));
              const cost = costOf(nation, ship);
              const reason = result.ok ? undefined : result.reason === "insufficient-resources" && cost.missing.length > 0
                ? `Needs ${cost.missing.join(", ")}` : REFUSAL_TEXT[result.reason];
              return (
                <li key={ship} className={`${styles.orderRow} ${styles.warshipRow}`}>
                  <strong><InkPicture src={shipArt(ship)} alt="" inline />{def.name} · {def.armaments} ARMS</strong>
                  <div className={styles.note}>
                    <div>{cost.label}</div>
                    {count > 0 && <div>Usable on turn {game.turn + 1}.</div>}
                  </div>
                  <Stepper label="Build" name={def.name} value={count} testId={`shipyard-${ship}`} onChange={n => submitOrder(order(n))} moreRefusal={reason} note={reason ? { text: reason, tone: "refusal" } : undefined} />
                </li>
              );
            })}
          </ul>
          {/* FR-1063: the fleet left the Shipyard for the map */}
          <p className={styles.note} data-testid="fleet-on-map">Squadrons are commanded on the map: click yours there to give it orders.</p>
          {/* FR-1063 (review fix): closed ports and sighted squadrons, with or without a squadron of ours */}
          <SeaWatch game={game} nationId={nation.id} />
        </>
      )}
    </section>
  );
}
