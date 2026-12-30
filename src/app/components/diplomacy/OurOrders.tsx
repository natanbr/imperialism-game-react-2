"use client";
import React, { useId, useState } from "react";
import type { Order, ValidationResult } from "@/engine";
import type { GameState } from "@/types/GameState";
import { money } from "../gameText";
import { useEscapeFirst } from "../Modal";
import { NationFlag } from "../NationFlag";
import { ConfirmGrant, ConfirmWar, Fact, OfferBlock, RelationScale } from "./CountryDetails";
import { ActionPicture, DiplomacyIcon } from "./DiplomacyIcons";
import { SubjectParts } from "./SubjectBand";
import { subjectBand } from "./subjectView";
import { ourFacts, promisedGrants, type CountryRowView, type GrantAsk } from "./diplomacyView";
import type { ArmedAction } from "./armedAction";
import { screenLabel, type DiplomacyScreen } from "./worldMapView";
import styles from "./Diplomacy.module.css";
import band from "./DiplomacyScreen.module.css";

type Submit = (order: Order) => ValidationResult;

/** A question the map click opened (FR-178's war, FR-422's grant), answered here. */
export type PendingConfirm =
  | { kind: "war"; row: CountryRowView; order: Order }
  | { kind: "grant"; row: CountryRowView; order: Order; ask: GrantAsk };

/** What the last map click did, or how to use the action picked: the band's one status line. */
export interface Notice {
  text: string;
  refused?: boolean;
}

interface Props {
  state: GameState;
  nationId: string;
  ourName: string;
  rows: readonly CountryRowView[];
  screen: DiplomacyScreen;
  panelId: string;
  palette: readonly ArmedAction[];
  /** FR-1683: the palette's actions no country can take now, each with its reason. */
  blocked: Readonly<Record<string, string>>;
  armed?: ArmedAction;
  /** Picks (or, picked again, puts down) an action. */
  arm: (action: ArmedAction | undefined) => void;
  notice?: Notice;
  confirm?: PendingConfirm;
  answer: (yes: boolean) => void;
  submitOrder: Submit;
  /** FR-1066's "Goods from abroad", on the Information screen. */
  abroad?: React.ReactNode;
}

/** While an action is picked, Escape anywhere in the dialog puts it down instead of closing the dialog. */
const PutDownOnEscape: React.FC<{ onEscape: () => void }> = ({ onEscape }) => {
  useEscapeFirst(onEscape);
  return null;
};

const GROUP: Partial<Record<DiplomacyScreen, string>> = { overtures: "Overtures", grants: "Grant", policies: "Trade policy" };

/** The words under a tile's picture, as short as the original's ("War", "5%"); its name and tooltip say the whole. */
const SHORT: Record<string, string> = { "Join the Empire": "Empire", "Propose peace": "Peace", "Declare war": "War", "No subsidy": "0%", "Stop grant": "Stop" };
const caption = (label: string): string => SHORT[label] ?? /^Subsidy (\d+%)$/.exec(label)?.[1] ?? label;
const GRANT = /^Give (\$[\d,]+) (once|each turn)$/;

interface TileProps {
  action: ArmedAction;
  picked: boolean;
  refusal?: string;
  cost?: string;
  onPick: () => void;
  onHint: (on: boolean) => void;
}

/** One action: its picture over its short name. An action no country can take is faint and says why (FR-1683). */
const Tile: React.FC<TileProps> = ({ action, picked, refusal, cost, onPick, onHint }) => {
  const grant = GRANT.exec(action.label);
  const blocked = refusal !== undefined && !picked;
  return (
    <button
      type="button"
      className={`${band.tile} ${picked ? band.tilePressed : ""} ${blocked ? band.tileBlocked : ""}`}
      aria-label={action.label}
      title={blocked ? `${action.label}: ${refusal}` : (action.help ?? action.label)}
      aria-pressed={picked}
      aria-disabled={blocked || undefined}
      onMouseEnter={() => onHint(true)}
      onMouseLeave={() => onHint(false)}
      onFocus={() => onHint(true)}
      onBlur={() => onHint(false)}
      data-testid={`action-${action.label}`}
      onClick={blocked ? undefined : onPick}
    >
      <ActionPicture name={action.icon} size={64} />
      {grant ? (
        <span className={band.srOnly}>{`${grant[2]} ${grant[1]}`}</span>
      ) : (
        <span className={band.tileName}>
          {caption(action.label)}
          {cost && <span className={band.tileSub}> {cost}</span>}
        </span>
      )}
    </button>
  );
};

