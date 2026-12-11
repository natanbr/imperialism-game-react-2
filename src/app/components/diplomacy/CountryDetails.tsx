"use client";
import React, { useEffect, useId, useRef } from "react";
import type { Order, ValidationResult } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { RankRecord } from "@/store/rankHistory";
import { relationColor } from "@/styles/theme";
import { reasonLines, type ControlView, type CountryRowView, type GrantAsk, type OfferView } from "./diplomacyView";
import { useEscapeFirst } from "../Modal";
import styles from "./Diplomacy.module.css";
import band from "./DiplomacyScreen.module.css";
import { NationFlag } from "../NationFlag";
import { InkPicture } from "../art/ArtPicture";
import { DIPLOMACY_ART, goodsArt } from "../art/inkArt";
import { commodityName } from "../gameText";
import type { WarehouseCommodities } from "@/types/Resource";
import { countryInfo, mapKey, type TradeEffect } from "./worldMapView";
import { settledIndustryPlacing } from "../market/diplomaticMapView";

type Submit = (order: Order) => ValidationResult;

/**
 * The refusals of one control group, each once, under the group (FR-237): "Embassy: we need a consulate there first".
 * Returns the lines and, per refusal text, the id of its line: the disabled controls' description.
 */
function useReasons(controls: readonly (ControlView | undefined)[]) {
  const base = useId();
  const lines = reasonLines(controls);
  const idOf = (control: ControlView | undefined): string | undefined => {
    const i = control?.refusal === undefined ? -1 : lines.findIndex((l) => l.reason === control.refusal);
    return i === -1 ? undefined : `${base}-reason-${i}`;
  };
  const list =
    lines.length === 0 ? null : (
      <ul className={styles.reasons}>
        {lines.map((line, i) => (
          <li key={line.reason} data-testid="reason">
            <span className={styles.reasonNames}>{`${line.names.join(", ")}:`}</span> <span id={`${base}-reason-${i}`}>{line.reason}</span>
          </li>
        ))}
      </ul>
    );
  return { idOf, list };
}

