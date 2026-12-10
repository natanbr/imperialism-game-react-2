"use client";
import React from "react";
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
 * selects its province on the map; the legend says how the columns read.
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
  return (
    <section id={panelId} role="tabpanel" aria-label={ours ? "Our forces" : subjectName} className={band.band} data-testid={`military-${subject}`}>
      <div className={band.bandMain}>
      <h3 className={band.bandTitle} data-testid="band-title">
        {ours ? "Military: our forces and what we see" : `Military: ${subjectName}, as our scouts see it`}
      </h3>
      <p className={band.militaryTotals} data-testid="military-totals">
        {ours
          ? `Our regiments: ${regiments}. Our squadrons: ${squadrons.length} (${ships} ships).`
          : `${subjectName}: ${rows.length} provinces, ${seen} of them scouted by us.`}
      </p>
      <ul className={band.militaryKey} aria-label="Map key">
        <li>
          <span className={`${band.keySwatch} ${band.columnOurs}`} aria-hidden="true" /> Our regiments
        </li>
        <li>
          <span className={`${band.keySwatch} ${band.columnOthers}`} aria-hidden="true" /> Others&apos; regiments we see
        </li>
        <li>
          <span className={`${band.keySwatch} ${band.columnRange}`} aria-hidden="true" /> Up to: our scouts&apos; range
        </li>
        <li>
          <span className={band.keyUnknown} aria-hidden="true">?</span> Not scouted: no garrison, army or squadron of ours beside it
        </li>
      </ul>
      <table className={band.militaryTable}>
        <thead>
          <tr>
            <th scope="col">Province</th>
            <th scope="col">Ours</th>
            <th scope="col">Others</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} data-testid={`military-row-${p.id}`}>
              <th scope="row">
                <button type="button" className={band.militaryRowButton} aria-pressed={selectedProvince === p.id} onClick={() => select(p.id)}>
                  {p.name}
                  {p.ownerId !== viewer && ours ? ` (${p.ownerName})` : ""}
                </button>
              </th>
              <td>{p.ours || "—"}</td>
              <td>{p.others.kind === "none" ? "—" : othersWords(p.others)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}
