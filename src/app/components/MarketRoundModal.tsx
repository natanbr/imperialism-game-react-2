"use client";
import React, { useId } from "react";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { LatestMarketBook } from "./market/MarketBook";
import styles from "./market/Market.module.css";
import { Card } from "./card/Card";
import { UiIcon } from "./art/ArtPicture";
import { UI_ART } from "./art/inkArt";
import { NationFlag } from "./NationFlag";

/**
 * The Market between turns (FR-1113, FR-1183; card Q-28): after End Turn, when we offered or bid for anything, the round
 * just settled, one commodity a page. It waits for the Battle, Council and reward screens; Accept Offer waits for it
 * (`isDialogOpen`). The focus opens on the selected commodity's tab, so Left / Right page at once. Its "Deal Book" button goes on to the Deal Book; × and Escape close it.
 */
export const MarketRoundModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isMarketRoundOpen && s.battleQueue.length === 0 && s.councilShown === null && s.rewardQueue.length === 0);
  const close = useGameStore((s) => s.closeMarketRound);
  const toDealBook = useGameStore((s) => s.marketRoundToDealBook);
  const report = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const titleId = useId();
  if (!isOpen || !nation) return null;
  return (
    // FR-1300: the one card banner with its ×; Deal Book is its footer
    <Card titleId={titleId} title={<>Market — <NationFlag nationId={nation.id} />{nation.name}</>}
      icon={UI_ART.market} onClose={close} closeLabel="Close Market"
      overlayClassName={styles.overlay} className={styles.dealBook} bodyClassName={styles.cardBody}
      footer={
        <button type="button" className={styles.plainButton} onClick={toDealBook}>
          <UiIcon name="dealBook" />Deal Book
        </button>
      }>
      <LatestMarketBook game={game} nationId={nation.id} report={report} focusTab />
    </Card>
  );
};

export default MarketRoundModal;
