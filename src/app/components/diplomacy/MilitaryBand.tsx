"use client";
import React from "react";
import { NationFlag } from "../NationFlag";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { othersWords, type MilitaryMapView } from "./militaryMapView";
import band from "./DiplomacyScreen.module.css";

interface Props {
  view: MilitaryMapView;
  viewer: string;
  /** The country whose provinces the list holds (FR-1101's subject). */
  subject: string;
  subjectName: string;
  panelId: string;
  selectedProvince?: string;
  select: (provinceId: string) => void;
}

/**
 * FR-1104 to FR-1106: the band under the Military map. Always what we know, whichever country is selected: on our side our
 * provinces, wherever our regiments stand and wherever we see others', on another country's side its provinces with what our scouts see. Each row
 * selects its province on the map; the legend says how the columns read. FR-1687: in pictures and numbers, the words read
 * and in the tooltips.
 */
export function MilitaryBand({ view, viewer, subject, subjectName, panelId, selectedProvince, select }: Props) {
  const ours = subject === viewer;
  const scouted = (p: (typeof view.provinces)[number]) => p.others.kind === "exact" || p.others.kind === "estimate";
  // Our side: our land, wherever our regiments stand, and every province where we see others' regiments
  const rows = view.provinces.filter((p) => (ours ? p.ownerId === viewer || p.ours > 0 || scouted(p) : p.ownerId === subject));
  const regiments = view.provinces.reduce((n, p) => n + p.ours, 0);
  const squadrons = view.ships.filter((s) => s.own);
  const ships = squadrons.reduce((n, s) => n + s.ships, 0);
  const seen = rows.filter(scouted).length;
  const totals = ours
    ? `Our regiments: ${regiments}. Our squadrons: ${squadrons.length} (${ships} ships).`
    : `${subjectName}: ${rows.length} provinces, ${seen} of them scouted by us.`;
  return (
    <section id={panelId} role="tabpanel" aria-label={ours ? "Our forces" : subjectName} className={band.band} data-testid={`military-${subject}`}>
      <div className={band.bandMain}>
        <header className={band.bandHeader}>
          <h3 className={band.bandTitle} data-testid="band-title">
            {!ours && <NationFlag nationId={subject} size="large" />}
            {ours ? "Military" : `Military: ${subjectName}`}
            <span className={band.srOnly}>{ours ? ": our forces and what we see" : ", as our scouts see it"}</span>
          </h3>
          <p className={band.militaryTotals} title={totals}>
            <span aria-hidden="true" className={band.pictures}>
              {ours ? (
                <>
                  <DiplomacyIcon name="regiments" size={28} />
                  <span className={band.figure} data-figure={regiments} />
                  <DiplomacyIcon name="ship" size={30} />
                  <span className={band.figure} data-figure={ships} />
                </>
              ) : (
                <>
                  <DiplomacyIcon name="province" size={28} />
                  <span className={band.figure} data-figure={rows.length} />
                </>
              )}
            </span>
            <span className={band.srOnly} data-testid="military-totals">
              {totals}
            </span>
          </p>
          <ul className={band.militaryKey} aria-label="Map key">
            <li title="Our regiments">
              <span className={`${band.keySwatch} ${band.columnOurs}`} aria-hidden="true" /> Ours
            </li>
            <li title="Others' regiments we see">
              <span className={`${band.keySwatch} ${band.columnOthers}`} aria-hidden="true" /> Seen
            </li>
            <li title="Up to: our scouts' range">
              <span className={`${band.keySwatch} ${band.columnRange}`} aria-hidden="true" /> Up to
            </li>
            <li title="Not scouted: no garrison, army or squadron of ours beside it">
              <span className={`${band.keySwatch} ${band.keyFog}`} aria-hidden="true" /> Not scouted
            </li>
          </ul>
        </header>
        <ul className={band.militaryList} aria-label="Provinces">
          {rows.map((p) => {
            // The owner's flag stands for its name before the province's ("Testland Ashford")
            const own = p.name.startsWith(`${p.ownerName} `) ? p.name.slice(p.ownerName.length + 1) : p.name;
            const seen = p.others.kind === "exact" ? String(p.others.count) : p.others.kind === "estimate" ? (p.others.low === p.others.high ? String(p.others.low) : `${p.others.low}-${p.others.high}`) : undefined;
            return (
              <li key={p.id} data-testid={`military-row-${p.id}`}>
                <button type="button" className={band.militaryRowButton} aria-pressed={selectedProvince === p.id} title={p.label} onClick={() => select(p.id)}>
                  {ours && <NationFlag nationId={p.ownerId} />}
                  <span className={band.militaryPlace}>
                    {own !== p.name && <span className={band.srOnly}>{`${p.ownerName} `}</span>}
                    {own}
                  </span>
                  {p.ours > 0 && <span className={`${band.count} ${band.countOurs}`} data-figure={p.ours} aria-hidden="true" />}
                  {seen && <span className={`${band.count} ${band.countOthers}`} data-figure={seen} aria-hidden="true" />}
                </button>
                <span className={band.srOnly}>{`${p.ours} ours, ${p.others.kind === "none" ? "no others" : othersWords(p.others)}`}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
