"use client";
import React, { useId, useRef } from "react";
import type { CountryId } from "@/engine";
import { relationColor } from "@/styles/theme";
import { NationFlag } from "../NationFlag";
import { nationMark } from "../nationMark";
import { useGameStore } from "@/store/rootStore";
import { DiplomacyIcon } from "./DiplomacyIcons";
import type { CountryRowView } from "./diplomacyView";
import type { DiplomacyScreen, MapBadge, WorldMapCountry } from "./worldMapView";
import styles from "./Diplomacy.module.css";

/** FR-1102: the order in which a Diplomatic mark wins: the most advanced state first, war above all (owner 2026-12-10). */
const DIPLOMATIC_ORDER: readonly MapBadge["kind"][] = ["war", "empire", "alliance", "pact", "embassy", "consulate"];

/**
 * FR-1102 (roadmap I2): what a flag of the list shows beside it on the chosen screen, toward the country seen: on
 * Diplomatic its most advanced state's picture (war replaces the colour), else the relation swatch; on Relationships the
 * swatch and a grant; on Trade the subsidy and boycott pictures. Information shows none.
 */
export function listMarks(country: WorldMapCountry | undefined, screen: DiplomacyScreen, level: number | undefined): { badges: MapBadge[]; swatch?: number } {
  if (!country || screen === "info" || screen === "military") return { badges: [] };
  // FR-1685: what is only ordered shows on the map and as the order mark, not as a tie in force
  const standing = country.badges.filter((b) => !b.ordered);
  if (screen === "overtures") {
    const top = DIPLOMATIC_ORDER.map((kind) => standing.find((b) => b.kind === kind)).find(Boolean);
    return top ? { badges: [top], swatch: top.kind === "war" ? undefined : level } : { badges: [], swatch: level };
  }
  if (screen === "grants") return { badges: standing.filter((b) => b.kind === "grant"), swatch: level };
  // FR-1684: a total boycott is one mark here, so the country's name keeps its room
  const boycott = standing.find((b) => b.kind === "boycott");
  const colonies = standing.find((b) => b.kind === "colonyBoycott");
  if (!boycott || !colonies) return { badges: standing };
  const total: MapBadge = { ...boycott, icon: "totalBoycott", title: `${boycott.title}. ${colonies.title}` };
  return { badges: standing.filter((b) => b !== colonies).map((b) => (b === boycott ? total : b)) };
}

const Marks: React.FC<{ marks: ReturnType<typeof listMarks> }> = ({ marks }) => (
  <span className={styles.listMarks} data-testid="list-marks">
    {marks.swatch !== undefined && (
      <span className={styles.swatch} aria-hidden="true" data-testid="relation-swatch" style={{ background: relationColor(marks.swatch) }} />
    )}
    {marks.badges.map((b) => (
      <span key={b.kind} className={styles.listMark} title={b.title} data-mark={b.kind}>
        <DiplomacyIcon name={b.icon} size={22} />
        <span className={styles.srOnly}>{b.title}</span>
        {b.text && <span className={styles.listMarkText}>{b.text}</span>}
      </span>
    ))}
  </span>
);

interface CountryTabProps {
  row: CountryRowView;
  marks: ReturnType<typeof listMarks>;
  selected: boolean;
  panelId: string;
  onSelect: () => void;
  tabRef: (el: HTMLButtonElement | null) => void;
  /** FR-1410: with an action picked, what a click here does, or why it cannot go there. */
  armed?: { says: string; refused: boolean };
}

/**
 * One country in the slim list beside the map (FR-237, FR-1074): its relation swatch, flag and name, a marker while orders
 * toward it stand this turn and one while it has an offer to us unanswered (FR-410). Its kind, the relation in words
 * (FR-177, FR-179) and its treaties ("since the start" for the Great Powers' start treaties, FR-240) are the tab's
 * description, read but not drawn: the page shows them.
 */
const CountryTab: React.FC<CountryTabProps> = ({ row, marks, selected, panelId, onSelect, tabRef, armed }) => {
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
      className={`${styles.tab} ${row.kind === "Great Power" ? styles.tabPower : styles.tabMinor} ${selected ? styles.tabSelected : ""} ${armed?.refused ? styles.tabRefused : ""}`}
      title={armed?.says}
      aria-disabled={armed?.refused || undefined}
      data-armed={armed ? (armed.refused ? "refused" : "ok") : undefined}
      onClick={onSelect}
      data-testid={`country-tab-${row.id}`}
      // FR-1102: a Great Power's whole border in its colour; a minor's left edge only, as before (FR-564)
      style={row.kind === "Great Power" ? { borderColor: edge } : { borderLeftColor: edge }}
    >
      <span className={styles.tabTop}>
        <span id={nameId} className={styles.tabName}>
          <NationFlag nationId={row.id} size="large" />
          {row.name}
        </span>
        <Marks marks={marks} />
        {ordered > 0 && (
          <span id={markId} className={styles.orderedMark} data-testid="ordered-mark" title={`This turn: ${row.ordered.map((o) => o.text).join("; ")}`}>
            {`${ordered} `}
            <span className={styles.srOnly}>ordered</span>
          </span>
        )}
        {offered && (
          <span id={offerId} className={styles.offerMark} data-testid="offer-mark" title="An offer to us, not answered yet: End Turn refuses it">
            <DiplomacyIcon name="offer" size={22} />
            <span className={styles.srOnly}>Offer</span>
          </span>
        )}
      </span>
      {/* FR-1074: the kind, the relation in words and the treaties are the tab's description; the page shows them */}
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
  /** FR-1102: our own country, first in the list. */
  us: { id: CountryId; name: string };
  /** The country whose page shows: the selected tab. */
  selectedId: CountryId;
  panelId: string;
  /** `how`: the arrow keys walk the list, which stays open; a click chooses. */
  onSelect: (id: CountryId, how: "click" | "key") => void;
  /** The map's countries, for the marks beside each flag (FR-1102). */
  countries: readonly WorldMapCountry[];
  screen: DiplomacyScreen;
  /** How each country feels about the country whose view the map has (FR-1102's swatch). */
  levels: Readonly<Record<string, number | undefined>>;
  /**
   * FR-1410: an action picked on our side: a click on a country here applies it there, as on the map (it dropped the action
   * and turned the screen to that country); the keys still only move through the list. `reach` as the map's.
   */
  armed?: { name: string; reach: Readonly<Record<string, { refusal?: string; help?: string }>>; apply: (id: CountryId) => void };
}

