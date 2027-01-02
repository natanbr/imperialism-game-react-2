"use client";
import React from "react";
import { REGIMENTS, regimentCountText } from "@/definisions/regiments";
import { strengthText } from "../army/attackView";
import { RegimentPicture } from "../art/ArtPicture";
import { NationFlag } from "../NationFlag";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { othersWords, type ForceView, type MilitaryMapView, type ProvincePower } from "./militaryMapView";
import map from "./DiplomacyScreen.module.css";
import page from "./CountryPage.module.css";

interface Props {
  view: MilitaryMapView;
  viewer: string;
  /** The country whose provinces the list holds. */
  subject: string;
  subjectName: string;
  selectedProvince?: string;
  /** FR-1691: the selected province's forces. */
  power?: ProvincePower;
  select: (provinceId: string) => void;
}

const POWER_MEANS = "Firepower of its regiments, added up; a hurt regiment counts less";

const unseenText = ({ low, high }: { low: number; high: number }) => `${low === high ? low : `${low}-${high}`} not made out`;

/** FR-1691: one side's power as a large figure, its regiments by kind beside it. */
const Force: React.FC<{ force: ForceView; side: "ours" | "others" }> = ({ force, side }) => {
  const least = force.unseen ? "+" : "";
  const known = force.regiments.length > 0;
  return (
    <div className={page.force} data-testid={`power-${side}`}>
      <p className={page.power} title={force.unseen ? `${POWER_MEANS}. At least this: our scouts do not make out every regiment` : POWER_MEANS}>
        <strong className={side === "ours" ? page.countOurs : page.countOthers}>{known ? `${strengthText(force.power)}${least}` : "?"}</strong>
        <span>{side === "ours" ? "our power" : "their power"}</span>
      </p>
      <ul>
        {force.regiments.map((r) => (
          <li key={r.type} title={REGIMENTS[r.type].name}>
            <RegimentPicture type={r.type} size={30} /> {regimentCountText(r.type, r.count)}
          </li>
        ))}
        {force.unseen && <li className={page.muted}>{unseenText(force.unseen)}</li>}
      </ul>
    </div>
  );
};

/** FR-1691: the province picked on the map or in the list. */
const PowerCard: React.FC<{ power: ProvincePower }> = ({ power }) => (
  <section className={page.powerCard} aria-label={`${power.name}: military power`} data-testid="province-power">
    <h4>
      <NationFlag nationId={power.ownerId} /> {power.name}
    </h4>
    {power.ours && <Force force={power.ours} side="ours" />}
    {power.others && <Force force={power.others} side="others" />}
    {power.unscouted && <p className={page.muted}>Not scouted: no garrison, army or squadron of ours beside it.</p>}
    {!power.ours && !power.others && !power.unscouted && <p className={page.muted}>No regiments here.</p>}
  </section>
);

/**
 * FR-1104 to FR-1106, FR-1767: the page beside the Military map. On our side our forces, and every province where our regiments
 * stand or we see others'; for another country its provinces with what our scouts see. Each row selects its province on the map.
 */
export const MilitaryPage: React.FC<Props> = ({ view, viewer, subject, subjectName, selectedProvince, power, select }) => {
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
      {power ? <PowerCard power={power} /> : <p className={page.muted}>Click a province to see its military power.</p>}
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
