"use client";
import React from "react";
import { NationFlag } from "../NationFlag";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { othersWords, type MilitaryMapView } from "./militaryMapView";
import map from "./DiplomacyScreen.module.css";
import page from "./CountryPage.module.css";

interface Props {
  view: MilitaryMapView;
  viewer: string;
  /** The country whose provinces the list holds. */
  subject: string;
  subjectName: string;
  selectedProvince?: string;
  select: (provinceId: string) => void;
}

/**
 * FR-1104 to FR-1106, FR-1767: the page beside the Military map. On our side our forces, and every province where our regiments
 * stand or we see others'; for another country its provinces with what our scouts see. Each row selects its province on the map.
 */
export const MilitaryPage: React.FC<Props> = ({ view, viewer, subject, subjectName, selectedProvince, select }) => {
  const ours = subject === viewer;
  const scouted = (p: (typeof view.provinces)[number]) => p.others.kind === "exact" || p.others.kind === "estimate";
  const rows = view.provinces.filter((p) => (ours ? p.ownerId === viewer || p.ours > 0 || scouted(p) : p.ownerId === subject));
  const regiments = view.provinces.reduce((n, p) => n + p.ours, 0);
  const squadrons = view.ships.filter((s) => s.ownerId === subject);
  const ships = squadrons.reduce((n, s) => n + s.ships, 0);
  const totals = ours
    ? `Our regiments: ${regiments}. Our squadrons: ${squadrons.length} (${ships} ships).`
    : `${subjectName}: ${rows.length} provinces, ${rows.filter(scouted).length} of them scouted by us. Warships in sight: ${ships}.`;
  return (
    <>
      <p className={page.row} title={totals}>
        <DiplomacyIcon name={ours ? "regiments" : "province"} size={38} />
        <span aria-hidden="true">{ours ? "Regiments" : "Provinces"}</span> <strong aria-hidden="true">{ours ? regiments : rows.length}</strong>
        <DiplomacyIcon name="ship" size={42} />
        <span aria-hidden="true">Warships</span> <strong aria-hidden="true">{ships}</strong>
        <span className={page.srOnly} data-testid="military-totals">
          {totals}
        </span>
      </p>
      <ul className={page.militaryKey} aria-label="Map key">
        <li title="Our regiments and warships">
          <span className={`${map.keySwatch} ${map.columnOurs}`} aria-hidden="true" /> Ours
        </li>
        <li title="Others' regiments and warships we see">
          <span className={`${map.keySwatch} ${map.columnOthers}`} aria-hidden="true" /> Others, seen
        </li>
        <li title="Up to: our scouts' range">
          <span className={`${map.keySwatch} ${map.columnRange}`} aria-hidden="true" /> Up to
        </li>
        <li title="Not scouted: no garrison, army or squadron of ours beside it">
          <span className={`${map.keySwatch} ${map.keyFog}`} aria-hidden="true" /> Not scouted
        </li>
      </ul>
      <ul className={page.provinces} aria-label="Provinces">
        {rows.map((p) => {
          const seen = p.others.kind === "exact" ? String(p.others.count) : p.others.kind === "estimate" ? (p.others.low === p.others.high ? String(p.others.low) : `${p.others.low}-${p.others.high}`) : undefined;
          return (
            <li key={p.id} data-testid={`military-row-${p.id}`}>
              <button type="button" aria-pressed={selectedProvince === p.id} title={p.label} onClick={() => select(p.id)}>
                <NationFlag nationId={p.ownerId} />
                <span className={page.place}>{p.name}</span>
                {p.ours > 0 && <span className={`${page.count} ${page.countOurs}`} data-figure={p.ours} aria-hidden="true" />}
                {seen && <span className={`${page.count} ${page.countOthers}`} data-figure={seen} aria-hidden="true" />}
                {p.others.kind === "unknown" && p.ours === 0 && <span className={page.muted} aria-hidden="true">?</span>}
              </button>
              <span className={page.srOnly}>{`${p.ours} ours, ${p.others.kind === "none" ? "no others" : othersWords(p.others)}`}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
};
