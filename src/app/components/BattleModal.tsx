"use client";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { BattleReport } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { battleView, FATE_TEXT, stepText, type BattleTokenView } from "./army/battleView";
import styles from "./army/War.module.css";
import { FortPicture, RegimentPicture } from "./art/ArtPicture";
import { UI_ART } from "./art/inkArt";
import { BannerFigure, Card } from "./card/Card";
import { MoreBelow, useMoreBelow } from "./AttackModal";

/** One round a second while "Play" runs (FR-231). */
const ROUND_MS = 1000;

/** Imp1's bar colours: green while fit, yellow when hurt, red near broken (the FR-220 rout line, 25). */
const barClass = (health: number) => (health <= 25 ? styles.broken : health <= 50 ? styles.hurt : "");

/** A regiment on the battlefield: its picture, its owner's swatch and name, its health bar with the number. */
const Token: React.FC<{ token: BattleTokenView; health: number; status: string; firstColumn: number }> = ({ token, health, status, firstColumn }) => (
  <li
    className={`${styles.token} ${status ? styles.tokenOut : ""}`}
    data-column={token.column}
    style={{ gridColumn: token.column - firstColumn + 1, gridRow: token.row }}
  >
    <RegimentPicture type={token.type} size={36} className={styles.tokenPicture} />
    <span className={styles.tokenBody}>
      <span className={styles.tokenName}>
        <span className={styles.swatch} style={{ background: token.color }} aria-hidden="true" data-testid="token-swatch" />
        <span data-testid="token-name">{token.name}</span>
      </span>
      <span className={styles.tokenHealth}>
        <span className={styles.tokenTrack} aria-hidden="true">
          <span className={`${styles.tokenBar} ${barClass(health)}`} style={{ width: `${health}%` }} data-testid="token-bar" />
        </span>
        <span data-testid="token-health">{health}%</span>
        {status && (
          <span className={styles.tokenStatus} data-testid="token-status">
            {status}
          </span>
        )}
      </span>
    </span>
  </li>
);

