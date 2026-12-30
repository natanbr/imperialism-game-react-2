"use client";
import React, { useEffect, useId, useRef } from "react";
import type { Order, ValidationResult } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { RankRecord } from "@/store/rankHistory";
import { RELATION_SWATCHES } from "@/engine";
import { relationColor } from "@/styles/theme";
import { reasonLines, relationText, type ControlView, type CountryRowView, type GrantAsk, type OfferView } from "./diplomacyView";
import { useEscapeFirst } from "../Modal";
import styles from "./Diplomacy.module.css";
import band from "./DiplomacyScreen.module.css";
import { NationFlag } from "../NationFlag";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { subsidyIcon, type DiplomacyIconName } from "./iconNames";
import { commodityName } from "../gameText";
import type { WarehouseCommodities } from "@/types/Resource";
import { countryInfo, type TradeEffect } from "./worldMapView";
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
    {control.label}
  </button>
);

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

/**
 * FR-1684: the original's nine-swatch bar, Bad to Good. With a `level` it stands for one pair: that swatch raised, the words
 * ("Yellow, level 4 of 9") read and shown as the tooltip; without one it is the map's key.
 */
export const RelationScale: React.FC<{ level?: number }> = ({ level }) => (
  <span className={band.relationSwatches} aria-hidden={level === undefined ? undefined : true}>
    {RELATION_SWATCHES.map((name, at) => (
      <span
        key={name}
        className={`${band.relationSwatch} ${at === level ? band.relationSwatchNow : ""}`}
        data-testid={level === undefined ? "relation-key-swatch" : undefined}
        title={level === undefined ? relationText(at) : undefined}
        style={{ background: relationColor(at) }}
      />
    ))}
  </span>
);

/** The treaties the trade part shows by its own pictures already (`TradeEffect`), so the status does not draw them twice. */
const IN_EFFECTS = /^(We boycott them|They boycott us|Our colonies boycott them|Subsidy |Grant )/;

const Status: React.FC<{ row: CountryRowView }> = ({ row }) => (
  <>
    <p className={band.relation} data-testid="band-relation" title={row.relationText}>
      {row.level !== undefined && <RelationScale level={row.level} />}
      <span className={row.level === undefined ? undefined : band.srOnly}>{row.relationText}</span>
    </p>
    <p className={band.pictures}>
      {row.treaties.length === 0 ? (
        <span className={band.srOnly} data-testid="treaty">
          No treaties
        </span>
      ) : (
        row.treaties.map((t) => (
          <span key={t.text} className={IN_EFFECTS.test(t.text) ? band.srOnly : band.picture} title={t.title ? `${t.text}. ${t.title}` : t.text} data-testid="treaty">
            <DiplomacyIcon name={t.icon} size={36} />
            {t.by && <NationFlag nationId={t.by} />}
            <span className={band.srOnly}>
              {t.text}
              {t.note && ` ${t.note}`}
            </span>
          </span>
        ))
      )}
    </p>
  </>
);

/** A minor's goods as pictures (FR-1070, the original's 10): what it sells, or on Trade what it wants to buy. */
export const Goods: React.FC<{ title: string; icon: DiplomacyIconName; goods: readonly string[] }> = ({ title, icon, goods }) =>
  goods.length === 0 ? null : (
    <div role="group" aria-label={title} className={band.exports}>
      <span className={band.picture} title={title}>
        <DiplomacyIcon name={icon} size={36} />
      </span>
      {goods.map((good) => (
        <span key={good} role="img" aria-label={commodityName(good)} title={commodityName(good)} data-good={good} className={band.exportGood}>
          <InkPicture src={goodsArt(good as WarehouseCommodities)} alt="" size={40} />
        </span>
      ))}
    </div>
  );

const EFFECT_ICON: Record<Exclude<TradeEffect["kind"], "subsidy">, DiplomacyIconName> = {
  boycott: "boycott",
  colonyBoycott: "colonyBoycott",
  theyBoycott: "boycott",
  grant: "grantLocked",
  favoured: "favoured",
};
/** The part of an effect's words its picture does not say: "25%", "$1,000". */
const figureOf = (text: string) => /\$[\d,]+|\d+%/.exec(text)?.[0];

