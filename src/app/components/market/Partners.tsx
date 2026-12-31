import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { UI_ART } from "../art/inkArt";
import { useGameStore } from "@/store/rootStore";
import type { BoardRowView } from "./boardView";
import styles from "./Market.module.css";

/**
 * FR-1679 (owner 2026-12-30: "who trades this should probably be part of diplomacy > trade screen with quick access way to
 * open that"): the row's last cell. A small button opens Diplomacy's trade screen on this good; its tooltip says who trades it
 * in a line. Beside it, for a row with an order, why the order may come back unfilled (FR-1678).
 */
export const Partners: React.FC<{ row: BoardRowView }> = ({ row }) => {
  const openDiplomacy = useGameStore((s) => s.openDiplomacy);
  // FR-1694: beside an order placed in part, what is missing; a trade that waits in full says so in the Amount cell
  const placed = row.bid > 0 || row.offer > 0;
  const note = [placed && row.waiting?.text, row.orderNote].filter(Boolean).join(". ");
  return (
    <td className={styles.partnersCell} data-testid="market">
      <div className={styles.partnersLine}>
        <button
          type="button"
          className={styles.whoButton}
          aria-label={`Who trades ${row.name}`}
          title={`Who trades ${row.name}, in Diplomacy. ${row.partnersText}`}
          onClick={() => openDiplomacy({ screen: "policies", good: row.commodity })}
        >
          <InkPicture src={UI_ART.diplomacy} alt="" inline />
        </button>
        {note && <span className={styles.orderNote} data-testid="order-note">{note}</span>}
      </div>
    </td>
  );
};
