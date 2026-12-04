"use client";
import React, { useId, useMemo } from "react";
import { countryName, pendingProposalsFor, provinceById } from "@/engine";
import { defenceDeployment, deploymentSize, threatenedProvinces } from "@/engine/army/defence";
import { useGameStore } from "../store/rootStore";
import { isDialogOpen } from "../store/controls/overlaySlice";
import { UiIcon } from "./art/ArtPicture";
import styles from "./diplomacy/Diplomacy.module.css";
import { Modal } from "./Modal";

/**
 * The defender prompt (FR-707; Imp1, rules 11 section 5.3: "Our garrison in X is being attacked by the forces of Y. Do
 * you wish me to deploy the troops for you?"). At the start of the player's turn, once the Battle, Council and offer
 * dialogs are done (FR-409), it names the most threatened province (FR-704). "Deploy for me" submits the Defense
 * Minister's rail moves (FR-705), "I will deploy" opens the Army screen there; either answer, or closing it, keeps it
 * away until the next turn.
 */
export const DefenderPrompt: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const answeredTurn = useGameStore((s) => s.defenderPromptTurn);
  const answer = useGameStore((s) => s.answerDefenderPrompt);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const openArmy = useGameStore((s) => s.openArmy);
  const showToast = useGameStore((s) => s.showToast);
  const dismissed = useGameStore((s) => s.dismissedProposalIds);
  const waiting = useGameStore(isDialogOpen);
  const titleId = useId();
  const textId = useId();
  const planId = useId();

  const offersWaiting = pendingProposalsFor(game, nationId).some((p) => !dismissed.includes(p.id));
  const hidden = game.gameOver || waiting || offersWaiting || answeredTurn === game.turn;
  const threat = useMemo(() => (hidden ? undefined : threatenedProvinces(game, nationId)[0]), [hidden, game, nationId]);
  const orders = useMemo(() => (threat ? defenceDeployment(game, nationId, threat.provinceId) : []), [threat, game, nationId]);
  if (!threat) return null;

  const province = provinceById(game, threat.provinceId)?.name ?? threat.provinceId;
  const enemy = countryName(game, threat.enemyId) ?? threat.enemyId;
  const size = deploymentSize(game, orders);
  const close = () => answer(game.turn);
  const deploy = () => {
    let sent = 0;
    for (const order of orders) if (submitOrder(order).ok) sent += order.kind === "moveArmy" ? order.regimentIds.length : 0;
    answer(game.turn);
    showToast(sent > 0
      ? `The Defense Minister sends ${sent} ${sent === 1 ? "regiment" : "regiments"} by rail to ${province} at End Turn.`
      : `No free regiment can reach ${province} by rail this turn.`, sent > 0 ? "success" : "warning");
  };
  const deployMyself = () => {
    answer(game.turn);
    openArmy(threat.provinceId);
  };

  return (
    <Modal titleId={titleId} describedBy={`${textId} ${planId}`} initialFocus="dialog" focusKey={`${game.turn}-${threat.provinceId}`}
      onClose={close} overlayClassName={styles.offerOverlay} className={styles.offer}>
      <header className={styles.header}>
        <h2 id={titleId}><UiIcon name="attack" />Garrison Threatened</h2>
        <button onClick={close} className={styles.closeButton} aria-label="Close garrison threatened">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <p id={textId} className={styles.offerText} data-testid="defender-text">
        Our garrison in {province} is threatened by the forces of {enemy}
        {threat.kind === "landing" ? ", whose squadron holds a landing site off the coast" : ", stronger across the border"}.
        {" "}Do you wish me to deploy the troops for you?
      </p>
      <p id={planId} className={styles.offerEffect} data-testid="defender-plan">
        {size.regiments > 0
          ? `I would send ${size.regiments} ${size.regiments === 1 ? "regiment" : "regiments"} (strength ${size.strength}) by rail from provinces not under threat.`
          : "No free regiment can reach it by rail this turn; you may still recruit or march troops yourself."}
      </p>
      <footer className={styles.offerFooter}>
        <button className={styles.button} onClick={deployMyself}>I will deploy</button>
        <button className={styles.primaryButton} onClick={deploy}>Deploy for me</button>
      </footer>
    </Modal>
  );
};

export default DefenderPrompt;
