"use client";
import React from "react";
import { InkPicture } from "../art/ArtPicture";
import styles from "./City.module.css";

/** FR-1040: the Upgrade icon's action: the Expand (or Build) order of today's button, its cost as the tooltip. */
export interface BannerUpgrade {
  /** "Upgrade Lumber mill" ("Build Power Plant" before the plant stands). */
  label: string;
  /** "Expand to 8: 4 Lumber, 4 Steel". */
  tooltip: string;
  onClick: () => void;
  /** Takes this turn's expansion back; the icon shows only while one is ordered. */
  onCancel: () => void;
  /** The capacity ordered this turn, built at its end. */
  pending: number;
  /** The building's name, for the cancel icon's name. */
  name: string;
}

interface BuildingBannerProps {
  titleId: string;
  name: string;
  art: string;
  /** FR-1039: "Level N", where the building has a level. */
  level?: number | null;
  /** The level's tooltip: its capacity. */
  levelTitle?: string;
  upgrade?: BannerUpgrade;
  onClose: () => void;
  /** FR-1074: what stands before the icons at the right (the Diplomacy screen's cash). */
  extra?: React.ReactNode;
  /** The ×'s name, "Close <name>" when absent. */
  closeLabel?: string;
  /** The ×, for a popup that moves focus back to it. */
  closeRef?: React.Ref<HTMLButtonElement>;
}

/**
 * FR-1040 stand-in for the owner's upgrade badge (docs/art/missing-art.md section 10): an up arrow over a hammer on a
 * round parchment badge, in the pack's charcoal and sage. Replace with the PNG when it is delivered.
 */
export const UpgradeIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-art="upgrade-standin">
    <circle cx="16" cy="16" r="14.5" style={{ fill: "var(--color-surface)", stroke: "var(--chrome-ribbon)" }} strokeWidth="1.5" />
    <path d="M6 23.5 L19 14" style={{ stroke: "var(--chrome-brass)" }} strokeWidth="2.6" strokeLinecap="round" />
    <rect x="16.5" y="9.5" width="9" height="5" rx="1" transform="rotate(-35 21 12)" style={{ fill: "var(--color-ink-muted)", stroke: "var(--chrome-ribbon)" }} strokeWidth="1" />
    <path d="M16 3.8 L22.6 11 H18.6 V17 H13.4 V11 H9.4 Z" style={{ fill: "var(--color-accent)", stroke: "var(--chrome-ribbon)" }} strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

/** The cancel icon: an arrow turning back. */
const UndoIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M7 5 L3 9 L7 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3.5 9 H12 a4.5 4.5 0 0 1 0 9 H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/**
 * FR-1038: the one banner of every City building popup, flush at its top and its full width: the building's picture, its
 * name (the dialog's title), "Level N" where it has one (FR-1039), the Upgrade icon where it can be upgraded (FR-1040) and
 * the Close ×.
 */
export const BuildingBanner: React.FC<BuildingBannerProps> = ({ titleId, name, art, level, levelTitle, upgrade, onClose, extra, closeLabel, closeRef }) => (
  <header className={styles.banner} data-testid="popup-banner" data-popup-banner="">
    <InkPicture src={art} alt="" size={48} className={styles.bannerPicture} />
    {/* FR-1087 (owner 2026-12-10): the level and the pending expansion sit on the title's baseline */}
    <span className={styles.bannerHeading}>
      <h2 id={titleId} className={styles.bannerTitle}>{name}</h2>
      {level != null && (
        <span className={styles.bannerLevel} data-testid="popup-level" title={levelTitle}>{`Level ${level}`}</span>
      )}
      {upgrade && upgrade.pending > 0 && (
        <span className={styles.bannerPending} data-testid="popup-pending">{`+${upgrade.pending} next turn`}</span>
      )}
    </span>
    <span className={styles.bannerSpacer} />
    {extra}
    {upgrade && upgrade.pending > 0 && (
      <button
        type="button"
        className={styles.bannerIconButton}
        aria-label={`Cancel expansion of ${upgrade.name}`}
        title="Cancel this turn's expansion"
        onClick={upgrade.onCancel}
      >
        <UndoIcon />
      </button>
    )}
    {upgrade && (
      // FR-1088 (owner 2026-12-10, "the upgrade icon is not clear"): the icon over a one-word caption, Upgrade or Build
      <button type="button" className={styles.bannerUpgrade} aria-label={upgrade.label} title={upgrade.tooltip} onClick={upgrade.onClick}>
        <UpgradeIcon />
        <span className={styles.bannerUpgradeCaption} aria-hidden="true">{upgrade.label.split(" ")[0]}</span>
      </button>
    )}
    <button ref={closeRef} type="button" className={styles.bannerClose} onClick={onClose} aria-label={closeLabel ?? `Close ${name}`}>
      <span aria-hidden="true">×</span>
    </button>
  </header>
);
