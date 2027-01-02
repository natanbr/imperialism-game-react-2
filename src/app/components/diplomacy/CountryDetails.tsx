"use client";
import React, { useEffect, useId, useRef } from "react";
import type { Order, ValidationResult } from "@/engine";
import { RELATION_WORDS } from "@/engine";
import { relationColor } from "@/styles/theme";
import { reasonLines, relationText, type ControlView, type CountryRowView, type GrantAsk, type OfferView } from "./diplomacyView";
import { useEscapeFirst } from "../Modal";
import styles from "./Diplomacy.module.css";
import page from "./CountryPage.module.css";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { DiplomacyIcon } from "./DiplomacyIcons";
import type { DiplomacyIconName } from "./iconNames";
import { commodityName } from "../gameText";
import type { WarehouseCommodities } from "@/types/Resource";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
      <button className={`${styles.button} ${page.danger}`} onClick={onDeclare}>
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
 * FR-393's upkeep warning, for a grant that would leave the army upkeep short (FR-1764); Escape anywhere in the dialog keeps the money.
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
      aria-describedby={`${questionId} ${upkeepId}`}
    >
      <p id={questionId} data-testid="grant-question">
        {ask.question}
      </p>
      <p id={upkeepId} className={styles.warCost} data-testid="grant-upkeep">
        {ask.upkeep}
      </p>
      <button className={`${styles.button} ${page.brass}`} onClick={onGive}>
        {ask.confirm}
      </button>
      <button className={styles.button} onClick={onKeep}>
        Keep the money
      </button>
    </div>
  );
};

/**
 * FR-1684, FR-1768: the nine steps of feeling, Bad to Good. With a `level` it stands for one pair: that step raised; without
 * one it is the map's key. The words are its tooltip.
 */
export const RelationScale: React.FC<{ level?: number }> = ({ level }) => (
  <span className={page.scale}>
    <span className={page.steps} aria-hidden={level === undefined ? undefined : true}>
      {RELATION_WORDS.map((name, at) => (
        <span
          key={name}
          className={at === level ? page.stepNow : undefined}
          data-testid={level === undefined ? "relation-key-swatch" : undefined}
          title={relationText(at)}
          style={{ background: relationColor(at) }}
        />
      ))}
    </span>
    <span className={page.scaleEnds} aria-hidden="true">
      <span>Bad</span>
      <span>Good</span>
    </span>
  </span>
);

/** How the country feels about us: the word, and its place on the scale. */
export const Feelings: React.FC<{ row: CountryRowView }> = ({ row }) => (
  <div className={page.feelings} title={row.relationText}>
    <p>
      <strong data-testid="band-relation">
        {row.level === undefined ? row.relationText : capitalize(RELATION_WORDS[row.level])}
        {row.level !== undefined && <span className={page.srOnly}>{`, level ${row.level + 1} of 9`}</span>}
      </strong>
      {row.level !== undefined && <span className={page.muted}>how they feel about us</span>}
    </p>
    {row.level !== undefined && <RelationScale level={row.level} />}
  </div>
);

/** A country's goods as pictures (another country's view): what it sells, or what it wants to buy. */
export const Goods: React.FC<{ title: string; icon: DiplomacyIconName; goods: readonly string[] }> = ({ title, icon, goods }) =>
  goods.length === 0 ? null : (
    <div role="group" aria-label={title} className={page.part}>
      <h4 className={page.partTitle}>
        <DiplomacyIcon name={icon} size={28} />
        {title}
      </h4>
      <ul className={page.partLines}>
        {goods.map((good) => (
          <li key={good} data-good={good}>
            <InkPicture src={goodsArt(good as WarehouseCommodities)} alt="" size={30} />
            {commodityName(good)}
          </li>
        ))}
      </ul>
    </div>
  );

const FACT_ICON: Record<string, DiplomacyIconName> = { Provinces: "province", Military: "swords", Army: "regiments", Militia: "regiments", Industry: "industry", "Trades most with": "favoured" };

/** FR-1684, FR-1762: one fact: its picture, its name, and of its value the first part; the whole is read and is the tooltip. */
export const Fact: React.FC<{ term: string; value: string; children?: React.ReactNode }> = ({ term, value, children }) => {
  const short = value.split(",")[0];
  return (
    <div className={page.fact} data-testid="fact" title={`${term}: ${value}`}>
      {FACT_ICON[term] && <DiplomacyIcon name={FACT_ICON[term]} size={42} />}
      <dt>{term}</dt>
      <dd>
        {children}
        {short}
        <span className={page.srOnly}>{value.slice(short.length)}</span>
      </dd>
    </div>
  );
};

/** An unanswered offer from the country (FR-410): its line, what accepting does (FR-411), Accept and Reject. */
export const OfferBlock: React.FC<{ offer: OfferView; submitOrder: Submit }> = ({ offer, submitOrder }) => {
  const titleId = useId();
  const reasons = useReasons([offer.accept, offer.reject]);
  return (
    <div className={`${styles.block} ${styles.offerBlock}`} role="group" aria-labelledby={titleId} data-testid="offer">
      <span id={titleId} className={page.srOnly}>
        Offer
      </span>
      <div className={page.offerHead}>
        <DiplomacyIcon name={offer.icon} size={36} />
        <p className={styles.offerLine} data-testid="offer-line">
          {offer.text}
        </p>
      </div>
      <p className={styles.offerEffect} data-testid="offer-effect">
        {offer.effect}
      </p>
      <div className={styles.overtures}>
        <ControlButton control={offer.reject} submitOrder={submitOrder} reasonId={reasons.idOf(offer.reject)}  />
        <ControlButton control={offer.accept} submitOrder={submitOrder} reasonId={reasons.idOf(offer.accept)} className={page.brass} />
      </div>
      {reasons.list}
    </div>
  );
};