interface ControlButtonProps {
  control: ControlView;
  submitOrder: Submit;
  /** The id of the line that gives its refusal (its description while it is disabled). */
  reasonId?: string;
  className?: string;
  /** Overrides the click (Declare war asks first). */
  onClick?: () => void;
  expanded?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/** The picture of an order's button (FR-666): an overture's, the grant's or the trade policy's; none for the others. */
const orderArt = (order: Order): string | undefined => {
  if (order.kind === "proposeOverture") return DIPLOMACY_ART[order.overture];
  if (order.kind === "giveGrant") return DIPLOMACY_ART.grant;
  if (order.kind === "setTradePolicy") return DIPLOMACY_ART.subsidy;
  return undefined;
};

/** A button for one order (FR-178): disabled when validateOrder would refuse it, its refusal as its description. */
const ControlButton: React.FC<ControlButtonProps> = ({ control, submitOrder, reasonId, className, onClick, expanded, buttonRef }) => (
  <button
    ref={buttonRef}
    className={`${styles.button} ${className ?? ""}`}
    disabled={control.refusal !== undefined}
    aria-describedby={control.refusal ? reasonId : undefined}
    aria-expanded={expanded}
    onClick={onClick ?? (() => submitOrder(control.order))}
  >
    <ControlArt order={control.order} />
    {control.label}
  </button>
);

const ControlArt: React.FC<{ order: Order }> = ({ order }) => {
  const src = orderArt(order);
  return src ? <InkPicture src={src} alt="" inline /> : null;
};

interface ConfirmWarProps {
  name: string;
  /** The treaty the war breaks; the question then says that relations with every other country get worse (FR-168). */
  breaks?: "pact" | "alliance";
  /** A minor nation: the question says that relations with every other minor nation get worse (FR-168, FR-238). */
  onMinor: boolean;
  onDeclare: () => void;
  onKeepPeace: () => void;
}

/** "Declare war on Arvelia? The war starts next turn." asked in place, like New game (FR-178, FR-109). */
export const ConfirmWar: React.FC<ConfirmWarProps> = ({ name, breaks, onMinor, onDeclare, onKeepPeace }) => {
  const panel = useRef<HTMLDivElement>(null);
  const questionId = useId();
  const costId = useId();
  const minorsId = useId();
  useEffect(() => {
    panel.current?.focus();
  }, []);
  // While the question is shown, Escape anywhere in the dialog keeps the peace instead of closing the dialog (FR-236)
  useEscapeFirst(onKeepPeace);
  const describedBy = [questionId, breaks && costId, onMinor && minorsId].filter(Boolean).join(" ");
  return (
    <div ref={panel} tabIndex={-1} className={styles.confirm} role="group" aria-label={`Confirm war on ${name}`} aria-describedby={describedBy}>
      <p id={questionId} data-testid="war-question">{`Declare war on ${name}? The war starts next turn.`}</p>
      {breaks && (
        <p id={costId} className={styles.warCost} data-testid="war-cost">
          {`This breaks our ${breaks} with ${name}: relations with every other country get worse.`}
        </p>
      )}
      {onMinor && (
        <p id={minorsId} className={styles.warCost} data-testid="war-minors">
          A war on a minor nation also lowers our relations with every other minor nation, by half a level each.
        </p>
      )}
      <button className={`${styles.button} ${styles.warButton}`} onClick={onDeclare}>
        Declare war
      </button>
      <button className={styles.button} onClick={onKeepPeace}>
        Keep the peace
      </button>
    </div>
  );
};

interface ConfirmGrantProps {
  name: string;
  ask: GrantAsk;
  onGive: () => void;
  onKeep: () => void;
}

/**
 * FR-422: "Give $10,000 to Arvelia? The treasury will hold $40,000 after it." asked in place, like the war question, with
 * FR-393's upkeep warning when the cash left would be short; Escape anywhere in the dialog keeps the money.
 */
export const ConfirmGrant: React.FC<ConfirmGrantProps> = ({ name, ask, onGive, onKeep }) => {
  const panel = useRef<HTMLDivElement>(null);
  const questionId = useId();
  const upkeepId = useId();
  useEffect(() => {
    panel.current?.focus();
  }, []);
  useEscapeFirst(onKeep);
  return (
    <div
      ref={panel}
      tabIndex={-1}
      className={`${styles.confirm} ${styles.confirmGrant}`}
      role="group"
      aria-label={`Confirm grant to ${name}`}
      aria-describedby={ask.upkeep ? `${questionId} ${upkeepId}` : questionId}
    >
      <p id={questionId} data-testid="grant-question">
        {ask.question}
      </p>
      {ask.upkeep && (
        <p id={upkeepId} className={styles.warCost} data-testid="grant-upkeep">
          {ask.upkeep}
        </p>
      )}
      <button className={`${styles.button} ${styles.offerAccept}`} onClick={onGive}>
        {ask.confirm}
      </button>
      <button className={styles.button} onClick={onKeep}>
        Keep the money
      </button>
    </div>
  );
};

interface FormProps {
  row: CountryRowView;
  state: GameState;
  nationId: string;
  submitOrder: Submit;
}

/** The padlock of a grant given each turn (FR-1072, the original's locked grant): drawn, the pack has none. */
export const Padlock: React.FC = () => (
  <svg className={band.tileBadge} width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false" data-art="padlock">
    <path d="M6.5 10 V7 a4.5 4.5 0 0 1 9 0 V10" fill="none" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.2" />
    <rect x="3.5" y="9.5" width="15" height="11" rx="2" style={{ fill: "var(--chrome-brass)", stroke: "var(--color-ink)" }} strokeWidth="1.4" />
    <circle cx="11" cy="15" r="1.7" style={{ fill: "var(--color-ink)" }} />
  </svg>
);

/** A small mark over a boycott picture (FR-1073): a colony flag, or the red ring of a total boycott; drawn stand-ins. */
export const BoycottMark: React.FC<{ kind: "colony" | "total" }> = ({ kind }) =>
  kind === "colony" ? (
    <InkPicture src={DIPLOMACY_ART.empire} alt="" size={24} className={band.tileBadge} />
  ) : (
    <svg className={band.tileRing} viewBox="0 0 48 48" aria-hidden="true" focusable="false" data-art="total-boycott">
      <circle cx="24" cy="24" r="21" fill="none" style={{ stroke: "var(--color-bad)" }} strokeWidth="3.5" />
    </svg>
  );

const Status: React.FC<{ row: CountryRowView }> = ({ row }) => (
  <>
    <p className={band.relation} data-testid="band-relation">
      {row.level !== undefined && <span className={styles.swatch} aria-hidden="true" style={{ background: relationColor(row.level) }} />}
      {row.relationText}
    </p>
    <p className={styles.treaties}>
      {row.treaties.length === 0 ? (
        <span className={styles.treatyNone} data-testid="treaty">
          No treaties
        </span>
      ) : (
        row.treaties.map((t) => (
          <span key={t.text} className={`${styles.treaty} ${t.war ? styles.treatyWar : ""}`} title={t.title} data-testid="treaty">
            {t.text}
            {t.note && <span className={styles.treatyNote}>{` ${t.note}`}</span>}
          </span>
        ))
      )}
    </p>
  </>
);

/** A minor's major exports as goods pictures (FR-1070, the original's 10). */
const Exports: React.FC<{ goods: readonly string[] }> = ({ goods }) =>
  goods.length === 0 ? null : (
    <div role="group" aria-label="Major exports" className={band.exports}>
      <span className={band.label}>Major exports:</span>
      {goods.map((good) => (
        <span key={good} role="img" aria-label={commodityName(good)} title={commodityName(good)} data-good={good} className={band.exportGood}>
          <InkPicture src={goodsArt(good as WarehouseCommodities)} alt="" size={40} />
        </span>
      ))}
    </div>
  );

const EFFECT_ART: Record<TradeEffect["kind"], string | undefined> = {
  subsidy: DIPLOMACY_ART.subsidy,
  boycott: DIPLOMACY_ART.boycott,
  colonyBoycott: DIPLOMACY_ART.boycott,
  theyBoycott: DIPLOMACY_ART.boycott,
  grant: DIPLOMACY_ART.grant,
  favoured: undefined,
};

/**
 * FR-1070: the Information screen's band. A Great Power's Industry fact adds FR-651's settled placing ("capacity 9, 1st of
 * 2") once a turn is ranked; in the same line, so the band keeps its height.
 */
export const InfoBand: React.FC<FormProps & { history?: readonly RankRecord[]; abroad?: React.ReactNode }> = ({ row, state, nationId, history, abroad }) => {
  const info = countryInfo(state, nationId, row);
  const strengthId = useId();
  const statusId = useId();
  const tradeId = useId();
  const placing = row.kind === "Great Power" ? settledIndustryPlacing(state, history, row.id) : undefined;
  const strength = row.strength.map((f) => (placing && f.term === "Industry" ? { ...f, value: `${f.value}, ${placing}` } : f));
  const facts = info.military ? [strength[0], { term: "Military", value: info.military }, ...strength.slice(1)] : strength;
  return (
    <>
      <div className={band.infoGrid}>
        <div role="group" aria-labelledby={strengthId} className={band.column}>
          <span id={strengthId} className={band.srOnly}>
            Strength
          </span>
          <dl className={band.facts}>
            {facts.map((fact) => (
              <div key={fact.term} className={band.fact} data-testid="fact">
                <dt>{fact.term}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div role="group" aria-labelledby={statusId} className={band.column}>
          <span id={statusId} className={band.columnTitle}>
            Diplomatic status
          </span>
          <Status row={row} />
          {row.vote && (
            <p className={band.small} data-testid="council-vote">
              {row.vote}
            </p>
          )}
        </div>
        <div role="group" aria-labelledby={tradeId} className={band.column}>
          <span id={tradeId} className={band.columnTitle}>{`${row.name}: Trade policies`}</span>
          <Exports goods={info.exports} />
          {info.effects.length === 0 ? (
            <p className={band.small}>No subsidy, boycott or grant.</p>
          ) : (
            <ul className={band.effects}>
              {info.effects.map((effect) => (
                <li key={effect.kind} data-testid="effect" className={band.effect}>
                  {EFFECT_ART[effect.kind] && <InkPicture src={EFFECT_ART[effect.kind]!} alt="" size={24} />}
                  {effect.nationId && <NationFlag nationId={effect.nationId} />}
                  {effect.text}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div role="group" aria-label="Map key" className={`${band.column} ${band.key}`}>
          <span className={band.columnTitle} aria-hidden="true">
            Map key
          </span>
          {mapKey(state).map((item) => (
            <span key={item.name} className={band.keyItem} data-testid="key-item">
              <span className={band.keySwatch} style={{ background: item.fill }} aria-hidden="true" />
              {item.name}
            </span>
          ))}
        </div>
      </div>
      {abroad}
    </>
  );
};

/** An unanswered offer from the country (FR-410): its line, what accepting does (FR-411), Accept and Reject. */
export const OfferBlock: React.FC<{ offer: OfferView; submitOrder: Submit }> = ({ offer, submitOrder }) => {
  const titleId = useId();
  const reasons = useReasons([offer.accept, offer.reject]);
  return (
    <div className={`${styles.block} ${styles.offerBlock}`} role="group" aria-labelledby={titleId} data-testid="offer">
      <span id={titleId} className={styles.blockTitle}>
        Offer
      </span>
      <p className={styles.offerLine} data-testid="offer-line">
        {offer.text}
      </p>
      <p className={styles.offerEffect} data-testid="offer-effect">
        {offer.effect}
      </p>
      <div className={styles.overtures}>
        <ControlButton control={offer.reject} submitOrder={submitOrder} reasonId={reasons.idOf(offer.reject)} className={styles.warButton} />
        <ControlButton control={offer.accept} submitOrder={submitOrder} reasonId={reasons.idOf(offer.accept)} className={styles.offerAccept} />
      </div>
      {reasons.list}
    </div>
  );
};

