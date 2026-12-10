"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import { RELATION_SWATCHES, type Order, type ValidationResult } from "@/engine";
import type { GameState } from "@/types/GameState";
import type { RankRecord } from "@/store/rankHistory";
import { relationColor } from "@/styles/theme";
import {
  grantAsk,
  grantButtons,
  grantHelp,
  policyButtons,
  promisedGrants,
  reasonLines,
  relationText,
  type ControlView,
  type CountryRowView,
  type GrantAsk,
  type GrantButtonView,
  type OfferView,
  type PolicyToggleView,
} from "./diplomacyView";
import { useEscapeFirst } from "../Modal";
import styles from "./Diplomacy.module.css";
import band from "./DiplomacyScreen.module.css";
import { NationFlag } from "../NationFlag";
import { InkPicture } from "../art/ArtPicture";
import { DIPLOMACY_ART, goodsArt } from "../art/inkArt";
import { commodityName, money } from "../gameText";
import type { WarehouseCommodities } from "@/types/Resource";
import { countryInfo, mapKey, screenLabel, type DiplomacyScreen, type TradeEffect } from "./worldMapView";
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
const ConfirmWar: React.FC<ConfirmWarProps> = ({ name, breaks, onMinor, onDeclare, onKeepPeace }) => {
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
const ConfirmGrant: React.FC<ConfirmGrantProps> = ({ name, ask, onGive, onKeep }) => {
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
const Padlock: React.FC = () => (
  <svg className={band.tileBadge} width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false" data-art="padlock">
    <path d="M6.5 10 V7 a4.5 4.5 0 0 1 9 0 V10" fill="none" style={{ stroke: "var(--color-ink)" }} strokeWidth="2.2" />
    <rect x="3.5" y="9.5" width="15" height="11" rx="2" style={{ fill: "var(--chrome-brass)", stroke: "var(--color-ink)" }} strokeWidth="1.4" />
    <circle cx="11" cy="15" r="1.7" style={{ fill: "var(--color-ink)" }} />
  </svg>
);

/** A small mark over a boycott picture (FR-1073): a colony flag, or the red ring of a total boycott; drawn stand-ins. */
const BoycottMark: React.FC<{ kind: "colony" | "total" }> = ({ kind }) =>
  kind === "colony" ? (
    <InkPicture src={DIPLOMACY_ART.empire} alt="" size={24} className={band.tileBadge} />
  ) : (
    <svg className={band.tileRing} viewBox="0 0 48 48" aria-hidden="true" focusable="false" data-art="total-boycott">
      <circle cx="24" cy="24" r="21" fill="none" style={{ stroke: "var(--color-bad)" }} strokeWidth="3.5" />
    </svg>
  );

interface IconTileProps {
  control: ControlView;
  art: string;
  /** The words under the picture; the button's name stays `control.label`. */
  caption: string;
  sub?: string;
  submitOrder: Submit;
  reasonId?: string;
  pressed?: boolean;
  /** The pointer or the focus came to it: the help line follows (FR-1071 to FR-1073). */
  onHint?: () => void;
  onClick?: () => void;
  expanded?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  className?: string;
  mark?: React.ReactNode;
  testId?: string;
}

/** FR-1071 to FR-1073: an order as a picture tile, icons first; disabled with its refusal as its description. */
const IconTile: React.FC<IconTileProps> = ({ control, art, caption, sub, submitOrder, reasonId, pressed, onHint, onClick, expanded, buttonRef, className, mark, testId }) => (
  <button
    ref={buttonRef}
    type="button"
    className={`${band.tile} ${pressed ? band.tilePressed : ""} ${className ?? ""}`}
    aria-label={control.label}
    title={control.help}
    aria-pressed={pressed}
    aria-expanded={expanded}
    disabled={control.refusal !== undefined}
    aria-describedby={control.refusal ? reasonId : undefined}
    onMouseEnter={onHint}
    onFocus={onHint}
    onClick={onClick ?? (() => submitOrder(control.order))}
    data-testid={testId}
  >
    <span className={band.tileArt}>
      <InkPicture src={art} alt="" size={48} />
      {mark}
    </span>
    <span className={band.tileName}>{caption}</span>
    {sub && <span className={band.tileSub}>{sub}</span>}
  </button>
);

/** The relation swatch and words, and the treaty chips (FR-177): the country's diplomatic status. */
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
const InfoBand: React.FC<FormProps & { history?: readonly RankRecord[]; abroad?: React.ReactNode }> = ({ row, state, nationId, history, abroad }) => {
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

/** FR-1071: the Diplomatic overtures screen's band: the overtures as picture tiles, one help line, Declare war asks first. */
const OverturesBand: React.FC<FormProps> = ({ row, submitOrder }) => {
  const groupId = useId();
  const [askingWar, setAskingWar] = useState(false);
  const [hint, setHint] = useState(0);
  const warButton = useRef<HTMLButtonElement>(null);
  const reasons = useReasons(row.overtures);
  const isWar = (control: ControlView) => control.order.kind === "proposeOverture" && control.order.overture === "war";
  const art = (control: ControlView) => (control.order.kind === "proposeOverture" ? DIPLOMACY_ART[control.order.overture] : DIPLOMACY_ART.pact);
  const shown = row.overtures[Math.min(hint, row.overtures.length - 1)];
  return (
    <>
      <Status row={row} />
      <div role="group" aria-labelledby={groupId} className={band.controls}>
        <span id={groupId} className={band.srOnly}>
          Overtures
        </span>
        <div className={band.tiles}>
          {row.overtures.map((control, i) => (
            <IconTile
              key={control.label}
              control={control}
              art={art(control)}
              caption={control.name}
              sub={/\((\$[\d,]+)\)$/.exec(control.label)?.[1] ?? "Free"}
              submitOrder={submitOrder}
              reasonId={reasons.idOf(control)}
              onHint={() => setHint(i)}
              className={isWar(control) ? band.tileWar : undefined}
              onClick={isWar(control) ? () => setAskingWar((open) => !open) : undefined}
              expanded={isWar(control) ? askingWar : undefined}
              buttonRef={isWar(control) ? warButton : undefined}
            />
          ))}
        </div>
        {/* FR-416: what the overture under the pointer or the focus costs and does */}
        {shown && (
          <p className={band.help} data-testid="overture-help">
            {shown.help}
          </p>
        )}
        {reasons.list}
        {askingWar && (
          <ConfirmWar
            name={row.name}
            breaks={row.brokenByWar}
            onMinor={row.warOnMinor}
            onDeclare={() => {
              const war = row.overtures.find(isWar);
              if (war) submitOrder(war.order);
              setAskingWar(false);
            }}
            onKeepPeace={() => {
              setAskingWar(false);
              warButton.current?.focus();
            }}
          />
        )}
      </div>
      <p className={band.note}>Overtures take effect at End Turn. Until then each one can be withdrawn and its cost comes back.</p>
    </>
  );
};

/** FR-1072: the Foreign grants screen's band: promised grants, the standing grant, the relationship key, eight Give buttons. */
const GrantsBand: React.FC<FormProps> = ({ row, state, nationId, submitOrder }) => {
  const groupId = useId();
  const buttons = grantButtons(state, nationId, row.id);
  const [hint, setHint] = useState<GrantButtonView>(buttons[0]);
  const [asking, setAsking] = useState<GrantButtonView | undefined>(undefined);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const reasons = useReasons([...buttons, row.stopGrant]);
  // FR-422: every grant asks once first; a refused one is disabled and never asks
  const ask: GrantAsk | undefined = asking ? grantAsk(state, nationId, row.id, asking.amount, asking.locked) : undefined;
  const standing = row.treaties.find((t) => t.text.startsWith("Grant "));
  const pairs = buttons.filter((b) => !b.locked);
  return (
    <>
      <div className={band.grantTop}>
        <div className={band.grantFacts}>
          <p className={band.relation} data-testid="band-relation">
            {row.level !== undefined && <span className={styles.swatch} aria-hidden="true" style={{ background: relationColor(row.level) }} />}
            {row.relationText}
          </p>
          <p className={band.strong} data-testid="promised-grants">{`Promised grants: ${money(promisedGrants(state, nationId))}`}</p>
          {standing && <p className={band.small}>{`Standing: ${standing.text}`}</p>}
        </div>
        <div role="group" aria-label="Relationship key" className={band.relationKey}>
          <span className={band.label}>Relationship:</span>
          <span className={band.relationScale}>
            <span className={band.relationSwatches}>
              {RELATION_SWATCHES.map((name, level) => (
                <span key={name} className={band.relationSwatch} data-testid="relation-key-swatch" title={relationText(level)} style={{ background: relationColor(level) }} />
              ))}
            </span>
            <span className={band.relationEnds}>
              <span>Bad</span>
              <span>Good</span>
            </span>
          </span>
        </div>
      </div>
      <div role="group" aria-labelledby={groupId} className={band.controls}>
        <span id={groupId} className={band.srOnly}>
          Grant
        </span>
        <div className={band.grantRow}>
          {pairs.map((once) => (
            <div key={once.amount} className={band.grantPair}>
              <div className={band.grantButtons}>
                {buttons
                  .filter((b) => b.amount === once.amount)
                  .map((b) => (
                    <IconTile
                      key={b.label}
                      control={{ ...b, help: grantHelp(b.amount, b.locked) }}
                      art={DIPLOMACY_ART.grant}
                      caption={b.locked ? "each turn" : "once"}
                      submitOrder={submitOrder}
                      reasonId={reasons.idOf(b)}
                      onHint={() => setHint(b)}
                      onClick={() => {
                        // FR-422: a grant that asks nothing is ordered at once, as the old Grant form did
                        if (grantAsk(state, nationId, row.id, b.amount, b.locked) === undefined) submitOrder(b.order);
                        else setAsking((open) => (open?.label === b.label ? undefined : b));
                      }}
                      expanded={asking?.label === b.label}
                      buttonRef={(el) => {
                        if (el) refs.current.set(b.label, el);
                        else refs.current.delete(b.label);
                      }}
                      mark={b.locked ? <Padlock /> : undefined}
                      className={band.grantTile}
                    />
                  ))}
              </div>
              <span className={band.grantAmount} data-testid="grant-amount">
                {money(once.amount)}
              </span>
            </div>
          ))}
          {row.stopGrant && (
            <button
              type="button"
              className={styles.button}
              disabled={row.stopGrant.refusal !== undefined}
              aria-describedby={row.stopGrant.refusal ? reasons.idOf(row.stopGrant) : undefined}
              onClick={() => submitOrder(row.stopGrant!.order)}
            >
              Stop grant
            </button>
          )}
        </div>
        {/* FR-416: what the grant under the pointer or the focus adds */}
        <p className={band.help} data-testid="grant-help">
          {grantHelp(hint.amount, hint.locked)}
        </p>
        {reasons.list}
        {asking && ask && (
          <ConfirmGrant
            name={row.name}
            ask={ask}
            onGive={() => {
              submitOrder(asking.order);
              setAsking(undefined);
            }}
            onKeep={() => {
              const label = asking.label;
              setAsking(undefined);
              refs.current.get(label)?.focus();
            }}
          />
        )}
      </div>
      <p className={band.note}>A grant improves relations; the money leaves our treasury and no country receives it.</p>
    </>
  );
};

/** FR-1073: the Trade policies screen's band: a minor's exports, the subsidy steps and the boycotts as toggles. */
const PoliciesBand: React.FC<FormProps> = ({ row, state, nationId, submitOrder }) => {
  const groupId = useId();
  const buttons = policyButtons(state, nationId, row);
  const pressed = buttons.steps.find((s) => s.pressed) ?? buttons.steps[0];
  const [hint, setHint] = useState<number | undefined>(undefined);
  const shown = buttons.steps.find((s) => s.value === hint) ?? pressed;
  const toggles = [buttons.boycott, buttons.colonyBoycott, buttons.totalBoycott].filter((t): t is PolicyToggleView => t !== undefined);
  const reasons = useReasons([...buttons.steps, ...toggles]);
  const exports = countryInfo(state, nationId, row).exports;
  return (
    <>
      <Exports goods={exports} />
      <div role="group" aria-labelledby={groupId} className={band.controls}>
        <span id={groupId} className={band.srOnly}>
          Trade policy
        </span>
        <div className={band.policyRow}>
          <div className={band.subsidy}>
            <InkPicture src={DIPLOMACY_ART.subsidy} alt="" size={48} className={band.subsidyArt} />
            <span className={band.label}>Subsidy</span>
            <span className={band.steps}>
              {buttons.steps.map((step) => (
                <button
                  key={step.value}
                  type="button"
                  className={`${band.step} ${step.pressed ? band.stepPressed : ""}`}
                  aria-label={step.label}
                  aria-pressed={step.pressed}
                  title={step.help}
                  disabled={step.refusal !== undefined}
                  aria-describedby={step.refusal ? reasons.idOf(step) : undefined}
                  onMouseEnter={() => setHint(step.value)}
                  onMouseLeave={() => setHint(undefined)}
                  onFocus={() => setHint(step.value)}
                  onBlur={() => setHint(undefined)}
                  onClick={() => {
                    // the step in force: nothing to order
                    if (!step.pressed) submitOrder(step.order);
                  }}
                >
                  {step.value === 0 ? "None" : `${step.value}%`}
                </button>
              ))}
            </span>
          </div>
          {toggles.map((toggle) => (
            <IconTile
              key={toggle.label}
              control={toggle}
              art={DIPLOMACY_ART.boycott}
              caption={toggle.label}
              submitOrder={submitOrder}
              reasonId={reasons.idOf(toggle)}
              pressed={toggle.pressed}
              mark={toggle === buttons.colonyBoycott ? <BoycottMark kind="colony" /> : toggle === buttons.totalBoycott ? <BoycottMark kind="total" /> : undefined}
            />
          ))}
        </div>
        {/* FR-395, FR-416: what the step under the pointer (else the one in force) costs, and what each boycott does */}
        <p className={band.help} data-testid="subsidy-help">
          {shown.help}
        </p>
        <p className={band.help} data-testid="boycott-help">
          {buttons.boycott.help}
        </p>
        {buttons.colonyBoycott && (
          <p className={band.help} data-testid="colony-boycott-help">
            {buttons.colonyBoycott.help}
          </p>
        )}
        {reasons.list}
      </div>
    </>
  );
};

/** An unanswered offer from the country (FR-410): its line, what accepting does (FR-411), Accept and Reject. */
const OfferBlock: React.FC<{ offer: OfferView; submitOrder: Submit }> = ({ offer, submitOrder }) => {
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

/** FR-1074: the country's unanswered offers (FR-410) and this turn's orders with Withdraw (FR-177), beside every band. */
const ThisTurn: React.FC<{ row: CountryRowView; submitOrder: Submit }> = ({ row, submitOrder }) =>
  row.offers.length === 0 && row.ordered.length === 0 ? null : (
    <section aria-label="This turn" className={band.thisTurn}>
      {row.offers.map((offer) => (
        <OfferBlock key={offer.id} offer={offer} submitOrder={submitOrder} />
      ))}
      {row.ordered.length > 0 && (
        <div className={styles.block}>
          <span className={styles.blockTitle}>This turn</span>
          <ul className={styles.ordered} aria-label="Ordered this turn">
            {row.ordered.map((o) => (
              <li key={o.id} className={styles.orderedItem} data-testid="ordered">
                <span>{o.text}</span>
                <span className={styles.cost}>{o.costText}</span>
                {o.withdraw && (
                  <button
                    className={styles.button}
                    aria-label={o.withdraw.label}
                    disabled={o.withdraw.refusal !== undefined}
                    onClick={() => submitOrder(o.withdraw!.order)}
                  >
                    Withdraw
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );

/**
 * FR-1095 (roadmap H2, card Q-23 "Both"): Propose alliance, one click from a Great Power chosen on the map, on every screen
 * but the Diplomatic overtures one (its Alliance tile is there).
 * It sends FR-178's alliance overture (the Diplomatic overtures screen's Alliance tile); refused, it is disabled with its
 * refusal beside it. None while the two are allied (the status shows the alliance).
 */
const AllianceShortcut: React.FC<{ row: CountryRowView; submitOrder: Submit }> = ({ row, submitOrder }) => {
  const reasonId = useId();
  const control = row.overtures.find((c) => c.order.kind === "proposeOverture" && c.order.overture === "alliance");
  if (row.kind !== "Great Power" || !control || row.brokenByWar === "alliance") return null;
  return (
    <span className={band.allianceShortcut}>
      <ControlButton
        control={{ ...control, label: "Propose alliance" }}
        submitOrder={submitOrder}
        reasonId={reasonId}
        className={band.allianceButton}
      />
      {control.refusal && (
        <span id={reasonId} className={band.small} data-testid="alliance-shortcut-reason">
          {control.refusal}
        </span>
      )}
    </span>
  );
};

interface CountryDetailsProps {
  row: CountryRowView;
  state: GameState;
  nationId: string;
  submitOrder: Submit;
  /** The id its tab in the countries list points to (aria-controls, FR-237). */
  panelId: string;
  screen: DiplomacyScreen;
  history?: readonly RankRecord[];
  /** FR-1066's "Goods from abroad", shown on the Information screen. */
  abroad?: React.ReactNode;
}

/**
 * The selected country's band under the map (FR-1070 to FR-1074, the original's lower panel): "<screen>: <name>", the
 * screen's facts and controls, and at its right the offers and this turn's orders. It is the countries list's tab panel
 * (FR-237), named by the country. Every control sends one order through submitOrder; a refused one is disabled and its
 * refusal shows once, under its group (FR-237).
 */
export const CountryDetails: React.FC<CountryDetailsProps> = ({ row, state, nationId, submitOrder, panelId, screen, history, abroad }) => {
  const nameId = useId();
  const props = { row, state, nationId, submitOrder };
  return (
    <section id={panelId} role="tabpanel" aria-labelledby={nameId} className={band.band} data-testid={`country-${row.id}`}>
      <div className={band.bandMain}>
        <header className={band.bandHeader}>
        <h3 className={band.bandTitle} data-testid="band-title">
          <NationFlag nationId={row.id} size="large" />
          {`${screenLabel(screen)}: `}
          <span id={nameId}>{row.name}</span>
        </h3>
        <span className={band.kind}>{row.kind}</span>
        {screen !== "overtures" && <AllianceShortcut row={row} submitOrder={submitOrder} />}
        </header>
        {screen === "info" && <InfoBand {...props} history={history} abroad={abroad} />}
        {screen === "overtures" && <OverturesBand {...props} />}
        {screen === "grants" && <GrantsBand {...props} />}
        {screen === "policies" && <PoliciesBand key={state.turn} {...props} />}
      </div>
      <ThisTurn row={row} submitOrder={submitOrder} />
    </section>
  );
};
