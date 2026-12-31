import React from "react";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { useGameStore } from "@/store/rootStore";
import type { BoardRowView } from "./boardView";
import styles from "./Market.module.css";

/**
 * FR-1697 (was FR-1679's column; owner 2026-12-31: "who trades it - feels overkill maybe simplify this column"): the row's good,
 * a paper card. Its tooltip says who trades the good, a press opens Diplomacy's trade screen on it.
 */
export const GoodsCard: React.FC<{ row: BoardRowView }> = ({ row }) => {
  const openDiplomacy = useGameStore((s) => s.openDiplomacy);
  return (
    <button
      type="button"
      className={styles.goodsCard}
      aria-label={`Who trades ${row.name}`}
      title={`Who trades ${row.name}, in Diplomacy. ${row.partnersText}`}
      onClick={() => openDiplomacy({ screen: "policies", good: row.commodity })}
    >
      <InkPicture src={goodsArt(row.commodity)} alt="" inline />{row.name}
    </button>
  );
};
