"use client";
import React from "react";
import type { GameState } from "@/types/GameState";
import { money } from "../gameText";
import { useEscapeFirst } from "../Modal";
import type { ArmedAction } from "./armedAction";
import { ConfirmGrant, Feelings, RelationScale } from "./CountryDetails";
import type { Submit } from "./CountryPage";
import { DiplomacyIcon } from "./DiplomacyIcons";
import { promisedGrants, type CountryRowView, type GrantAsk } from "./diplomacyView";
import { NationFlag } from "../NationFlag";
import page from "./CountryPage.module.css";

/** A grant that asks first (FR-422): the country, and its question. */
export interface PendingGrant {
  row: CountryRowView;
  ask: GrantAsk;
}

interface Props {
  state: GameState;
  nationId: string;
  palette: readonly ArmedAction[];
  /** FR-1683: the grants no country can take now, each with its reason. */
  blocked: Readonly<Record<string, string>>;
  armed?: ArmedAction;
  /** Picks (or, picked again, puts down) a grant. */
  arm: (action: ArmedAction | undefined) => void;
  /** What the last click on the map did. */
  notice?: string;
  confirm?: PendingGrant;
  answer: (yes: boolean) => void;
  /** The country last clicked with no grant picked. */
  row?: CountryRowView;
  submitOrder: Submit;
}

/** While a grant is picked, Escape anywhere in the dialog puts it down instead of closing the dialog. */
const PutDownOnEscape: React.FC<{ onEscape: () => void }> = ({ onEscape }) => {
  useEscapeFirst(onEscape);
  return null;
};

/** The original's purses grow with the amount. */
const SIZES = [44, 52, 60, 68];

/**
 * FR-1764 (owner 2027-01-02: "option 1 for the look, but similar to original game after picking grant the mouse icon change to
 * that grant and I can assign it to any country"): the four amounts, once or every turn. One picked, the pointer over the map
 * carries it and each click on a country gives it there, until it is picked again or put down with Escape.
 */
export const GrantsPage: React.FC<Props> = ({ state, nationId, palette, blocked, armed, arm, notice, confirm, answer, row, submitOrder }) => {
  const tile = (action: ArmedAction, size: number, words: React.ReactNode) => {
    const picked = armed?.label === action.label;
    const refusal = picked ? undefined : blocked[action.label];
    return (
      <button
        key={action.label}
        type="button"
        className={`${page.pick} ${picked ? page.picked : ""}`}
        aria-label={action.label}
        title={refusal ? `${action.label}: ${refusal}` : action.help}
        aria-pressed={picked}
        aria-disabled={refusal !== undefined || undefined}
        data-testid={`action-${action.label}`}
        onClick={refusal ? undefined : () => arm(picked ? undefined : action)}
      >
        <DiplomacyIcon name={action.icon} size={size} />
        {words}
      </button>
    );
  };
  const amounts = [...new Set(palette.flatMap((a) => a.amount ?? []))];
  const stop = palette.find((a) => a.icon === "grantStop");
  return (
    <>
      {armed && !confirm && <PutDownOnEscape onEscape={() => arm(undefined)} />}
      {confirm ? (
        <ConfirmGrant name={confirm.row.name} ask={confirm.ask} onGive={() => answer(true)} onKeep={() => answer(false)} />
      ) : (
        <div role="group" aria-label="Grant" className={page.grants}>
          <span aria-hidden="true" />
          <span className={page.muted} aria-hidden="true">Once</span>
          <span className={page.muted} aria-hidden="true">Every turn</span>
          {amounts.map((amount, i) => (
            <React.Fragment key={amount}>
              <strong aria-hidden="true">{amount}</strong>
              {palette.filter((a) => a.amount === amount).map((a) => tile(a, SIZES[i] ?? 68, null))}
            </React.Fragment>
          ))}
          {stop && <div className={page.stop}>{tile(stop, 40, "Stop grant")}</div>}
        </div>
      )}
      <p className={page.hint} role="status" data-testid="armed-hint">
        {notice ?? (armed ? `${armed.label}: click the countries.` : "")}
      </p>
      {row && !armed && !confirm && (
        <section className={page.chosen} aria-label={row.name} data-testid="grants-country">
          <h4>
            <NationFlag nationId={row.id} /> {row.name}
          </h4>
          <Feelings row={row} />
          {row.ordered.filter((o) => o.icon.startsWith("grant")).map((o) => (
            <p key={o.id} className={page.row}>
              <DiplomacyIcon name={o.icon} size={32} /> {o.text}
              {o.withdraw && o.withdraw.refusal === undefined && (
                <button type="button" className={page.plain} aria-label={o.withdraw.label} onClick={() => submitOrder(o.withdraw!.order)}>
                  Take back
                </button>
              )}
            </p>
          ))}
          {row.treaties.filter((t) => t.icon === "grantLocked").map((t) => (
            <p key={t.text} className={page.row}>
              <DiplomacyIcon name="grantLocked" size={32} /> {t.text}
            </p>
          ))}
        </section>
      )}
      <div className={page.footer}>
        <p className={page.row} data-testid="promised-grants" title="Promised grants. A grant improves relations; the money leaves our treasury and no country receives it.">
          <DiplomacyIcon name="grant" size={30} /> Promised this turn <strong>{money(promisedGrants(state, nationId))}</strong>
        </p>
        {(!row || armed) && (
          <div role="group" aria-label="Relationship key">
            <p className={page.muted}>The map shows who likes us</p>
            <RelationScale />
          </div>
        )}
      </div>
    </>
  );
};