const FACT_ICON: Record<string, DiplomacyIconName> = { Provinces: "province", Military: "army", Army: "regiments", Militia: "regiments", Industry: "industry" };

/** FR-1684: one fact: its picture, and of its value the number or the word; the whole ("9 regiments, weaker than ours") is read and is the tooltip. */
export const Fact: React.FC<{ term: string; value: string }> = ({ term, value }) => {
  const short = /^[\w-]+/.exec(value)?.[0] ?? value;
  return (
    <div className={band.fact} data-testid="fact" title={`${term}: ${value}`}>
      <dt>
        {FACT_ICON[term] && <DiplomacyIcon name={FACT_ICON[term]} size={34} />}
        <span className={band.srOnly}>{term}</span>
      </dt>
      <dd>
        {short}
        <span className={band.srOnly}>{value.slice(short.length)}</span>
      </dd>
    </div>
  );
};

/**
 * FR-1070, FR-1684: the Information screen's band, in pictures. A Great Power's Industry fact adds FR-651's settled placing
 * ("capacity 9, 1st of 2") once a turn is ranked. The map and the list carry the countries' colours, so there is no key.
 */
export const InfoBand: React.FC<FormProps & { history?: readonly RankRecord[]; abroad?: React.ReactNode }> = ({ row, state, nationId, history, abroad }) => {
  const info = countryInfo(state, nationId, row);
  const placing = row.kind === "Great Power" ? settledIndustryPlacing(state, history, row.id) : undefined;
  const strength = row.strength.map((f) => (placing && f.term === "Industry" ? { ...f, value: `${f.value}, ${placing}` } : f));
  const facts = info.military ? [strength[0], { term: "Military", value: info.military }, ...strength.slice(1)] : strength;
  return (
    <>
      <div className={band.infoGrid}>
        <div role="group" aria-label="Strength" className={band.column}>
          <dl className={band.facts}>
            {facts.map((fact) => (
              <Fact key={fact.term} {...fact} />
            ))}
          </dl>
        </div>
        <div role="group" aria-label="Diplomatic status" className={band.column}>
          <Status row={row} />
        </div>
        <div role="group" aria-label={`${row.name}: Trade policies`} className={band.column}>
          <Goods title="Major exports" icon="exports" goods={info.exports} />
          {info.effects.length > 0 && (
            <ul className={band.pictures}>
              {info.effects.map((effect) => (
                <li key={effect.kind} data-testid="effect" className={band.picture} title={effect.text}>
                  <DiplomacyIcon name={effect.kind === "subsidy" ? subsidyIcon(row.policy.subsidyPercent) : EFFECT_ICON[effect.kind]} size={36} />
                  {effect.kind === "favoured" && <NationFlag nationId={effect.nationId ?? nationId} size="large" />}
                  {(effect.kind === "boycott" || effect.kind === "colonyBoycott") && <NationFlag nationId={nationId} />}
                  {effect.kind === "theyBoycott" && <NationFlag nationId={row.id} />}
                  {figureOf(effect.text) && (
                    <span className={band.figure} aria-hidden="true" data-figure={figureOf(effect.text)} />
                  )}
                  <span className={band.srOnly}>{effect.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {row.vote && row.votePoints && (
          <div className={`${band.column} ${band.vote}`} title={row.vote}>
            <DiplomacyIcon name="vote" size={36} />
            <span className={band.votePoints} aria-hidden="true">
              {row.votePoints.map(({ id, points }) => (
                <span key={id} className={band.votePoint}>
                  <NationFlag nationId={id} />
                  <span className={band.figure} data-figure={points} />
                </span>
              ))}
            </span>
            <span className={band.srOnly} data-testid="council-vote">
              {row.vote}
            </span>
          </div>
        )}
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
      <span id={titleId} className={band.srOnly}>
        Offer
      </span>
      <div className={band.offerHead}>
        <DiplomacyIcon name={offer.icon} size={36} />
        <p className={styles.offerLine} data-testid="offer-line">
          {offer.text}
        </p>
      </div>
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