/**
 * The list of countries (FR-237; FR-1102, roadmap I2), opened from the page's head (FR-1761): our own country first, marked as ours, then the
 * Great Powers in a full border of their colour, then the minor nations, plainer, each part under a small heading. A tab
 * selects the country whose page shows. Arrow Down and Up (wrapping), Home and End move the focus and
 * the selection; only the selected tab is in the Tab order (roving tabindex), so Tab goes from the list to the details.
 */
export const CountryList: React.FC<CountryListProps> = ({ rows, us, selectedId, panelId, onSelect, countries, screen, levels, armed }) => {
  const tabs = useRef(new Map<CountryId, HTMLButtonElement>());
  const ids = [us.id, ...rows.map((r) => r.id)];
  const move = (to: number) => {
    const id = ids[(to + ids.length) % ids.length];
    onSelect(id, "key");
    tabs.current.get(id)?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = ids.indexOf(selectedId);
    const targets: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: ids.length - 1 };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    move(target);
  };
  const ref = (id: CountryId) => (el: HTMLButtonElement | null) => {
    if (el) tabs.current.set(id, el);
    else tabs.current.delete(id);
  };
  const marksOf = (id: string) => (id === selectedId ? { badges: [] } : listMarks(countries.find((c) => c.id === id), screen, levels[id]));
  const powers = rows.filter((r) => r.kind === "Great Power");
  const minors = rows.filter((r) => r.kind !== "Great Power");
  // FR-1686: past a dozen countries the list stands in two columns, so every flag shows without scrolling
  const columns = rows.length > 11 ? 2 : 1;
  const armedAt = (id: CountryId) => {
    if (!armed) return undefined;
    const there = armed.reach[id];
    return { says: `${armed.name}: ${there?.refusal ?? there?.help ?? "click to apply"}`, refused: there?.refusal !== undefined };
  };
  const tab = (row: CountryRowView) => (
    <CountryTab key={row.id} row={row} marks={marksOf(row.id)} selected={row.id === selectedId} panelId={panelId} armed={armedAt(row.id)}
      onSelect={() => (armed ? armed.apply(row.id) : onSelect(row.id, "click"))} tabRef={ref(row.id)} />
  );
  return (
    <div role="tablist" aria-label="Countries" aria-orientation="vertical" data-columns={columns} className={styles.countryList} onKeyDown={onKeyDown}>
      <UsTab us={us} marks={marksOf(us.id)} selected={selectedId === us.id} panelId={panelId} onSelect={() => onSelect(us.id, "click")} tabRef={ref(us.id)} />
      <Part name="Great Powers" count={powers.length} columns={columns}>{powers.map(tab)}</Part>
      <Part name="Minor nations" count={minors.length} columns={columns}>{minors.map(tab)}</Part>
    </div>
  );
};

/** FR-1102, FR-1686: the Great Powers' or the minors' part of the list, its name read but not drawn; filled down each column. */
const Part: React.FC<{ name: string; count: number; columns: number; children: React.ReactNode }> = ({ name, count, columns, children }) =>
  count === 0 ? null : (
    <>
      <span role="presentation" className={styles.srOnly}>{name}</span>
      <div role="presentation" data-part={name} className={styles.listPart} style={{ gridTemplateRows: `repeat(${Math.ceil(count / columns)}, auto)` }}>
        {children}
      </div>
    </>
  );

/** FR-1102: our own country's tab, first and set apart: "us" beside the name, our orders shown while it is selected. */
const UsTab: React.FC<{
  us: { id: CountryId; name: string };
  marks: ReturnType<typeof listMarks>;
  selected: boolean;
  panelId: string;
  onSelect: () => void;
  tabRef: (el: HTMLButtonElement | null) => void;
}> = ({ us, marks, selected, panelId, onSelect, tabRef }) => {
  const nameId = useId();
  const whoId = useId();
  const nations = useGameStore((s) => s.game.nations);
  const minorNations = useGameStore((s) => s.game.minorNations);
  const edge = nationMark({ nations, minorNations }, us.id).colour;
  return (
    <button
      ref={tabRef}
      type="button"
      role="tab"
      aria-selected={selected}
      aria-controls={selected ? panelId : undefined}
      aria-labelledby={nameId}
      aria-describedby={whoId}
      tabIndex={selected ? 0 : -1}
      className={`${styles.tab} ${styles.tabUs} ${selected ? styles.tabSelected : ""}`}
      onClick={onSelect}
      data-testid={`country-tab-${us.id}`}
      style={{ borderColor: edge }}
    >
      <span className={styles.tabTop}>
        <span id={nameId} className={styles.tabName}>
          <NationFlag nationId={us.id} size="large" />
          {us.name}
        </span>
        <span className={styles.usBadge} aria-hidden="true">us</span>
        <Marks marks={marks} />
      </span>
      <span id={whoId} className={styles.srOnly}>Our country</span>
    </button>
  );
};
