"use client";
import React, { useId } from "react";
import { countryName } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { GENERAL_ART, MINISTER_ART, NAVAL_MARK_ART, UI_ART, civilianArt } from "./art/inkArt";
import { InkPicture } from "./art/ArtPicture";
import { NationFlag } from "./NationFlag";
import { Card } from "./card/Card";
import { rewardCard } from "./news/rewardCards";
import { rewardKey } from "../store/controls/rewardQueue";
import marketStyles from "./market/Market.module.css";
import styles from "./ImperialTimes.module.css";

/**
 * The reward pop-up (FR-721; rules 11 §9: a card over the Imperial Times with the minister, a picture, the crest, the
 * text and OK). End Turn queues the player's rewards of the resolved turn; each card shows by itself, one after another,
 * once the Battle and Council screens are closed. OK, Escape or the backdrop shows the next. It orders nothing.
 */
export const RewardModal: React.FC = () => {
  const reward = useGameStore((s) => s.rewardQueue[0]);
  const waiting = useGameStore((s) => s.battleQueue.length > 0 || s.councilShown !== null);
  const close = useGameStore((s) => s.closeReward);
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const titleId = useId();
  const textId = useId();
  if (!reward || waiting) return null;

  const card = rewardCard(reward, (id) => countryName(game, id) ?? game.provinces.find((p) => p.id === id)?.name ?? id);
  // FR-716, FR-951: the General card shows the pack's mounted General
  // FR-1194: the Admiral's card shows the squadron mark until the pack's admiral picture is found (missing-art)
  const picture = card.picture.kind === "civilian" ? civilianArt(card.picture.civilian) : card.picture.kind === "admiral" ? NAVAL_MARK_ART.fleet : card.picture.kind === "bank" ? UI_ART.dealBook : GENERAL_ART;

  return (
    // FR-1300: the one card banner (no ×: OK, Escape or the backdrop shows the next card); OK is its footer
    <Card titleId={titleId} describedBy={textId} title={<><NationFlag nationId={activeNationId} />{card.title}</>} showClose={false} onClose={close}
      focusKey={rewardKey(reward)} overlayClassName={marketStyles.overlay} className={`${styles.paper} ${styles.reward}`} bodyClassName={styles.paperBody}
      footer={
        <button type="button" className={marketStyles.primaryButton} onClick={close}>
          OK
        </button>
      }>
      {/* FR-952: the minister's portrait beside his name, decorative */}
      <p className={`${styles.date} ${styles.from}`}>
        {card.minister !== "Interior Minister" && <InkPicture src={MINISTER_ART[card.minister]} alt="" size={40} className={styles.portrait} testId="reward-minister" />}
        A message from the {card.minister}
      </p>
      <div className={styles.rewardBody}>
        <InkPicture src={picture} alt="" size={112} testId="reward-picture" />
        <p id={textId} data-testid="reward-text">{card.text}</p>
      </div>
    </Card>
  );
};

export default RewardModal;
