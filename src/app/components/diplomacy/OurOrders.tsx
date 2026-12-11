"use client";
import React, { useId, useState } from "react";
import { RELATION_SWATCHES, type Order, type ValidationResult } from "@/engine";
import { relationColor } from "@/styles/theme";
import type { GameState } from "@/types/GameState";
import { InkPicture } from "../art/ArtPicture";
import { DIPLOMACY_ART } from "../art/inkArt";
import { money } from "../gameText";
import { useEscapeFirst } from "../Modal";
import { NationFlag } from "../NationFlag";
import { BoycottMark, ConfirmGrant, ConfirmWar, OfferBlock, Padlock } from "./CountryDetails";
import { promisedGrants, relationText, type CountryRowView, type GrantAsk } from "./diplomacyView";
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

/** The tile's words: an overture's name and cost, a grant's amount and "once" or "each turn", a policy's step. */
function caption(action: ArmedAction): { name: string; sub?: string } {
  const grant = /^Give (\$[\d,]+) (once|each turn)$/.exec(action.label);
  if (grant) return { name: grant[2], sub: grant[1] };
  return { name: action.name };
}

/**
 * FR-1107 (owner's answer C to card Q-24, 2026-12-11): our own side's band, where every order starts. The screen's actions
 * stand as picture tiles; a click picks one (pressed, the map's cursor carries its picture) and the next click on a country
 * on the map applies it there; picked again, or Escape, puts it down. War and a large grant still ask first (FR-178,
 * FR-422), here. Beside them: the offers to us (FR-410) and this turn's orders toward every country, each with Withdraw
 * (FR-177).
 */
export const OurOrders: React.FC<Props> = ({ state, nationId, ourName, rows, screen, panelId, palette, armed, arm, notice, confirm, answer, submitOrder, abroad }) => {
  const nameId = useId();
  // FR-416: the tile under the pointer or the focus says what it costs and does
  const [hint, setHint] = useState<ArmedAction | undefined>(undefined);
  const help = (hint ?? armed)?.help;
  const groupId = useId();
  const offers = rows.flatMap((r) => r.offers);
  const orders = rows.flatMap((r) => r.ordered.map((o) => ({ row: r, o })));
  return (
    <section id={panelId} role="tabpanel" aria-labelledby={nameId} className={band.band} data-testid="our-orders-band">
      {armed && <PutDownOnEscape onEscape={() => arm(undefined)} />}
      <div className={band.bandMain}>
        <header className={band.bandHeader}>
          <h3 className={band.bandTitle} data-testid="band-title">
            <NationFlag nationId={nationId} size="large" />
            {`${screenLabel(screen)}: `}
            <span id={nameId}>{`Our orders (${ourName})`}</span>
          </h3>
          {screen !== "overtures" && (
            <button
              type="button"
              className={`${styles.button} ${band.allianceButton}`}
              aria-pressed={armed?.label === "Alliance"}
              onClick={() => arm(armed?.label === "Alliance" ? undefined : { screen: "overtures", label: "Alliance", name: "Alliance", art: DIPLOMACY_ART.alliance })}
            >
              <InkPicture src={DIPLOMACY_ART.alliance} alt="" inline />
              Propose alliance
            </button>
          )}
        </header>
        {GROUP[screen] && (
          <div role="group" aria-labelledby={groupId} className={band.controls}>
            <span id={groupId} className={band.srOnly}>
              {GROUP[screen]}
            </span>
            <div className={band.tiles}>
              {palette.map((action) => {
                const picked = armed?.label === action.label && armed.screen === action.screen;
                const { name, sub } = caption(action);
                const cost = /\((\$[\d,]+)\)$/.exec(rows.flatMap((r) => r.overtures).find((c) => c.name === action.label)?.label ?? "")?.[1];
                return (
                  <button
                    key={action.label}
                    type="button"
                    className={`${band.tile} ${picked ? band.tilePressed : ""} ${action.label === "Declare war" ? band.tileWar : ""}`}
                    aria-label={action.label}
                    title={action.help}
                    aria-pressed={picked}
                    onMouseEnter={() => setHint(action)}
                    onMouseLeave={() => setHint(undefined)}
                    onFocus={() => setHint(action)}
                    onBlur={() => setHint(undefined)}
                    data-testid={`action-${action.label}`}
                    onClick={() => arm(picked ? undefined : action)}
                  >
                    <span className={band.tileArt}>
                      <InkPicture src={action.art} alt="" size={48} />
                      {/each turn$/.test(action.label) && <Padlock />}
                      {action.label === "Colony boycott" && <BoycottMark kind="colony" />}
                      {action.label === "Total boycott" && <BoycottMark kind="total" />}
                    </span>
                    <span className={band.tileName}>{name}</span>
                    {(sub ?? cost) && <span className={band.tileSub}>{sub ?? cost}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {help && (
          <p className={band.help} data-testid="action-help">
            {help}
          </p>
        )}
        <p className={`${band.help} ${notice?.refused ? band.noticeRefused : ""}`} role="status" data-testid="armed-hint">
          {notice?.text ??
            (armed
              ? `${armed.name}: click a country on the map to apply it. Escape, or the tile again, puts it down.`
              : GROUP[screen] || screen === "info"
                ? "Pick an action, then click a country on the map. A click on a country or a flag shows that country's side."
                : "")}
        </p>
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
        {screen === "grants" && (
          <div className={band.grantTop}>
            <p className={band.strong} data-testid="promised-grants">{`Promised grants: ${money(promisedGrants(state, nationId))}`}</p>
            <p className={band.note}>A grant improves relations; the money leaves our treasury and no country receives it.</p>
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
        )}
        {screen === "info" && abroad}
      </div>
      {(offers.length > 0 || orders.length > 0) && (
        <section aria-label="This turn" className={band.thisTurn}>
          {offers.map((offer) => (
            <OfferBlock key={offer.id} offer={offer} submitOrder={submitOrder} />
          ))}
          {orders.length > 0 && (
            <div className={styles.block}>
              <span className={styles.blockTitle}>This turn</span>
              <ul className={styles.ordered} aria-label="Ordered this turn">
                {orders.map(({ row, o }) => (
                  <li key={o.id} className={styles.orderedItem} data-testid="ordered" data-country={row.id}>
                    <NationFlag nationId={row.id} />
                    <span>{`${row.name}: ${o.text}`}</span>
                    <span className={styles.cost}>{o.costText}</span>
                    {o.withdraw && (
                      <button
                        className={styles.button}
                        aria-label={`${o.withdraw.label} (${row.name})`}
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
      )}
    </section>
  );
};