/**
 * FR-1107 (owner's answer C to card Q-24, 2026-12-11): our own side's band, where every order starts. The screen's actions
 * stand as picture tiles (FR-1681); a click picks one (pressed, the map's cursor carries its picture) and the next click on a country
 * on the map applies it there; picked again, or Escape, puts it down. War and a large grant still ask first (FR-178,
 * FR-422), here. Beside them: the offers to us (FR-410) and this turn's orders toward every country, each with Withdraw
 * (FR-177).
 */
export const OurOrders: React.FC<Props> = ({ state, nationId, ourName, rows, screen, panelId, palette, blocked, armed, arm, notice, confirm, answer, submitOrder, abroad }) => {
  const nameId = useId();
  // FR-416: the tile under the pointer or the focus says what it costs and does
  const [hint, setHint] = useState<ArmedAction | undefined>(undefined);
  const shown = hint ?? armed;
  const refusal = shown && shown !== armed ? blocked[shown.label] : undefined;
  const help = refusal === undefined ? shown?.help : `${shown!.name}: ${refusal}`;
  const groupId = useId();
  const offers = rows.flatMap((r) => r.offers);
  const orders = rows.flatMap((r) => r.ordered.map((o) => ({ row: r, o })));
  const tileOf = (action: ArmedAction) => {
    const picked = armed?.label === action.label && armed.screen === action.screen;
    const cost = /\((\$[\d,]+)\)$/.exec(rows.flatMap((r) => r.overtures).find((c) => c.name === action.label)?.label ?? "")?.[1];
    return (
      <Tile key={action.label} action={action} picked={picked} refusal={blocked[action.label]} cost={cost}
        onPick={() => arm(picked ? undefined : action)} onHint={(on) => setHint(on ? action : undefined)} />
    );
  };
  // FR-1072, as the original: each amount once under its two papers, one time and with the padlock
  const amounts = [...new Set(palette.flatMap((a) => GRANT.exec(a.label)?.[1] ?? []))];
  return (
    <section id={panelId} role="tabpanel" aria-labelledby={nameId} className={band.band} data-testid="our-orders-band">
      {armed && <PutDownOnEscape onEscape={() => arm(undefined)} />}
      <div className={band.bandMain}>
        <header className={band.bandHeader}>
          <h3 className={band.bandTitle} data-testid="band-title">
            {screenLabel(screen)}
            <span className={band.srOnly}>
              {": "}
              <span id={nameId}>{`Our orders (${ourName})`}</span>
            </span>
          </h3>
          {/* A question says what the click would do itself; this line waits for its answer */}
          <div className={confirm ? band.srOnly : band.status}>
            <p className={notice?.refused ? band.noticeRefused : band.strong} role="status" data-testid="armed-hint">
              {notice?.text ?? (armed ? `${armed.name}: click a country.` : "")}
            </p>
            {help && (
              <p className={band.help} data-testid="action-help">
                {help}
              </p>
            )}
          </div>
          {screen === "grants" && (
            <p className={band.promised} data-testid="promised-grants" title="Promised grants. A grant improves relations; the money leaves our treasury and no country receives it.">
              <DiplomacyIcon name="grantLocked" size={28} />
              <span className={band.srOnly}>Promised grants: </span>
              {money(promisedGrants(state, nationId))}
            </p>
          )}
          {(screen === "grants" || screen === "overtures") && (
            <div role="group" aria-label="Relationship key" className={band.relationKey}>
              <span className={band.srOnly}>Relationship:</span>
              <span>Bad</span>
              <RelationScale />
              <span>Good</span>
            </div>
          )}
          {screen !== "overtures" && (
            <button
              type="button"
              className={`${band.iconButton} ${armed?.label === "Alliance" ? band.tilePressed : ""}`}
              aria-label="Propose alliance"
              title="Propose alliance"
              aria-pressed={armed?.label === "Alliance"}
              onClick={() => arm(armed?.label === "Alliance" ? undefined : { screen: "overtures", label: "Alliance", name: "Alliance", icon: "alliance" })}
            >
              <DiplomacyIcon name="alliance" size={28} />
            </button>
          )}
        </header>
        {GROUP[screen] && (
          <div role="group" aria-labelledby={groupId} className={`${band.controls} ${confirm ? band.controlsAsked : ""}`}>
            <span id={groupId} className={band.srOnly}>
              {GROUP[screen]}
            </span>
            <div className={band.tiles}>
              {amounts.map((amount) => (
                <div key={amount} className={band.grantPair}>
                  <div className={band.grantButtons}>{palette.filter((a) => GRANT.exec(a.label)?.[1] === amount).map(tileOf)}</div>
                  <span className={band.tileName} aria-hidden="true">{amount}</span>
                </div>
              ))}
              {palette.filter((a) => !GRANT.test(a.label)).map(tileOf)}
            </div>
          </div>
        )}
        {confirm?.kind === "war" && (
          <ConfirmWar
            name={confirm.row.name}
            breaks={confirm.row.brokenByWar}
            onMinor={confirm.row.warOnMinor}
            onDeclare={() => answer(true)}
            onKeepPeace={() => answer(false)}
          />
        )}
        {confirm?.kind === "grant" && <ConfirmGrant name={confirm.row.name} ask={confirm.ask} onGive={() => answer(true)} onKeep={() => answer(false)} />}
        {screen === "info" && (
          <div className={band.parts}>
            <dl className={band.facts}>
              {ourFacts(state, nationId).map((f) => (
                <Fact key={f.term} {...f} />
              ))}
            </dl>
            {abroad}
            <SubjectParts parts={subjectBand(state, nationId, nationId, "overtures").parts} />
          </div>
        )}
      </div>
      {(offers.length > 0 || orders.length > 0) && (
        <section aria-label="This turn" className={band.thisTurn}>
          {offers.map((offer) => (
            <OfferBlock key={offer.id} offer={offer} submitOrder={submitOrder} />
          ))}
          {orders.length > 0 && (
            <div className={styles.block}>
              
              <ul className={styles.ordered} aria-label="Ordered this turn">
                {orders.map(({ row, o }) => (
                  <li key={o.id} className={styles.orderedItem} data-testid="ordered" data-country={row.id} title={`${o.text}, ${o.costText}`}>
                    <NationFlag nationId={row.id} />
                    <span className={band.orderedName}>{`${row.name}: `}</span>
                    <DiplomacyIcon name={o.icon} size={28} />
                    <span className={band.srOnly}>{o.text}</span>
                    {/subsidy (\d+%)/.test(o.text) && <span className={band.figure} aria-hidden="true" data-figure={/subsidy (\d+%)/.exec(o.text)![1]} />}
                    <span className={o.costText.startsWith("$") ? styles.cost : band.srOnly}>{o.costText}</span>
                    {o.withdraw && (
                      <button
                        className={band.withdraw}
                        aria-label={`${o.withdraw.label} (${row.name})`}
                        title={o.withdraw.label}
                        disabled={o.withdraw.refusal !== undefined}
                        onClick={() => submitOrder(o.withdraw!.order)}
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                          <path d="M2.5 2.5 L11.5 11.5 M11.5 2.5 L2.5 11.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                        <span className={band.srOnly}>Withdraw</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </section>
  );
};
