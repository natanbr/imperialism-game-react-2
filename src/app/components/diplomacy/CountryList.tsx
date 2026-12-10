"use client";
import React, { useId, useRef } from "react";
import type { CountryId } from "@/engine";
import { relationColor } from "@/styles/theme";
import { NationFlag } from "../NationFlag";
import { nationMark } from "../nationMark";
import { useGameStore } from "@/store/rootStore";
import type { CountryRowView } from "./diplomacyView";
import styles from "./Diplomacy.module.css";

interface CountryTabProps {
  row: CountryRowView;
  selected: boolean;
  panelId: string;
  onSelect: () => void;
  tabRef: (el: HTMLButtonElement | null) => void;
}

/**
 * One country in the slim list beside the map (FR-237, FR-1074): its relation swatch, flag and name, a marker while orders
 * toward it stand this turn and one while it has an offer to us unanswered (FR-410). Its kind, the relation in words
 * (FR-177, FR-179) and its treaties ("since the start" for the Great Powers' start treaties, FR-240) are the tab's
 * description, read but not drawn: the band under the map shows them.
 */
const CountryTab: React.FC<CountryTabProps> = ({ row, selected, panelId, onSelect, tabRef }) => {
  const nameId = useId();
  const infoId = useId();
  const markId = useId();
  const offerId = useId();
  const ordered = row.ordered.length;
  const offered = row.offers.length > 0;
  const describedBy = [infoId, ordered > 0 && markId, offered && offerId].filter(Boolean).join(" ");
  // FR-564: the card's left edge in the country's colour, as its flag
  const nations = useGameStore((s) => s.game.nations);
  const minorNations = useGameStore((s) => s.game.minorNations);
  const edge = nationMark({ nations, minorNations }, row.id).colour;
  return (
    <button
      ref={tabRef}
      type="button"
      role="tab"
      aria-selected={selected}
      aria-controls={selected ? panelId : undefined}
      aria-labelledby={nameId}
      aria-describedby={describedBy}
      tabIndex={selected ? 0 : -1}
      className={`${styles.tab} ${selected ? styles.tabSelected : ""}`}
      onClick={onSelect}
      data-testid={`country-tab-${row.id}`}
      style={{ borderLeftColor: edge }}
    >
      <span className={styles.tabTop}>
        {row.level !== undefined && (
          <span className={styles.swatch} aria-hidden="true" data-testid="relation-swatch" style={{ background: relationColor(row.level) }} />
        )}
        <span id={nameId} className={styles.tabName}>
          <NationFlag nationId={row.id} size="large" />
          {row.name}
        </span>
        {ordered > 0 && (
          <span id={markId} className={styles.orderedMark} data-testid="ordered-mark" title="Orders toward this country this turn">
            {`${ordered} ordered`}
          </span>
        )}
        {offered && (
          <span id={offerId} className={styles.offerMark} data-testid="offer-mark" title="An offer to us, not answered yet: End Turn refuses it">
            Offer
          </span>
        )}
      </span>
      {/* FR-1074: the kind, the relation in words and the treaties are the tab's description; the band shows them */}
      <span id={infoId} className={styles.srOnly}>
        <span data-testid="country-kind">{row.kind}</span>
        {", "}
        <span data-testid="relation">{row.relationText}</span>
        {", "}
        {row.treaties.length === 0 ? (
          <span data-testid="treaty">No treaties</span>
        ) : (
          row.treaties.map((t, i) => (
            <React.Fragment key={t.text}>
              {i > 0 && ", "}
              <span data-testid="treaty">
                {t.text}
                {t.note && ` ${t.note}`}
              </span>
            </React.Fragment>
          ))
        )}
      </span>
    </button>
  );
};

interface CountryListProps {
  rows: readonly CountryRowView[];
  selectedId: CountryId;
  panelId: string;
  onSelect: (id: CountryId) => void;
}

/**
 * The left pane of the Diplomacy screen (FR-237): every other country as a tab of a vertical list named "Countries".
 * Arrow Down and Up (wrapping), Home and End move the focus and the selection; only the selected tab is in the Tab
 * order (roving tabindex), so Tab goes from the list to the details.
 */
export const CountryList: React.FC<CountryListProps> = ({ rows, selectedId, panelId, onSelect }) => {
  const tabs = useRef(new Map<CountryId, HTMLButtonElement>());
  const move = (to: number) => {
    const row = rows[(to + rows.length) % rows.length];
    onSelect(row.id);
    tabs.current.get(row.id)?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = rows.findIndex((r) => r.id === selectedId);
    const targets: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    move(target);
  };
  return (
    <div role="tablist" aria-label="Countries" aria-orientation="vertical" className={styles.countryList} onKeyDown={onKeyDown}>
      {rows.map((row) => (
        <CountryTab
          key={row.id}
          row={row}
          selected={row.id === selectedId}
          panelId={panelId}
          onSelect={() => onSelect(row.id)}
          tabRef={(el) => {
            if (el) tabs.current.set(row.id, el);
            else tabs.current.delete(row.id);
          }}
        />
      ))}
    </div>
  );
};
