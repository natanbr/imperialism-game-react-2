import { UNIVERSITY_FEES, UNIVERSITY_PAPER_COST } from "@/definisions/universityFees";
import { freeWorkersOf, validateOrder, type Order } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { MaterialType } from "@/types/Resource";
import { InkPicture } from "../art/ArtPicture";
import { buildingArt, civilianArt } from "../art/inkArt";
import { money } from "../gameText";
import { universityCivilians, universityRefusal } from "../city/unitGridView";
import { buyingPower, hasOpenCredit } from "@/engine/credit/account";
import { refinesOil } from "@/engine/industry/productionPlan";
import { Stepper } from "../market/Stepper";
import styles from "./Capital.module.css";

interface Props {
  game: GameState;
  nation: Nation;
  submitOrder: (order: Order) => void;
}

/** The Capital's University section (FR-683); the City's University popup is the unit grid (FR-1058). */
export function UniversityPanel({ game, nation, submitOrder }: Props) {
  const paper = nation.warehouse[MaterialType.Paper] ?? 0;
  const experts = freeWorkersOf(nation, "expert", refinesOil(game));
  return (
    <section className={styles.panel} aria-label="University">
      <h3 className={styles.panelTitle}><InkPicture src={buildingArt("university")} alt="" inline className={styles.buildingPicture} />University</h3>
      <span className={styles.note} data-testid="university-stock">{money(nation.treasury)}{hasOpenCredit(nation) && ` · ${money(buyingPower(nation))} buying power`} · {paper} paper · {experts} free expert {experts === 1 ? "worker" : "workers"}</span>
      <ul className={styles.orderRows}>
        {/* FR-683: the Driller's row waits for Oil Drilling (or a Driller already ordered) */}
        {universityCivilians(game, nation).map(type => {
          const name = type.charAt(0).toUpperCase() + type.slice(1);
          const fee = UNIVERSITY_FEES[type];
          const count = nation.university?.[type] ?? 0;
          const order = (n: number) => ({ kind: "setUniversity", civilianType: type, nationId: nation.id, count: n } as const);
          const result = validateOrder(game, order(count + 1));
          const reason = result.ok ? undefined : universityRefusal(result, nation, fee, refinesOil(game));
          return (
            <li key={type} className={styles.orderRow}>
              <strong><InkPicture src={civilianArt(type)} alt="" inline />{name} <span className={styles.fee}>{money(fee)}</span></strong>
              <span className={styles.note}>{UNIVERSITY_PAPER_COST} paper · 1 expert worker</span>
              <Stepper label="Train" name={name} value={count} testId={`university-${type}`} onChange={n => submitOrder(order(n))} moreRefusal={reason} note={reason ? { text: reason, tone: "refusal" } : undefined} />
            </li>
          );
        })}
      </ul>
      <span className={styles.note}>New civilians appear at the capital next turn.</span>
    </section>
  );
}
