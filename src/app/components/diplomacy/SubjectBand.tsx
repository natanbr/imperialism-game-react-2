"use client";
import React, { useId } from "react";
import type { CountryId } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { WarehouseCommodities } from "@/types/Resource";
import { relationColor } from "@/styles/theme";
import { NationFlag } from "../NationFlag";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import { subjectBand } from "./subjectView";
import { screenLabel, type DiplomacyScreen } from "./worldMapView";
import band from "./DiplomacyScreen.module.css";

const Goods: React.FC<{ title: string; goods: readonly string[] }> = ({ title, goods }) =>
  goods.length === 0 ? null : (
    <div role="group" aria-label={title} className={band.exports}>
      <span className={band.label}>{title}:</span>
      {goods.map((good) => (
        <span key={good} role="img" aria-label={commodityName(good)} title={commodityName(good)} data-good={good} className={band.exportGood}>
          <InkPicture src={goodsArt(good as WarehouseCommodities)} alt="" size={40} />
        </span>
      ))}
    </div>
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
          <span className={band.kind}>{`${view.kind}, seen from its side`}</span>
          <button type="button" className={`${band.ourOrders}`} onClick={onOurs} data-testid="our-orders">
            {`Our orders (${ourName})`}
          </button>
        </header>
        {info ?? (
        <div className={band.infoGrid}>
          {view.facts.length > 0 && (
            <dl className={`${band.column} ${band.facts}`}>
              {view.facts.map((f) => (
                <div key={f.term} className={band.fact} data-testid="fact">
                  <dt>{f.term}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {view.parts.map((part) => (
            <div key={part.title} role="group" aria-label={part.title} className={band.column} data-testid="subject-part">
              <span className={band.columnTitle}>{part.title}</span>
              <ul className={band.subjectLines}>
                {part.lines.map((line) => (
                  <li key={line.id} className={band.subjectLine}>
                    {line.level !== undefined && <span className={band.subjectSwatch} aria-hidden="true" style={{ background: relationColor(line.level) }} />}
                    <NationFlag nationId={line.id} />
                    <span>{line.name}</span>
                    <span className={band.small}>{line.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {(view.exports.length > 0 || view.imports.length > 0) && (
            <div className={band.column}>
              <Goods title="Exports" goods={view.exports} />
              <Goods title="Imports" goods={view.imports} />
            </div>
          )}
          {empty && <p className={band.small}>Nothing to show on this screen.</p>}
        </div>
        )}
      </div>
    </section>
  );
};