/** The replay of one report; keyed by its place in the queue, so the next battle starts at its deployment. */
const BattleReplay: React.FC<{ report: BattleReport; remaining: number }> = ({ report, remaining }) => {
  const close = useGameStore((s) => s.closeBattle);
  const game = useGameStore((s) => s.game);
  const playerId = useGameStore((s) => s.activeNationId);
  const titleId = useId();
  const attackersId = useId();
  const defendersId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const [field, below] = useMoreBelow<HTMLDivElement>();
  const view = useMemo(() => battleView(report, game, playerId), [report, game, playerId]);
  const rounds = view.rounds.length;
  // 0 the deployment, 1 to n the rounds, n + 1 the result
  const result = rounds + 1;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const running = playing && step < result;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setStep((s) => Math.min(s + 1, result)), ROUND_MS);
    return () => clearTimeout(timer);
  }, [running, step, result]);

  // At the result Next round and Skip are disabled: the focus they held goes to Close
  useEffect(() => {
    if (step !== result) return;
    const active = document.activeElement;
    if (!active || active === document.body || (active instanceof HTMLButtonElement && active.disabled)) closeButton.current?.focus();
  }, [step, result]);

  const frame = view.frames[Math.min(step, view.frames.length - 1)];
  const now = new Map(frame.regiments.map((r) => [r.id, r]));
  const atResult = step === result;
  const wall = view.fortLevel >= 1;
  const side = (which: "attacker" | "defender") => view.tokens.filter((t) => t.side === which);
  const token = (t: BattleTokenView, firstColumn: number) => {
    const r = now.get(t.id)!;
    return <Token key={t.id} token={t} health={r.health} status={FATE_TEXT[r.status]} firstColumn={firstColumn} />;
  };
  const won = view.resultText === "Province Taken!" || view.resultText === "Enemy Beaten Back!";

  return (
    // FR-1300: the one card banner, "X attacked Y" at its right; the replay's buttons are its footer
    <Card titleId={titleId} title={view.title} icon={UI_ART.battle} showClose={false} onClose={close}
      overlayClassName={styles.battleOverlay} className={styles.battle} bodyClassName={styles.cardBody} footerClassName={styles.footer}
      actions={<BannerFigure>{view.attackersName} attacked {view.defenderName}</BannerFigure>}
      footer={
        <>
          <button type="button" className={styles.button} disabled={atResult} onClick={() => setStep((s) => Math.min(s + 1, result))}>
            Next round
          </button>
          <button type="button" className={styles.button} disabled={atResult} onClick={() => setPlaying(!running)}>
            {running ? "Pause" : "Play"}
          </button>
          <button type="button" className={styles.button} disabled={atResult} onClick={() => setStep(result)}>
            Skip to result
          </button>
          {remaining > 0 && (
            <span className={`${styles.more} ${styles.footerEnd}`} data-testid="battles-left">
              {remaining === 1 ? "1 more battle to see" : `${remaining} more battles to see`}
            </span>
          )}
          <button ref={closeButton} type="button" className={`${styles.button} ${remaining > 0 ? "" : styles.footerEnd}`} onClick={close}>
            Close
          </button>
        </>
      }>
      <div className={styles.battleBody}>
        {/* FR-276: each side under a visible heading in the Attack screen's style, so the swatches are not the only cue */}
        <div className={styles.fieldColumn}>
          <div ref={field} className={styles.field} data-testid="battle-field">
            <section className={styles.fieldGroup}>
              <h3 id={attackersId} className={styles.sideHeading}>
                Attackers: {view.attackersName}
              </h3>
              <ul className={styles.fieldSide} aria-labelledby={attackersId}>
                {side("attacker").map((t) => token(t, 1))}
              </ul>
            </section>
            {wall && (
              <div className={styles.wall} data-testid="battle-wall">
                <FortPicture level={view.fortLevel} alt={`Fort level ${view.fortLevel}`} size={56} className={styles.wallPicture} />
              </div>
            )}
            <section className={styles.fieldGroup}>
              <h3 id={defendersId} className={styles.sideHeading}>
                Defenders: {view.defenderName}
              </h3>
              <ul className={styles.fieldSide} aria-labelledby={defendersId}>
                {side("defender").map((t) => token(t, wall ? 4 : 3))}
              </ul>
            </section>
          </div>
          {/* FR-419: the regiments the field hides */}
          <MoreBelow count={below} testId="battle-more-below" />
        </div>

        <div className={styles.log}>
          {/* FR-277: the deployment and the rounds tell nothing of the outcome; the number of rounds waits for the result */}
          <p className={styles.step} aria-live="polite" data-testid="battle-step">
            {stepText(step, rounds)}
          </p>
          {atResult ? (
            <>
              <p className={`${styles.result} ${won ? styles.won : styles.lost}`} role="status" data-testid="battle-result">
                {view.resultText}
              </p>
              <ul className={styles.casualties} aria-label="Casualties">
                {view.casualties.map((c) => (
                  <li key={c.id} className={styles.casualty}>
                    <span className={styles.swatch} style={{ background: c.color }} aria-hidden="true" />
                    <span>{c.name}</span> <span className={styles.casualtyText}>{c.text}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : step === 0 ? (
            <>
              <ul className={styles.forces} aria-label="Forces">
                {view.forces.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className={styles.hint}>Each round the defenders fire first, then the attackers: cavalry, infantry, then artillery.</p>
            </>
          ) : (
            <ol className={styles.shots} aria-label={`Shots of round ${step}`}>
              {view.rounds[step - 1].map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Card>
  );
};

/**
 * The Battle screen (FR-231; Imp1 battlefield and casualty book, rules 11 sections 6 and 7): it replays the first report
 * of the store's `battleQueue` round by round on a small grid, from the report alone, and ends with the result line for
 * the player's side and the casualties. End Turn queues the battles the player fought (FR-232); a news line one battle.
 * It builds no order.
 */
export const BattleModal: React.FC = () => {
  const queue = useGameStore((s) => s.battleQueue);
  const report = queue[0];
  if (!report) return null;
  return <BattleReplay key={`${queue.length}-${report.provinceId}-${report.nationId}`} report={report} remaining={queue.length - 1} />;
};

export default BattleModal;
