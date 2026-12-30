"use client";
import React, { useId } from "react";
import type { CountryId } from "@/engine";
import type { GameState } from "@/types/GameState";
import { relationColor } from "@/styles/theme";
import { NationFlag } from "../NationFlag";
import { Fact, Goods } from "./CountryDetails";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { subjectBand, type SubjectPart } from "./subjectView";
import { screenLabel, type DiplomacyScreen } from "./worldMapView";
import band from "./DiplomacyScreen.module.css";

/**
 * FR-1684: the parts of a country's side as pictures: the part's picture (its title read, and the tooltip), then each
 * country's flag and name, with a figure where the picture does not say it all ("$1,000", "25%").
 */
export const SubjectParts: React.FC<{ parts: readonly SubjectPart[] }> = ({ parts }) => (
  <>
    {parts.map((part) => (
      <div key={part.title} role="group" aria-label={part.title} className={band.part} data-testid="subject-part">
        {part.icon && (
          <span className={band.picture} title={part.title}>
            <DiplomacyIcon name={part.icon} size={36} />
          </span>
        )}
        <span className={band.srOnly}>{part.title}</span>
        <ul className={band.subjectLines}>
          {part.lines.map((line) => (
            <li key={line.id} className={band.subjectLine} title={`${line.name}: ${line.text}`}>
              {line.level !== undefined && <span className={band.subjectSwatch} aria-hidden="true" style={{ background: relationColor(line.level) }} />}
              {line.icon && <DiplomacyIcon name={line.icon} size={30} />}
              <NationFlag nationId={line.id} />
              <span>{line.name}</span>
              {line.figure && <span className={band.figure} aria-hidden="true" data-figure={line.figure} />}
              <span className={band.srOnly}>{line.text}</span>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </>
);

interface Props {
  state: GameState;
  viewer: CountryId;
  subject: CountryId;
  screen: DiplomacyScreen;
  panelId: string;
  /** Back to our own side, where our orders are. */
  onOurs: () => void;
  ourName: string;
  /** FR-1107: on the Information screen, the country's own band (FR-1070) in place of the short facts. */
  info?: React.ReactNode;
}

/**
 * FR-1103 (roadmap I1, I3): another country's side, read only: "<screen>: <name>" and what it holds on that screen
 * (Information: provinces and military; Diplomatic: its wars, allies, pacts, colonies and offices; Relationships: its
 * relations and the grants it pays; Trade: its subsidies, boycotts, and a minor's exports and imports). No order can be
 * given here: one button goes back to our own country, where our orders are (owner 2026-12-10).
 */
export const SubjectBand: React.FC<Props> = ({ state, viewer, subject, screen, panelId, onOurs, ourName, info }) => {
  const nameId = useId();
  const view = subjectBand(state, viewer, subject, screen);
  const empty = view.facts.length === 0 && view.parts.length === 0 && view.exports.length === 0 && view.imports.length === 0;
  return (
    <section id={panelId} role="tabpanel" aria-labelledby={nameId} className={band.band} data-testid={`subject-${subject}`}>
      <div className={band.bandMain}>
        <header className={band.bandHeader}>
          <h3 className={band.bandTitle} data-testid="band-title">
            <NationFlag nationId={subject} size="large" />
            {`${screenLabel(screen)}: `}
            <span id={nameId}>{view.name}</span>
          </h3>
          <span className={band.srOnly}>{`${view.kind}, seen from its side`}</span>
          <button type="button" className={`${band.ourOrders}`} onClick={onOurs} title={`Our orders (${ourName})`} data-testid="our-orders">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M10 5 L4 11 L10 17 M4.5 11 H15 A5 5 0 0 1 15 21 H11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <NationFlag nationId={viewer} size="large" />
            <span className={band.srOnly}>{`Our orders (${ourName})`}</span>
          </button>
        </header>
        {info ?? (
        <div className={band.parts}>
          {view.facts.length > 0 && (
            <dl className={band.facts}>
              {view.facts.map((f) => (
                <Fact key={f.term} {...f} />
              ))}
            </dl>
          )}
          <Goods title="Exports" icon="exports" goods={view.exports} />
          <Goods title="Imports" icon="imports" goods={view.imports} />
          <SubjectParts parts={view.parts} />
          {empty && <p className={band.small}>Nothing here.</p>}
        </div>
        )}
      </div>
    </section>
  );
};
