"use client";
import React, { useId, useMemo } from "react";
import { countryName } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { InkPicture } from "./art/ArtPicture";
import { MINISTER_ART } from "./art/inkArt";
import { dateText } from "./gameText";
import { imperialTimesHeadlines } from "./news/imperialTimes";
import { ministerAdvice } from "./news/ministerAdvice";
import { Modal } from "./Modal";
import marketStyles from "./market/Market.module.css";
import styles from "./ImperialTimes.module.css";

/**
 * The Imperial Times (FR-657; rules 11 section 3.5): a newspaper page with the date of the last resolved turn and its
 * headlines (FR-656), opened from the line at the top of the News. It reads that turn's public events only and orders
 * nothing (NR-042). NR-043: below them, the advice from the ministers (FR-658 to FR-660), read from the current state. Closing it (×, Escape, the backdrop) returns to the map.
 */
export const ImperialTimesModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isImperialTimesOpen);
  const close = useGameStore((s) => s.closeImperialTimes);
  const report = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  const game = useGameStore((s) => s.game);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const titleId = useId();

  const headlines = useMemo(() => {
    if (!isOpen || !report) return [];
    const provinceName = (id: string) => game.provinces.find((p) => p.id === id)?.name;
    return imperialTimesHeadlines(report.events, (id) => countryName(game, id) ?? provinceName(id) ?? id);
  }, [isOpen, report, game]);
  const advice = useMemo(
    () => (isOpen && report ? ministerAdvice(game, activeNationId, report.events) : []),
    [isOpen, report, game, activeNationId],
  );
  if (!isOpen) return null;

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={marketStyles.overlay} className={styles.paper}>
      <header className={styles.masthead}>
        <h2 id={titleId}>The Imperial Times</h2>
        <button type="button" onClick={close} className={styles.close} aria-label="Close the Imperial Times">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {report && (
        <p className={styles.date} data-testid="imperial-times-date">
          {dateText(report.turn, report.year)}
        </p>
      )}
      {headlines.length > 0 ? (
        <ul className={styles.headlines} aria-labelledby={titleId}>
          {headlines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className={styles.nothing}>No headlines this turn.</p>
      )}
      {advice.length > 0 && (
        <section className={styles.advice} aria-label="Advice from our ministers">
          <h3>Advice from our ministers</h3>
          <ul>
            {advice.map((a, i) => (
              <li key={i}>
                {/* FR-952: the minister's portrait, decorative: the line names him */}
                <InkPicture src={MINISTER_ART[a.minister]} alt="" size={36} className={styles.portrait} testId="advice-minister" />
                <span>
                  <strong>
                    {a.minister}: {a.title}
                  </strong>{" "}
                  {a.text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  );
};

export default ImperialTimesModal;
