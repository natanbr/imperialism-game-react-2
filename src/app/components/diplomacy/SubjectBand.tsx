"use client";
import React from "react";
import type { CountryId } from "@/engine";
import type { GameState } from "@/types/GameState";
import { relationColor } from "@/styles/theme";
import { NationFlag } from "../NationFlag";
import { Goods } from "./CountryDetails";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { subjectBand, type SubjectPart } from "./subjectView";
import type { DiplomacyScreen } from "./worldMapView";
import page from "./CountryPage.module.css";

/** FR-1684: the parts of a country's side: each part's picture and title, then its countries with flag, name and figure. */
export const SubjectParts: React.FC<{ parts: readonly SubjectPart[] }> = ({ parts }) => (
  <>
    {parts.map((part) => (
      <div key={part.title} role="group" aria-label={part.title} className={page.part} data-testid="subject-part">
        <h4 className={page.partTitle}>
          {part.icon && <DiplomacyIcon name={part.icon} size={28} />}
          {part.title}
        </h4>
        <ul className={page.partLines}>
          {part.lines.map((line) => (
            <li key={line.id} title={`${line.name}: ${line.text}`}>
              {line.level !== undefined && <span className={page.swatch} aria-hidden="true" style={{ background: relationColor(line.level) }} />}
              {line.icon && <DiplomacyIcon name={line.icon} size={24} />}
              <NationFlag nationId={line.id} />
              {line.name}
              {line.figure && <strong aria-hidden="true">{line.figure}</strong>}
              <span className={page.srOnly}>{line.text}</span>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </>
);

/**
 * FR-1103 (roadmap I1, I3; owner 2026-12-10 "it should show the views from that country point of view"), FR-1761: what another
 * country holds on the screen, read only: its treaties, its relations and the grants it pays, or its subsidies and boycotts.
 */
export const SubjectBand: React.FC<{ state: GameState; viewer: CountryId; subject: CountryId; screen: DiplomacyScreen }> = ({ state, viewer, subject, screen }) => {
  const view = subjectBand(state, viewer, subject, screen);
  if (view.parts.length === 0 && view.exports.length === 0 && view.imports.length === 0) return <p className={page.muted}>Nothing here.</p>;
  return (
    <>
      <Goods title="Sells" icon="exports" goods={view.exports} />
      <Goods title="Buys" icon="imports" goods={view.imports} />
      <SubjectParts parts={view.parts} />
    </>
  );
};
