"use client";
import React, { useEffect, useRef } from "react";
import type { Order, ValidationResult } from "@/engine";
import type { RankRecord } from "@/store/rankHistory";
import type { GameState } from "@/types/GameState";
import { InkPicture } from "../art/ArtPicture";
import { goodsArt } from "../art/inkArt";
import { settledIndustryPlacing } from "../market/diplomaticMapView";
import { NationFlag } from "../NationFlag";
import { ConfirmWar, Fact, Feelings } from "./CountryDetails";
import { shopWindow, treatySteps, warStep, type GoodView, type TreatyStep } from "./countryPageView";
import { DiplomacyIcon, TreatyRoll } from "./DiplomacyIcons";
import { ourFacts, type CountryRowView } from "./diplomacyView";
import { subjectBand } from "./subjectView";
import { SubjectParts } from "./SubjectBand";
import { countryInfo, MAJOR_EXPORTS, type DiplomacyScreen } from "./worldMapView";
import page from "./CountryPage.module.css";

export type Submit = (order: Order) => ValidationResult;

interface PageProps {
  row: CountryRowView;
  state: GameState;
  nationId: string;
  submitOrder: Submit;
}

/**
 * FR-1763: one step of friendship as a card: signed; open, with its price and "Offer"; ordered, with "Take back"; or faint, with
 * what it still needs (at war the war card says it once for all; never a button that would be refused, owner 2026-12-11).
 */
const StepCard: React.FC<{ step: TreatyStep; submitOrder: Submit; atWar?: boolean }> = ({ step, submitOrder, atWar }) => {
  const { name, state, cost, purpose, control, withdraw } = step;
  return (
    <li className={`${page.step} ${state === "open" || state === "ordered" ? page.stepOpen : ""} ${state === "later" ? page.stepLater : ""}`} data-testid={`step-${name}`} data-state={state} title={control.help}>
      <TreatyRoll name={step.overture} width={78} />
      <div className={page.stepWords}>
        <p className={page.stepName}>
          {name}
          {state === "signed" && <span className={page.tag}>signed</span>}
          {state === "ordered" && <span className={page.tag}>at End Turn</span>}
          {(state === "open" || state === "later") && cost && <span className={page.cost}>{cost}</span>}
        </p>
        <p className={state === "later" && !atWar ? page.laterPurpose : undefined}>{purpose}</p>
        {state === "later" && (
          <p className={atWar ? page.srOnly : page.needs} data-testid="step-needs">
            {control.refusal}
          </p>
        )}
      </div>
      {state === "open" && (
        <button type="button" className={page.brass} aria-label={`Offer ${name}`} title={control.help} data-testid={`action-${name}`} onClick={() => submitOrder(control.order)}>
          Offer
        </button>
      )}
      {state === "ordered" && withdraw && withdraw.refusal === undefined && (
        <button type="button" className={page.plain} aria-label={withdraw.label} data-testid={`take-back-${name}`} onClick={() => submitOrder(withdraw.order)}>
          Take back
        </button>
      )}
    </li>
  );
};

/**
 * FR-1763 (owner 2027-01-02: "moving the declare war to more visible place (perhaps similar to the "offer" card?)"): a card of
 * the steps' own size, red, with its button; it asks before it orders (FR-178). At war it offers peace.
 */
const WarCard: React.FC<PageProps & { asking: boolean; ask: (on: boolean) => void }> = ({ row, state, submitOrder, asking, ask }) => {
  const { atWar, step } = warStep(state, row);
  const button = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // FR-236: the question answered, the focus goes back to where it came from
  useEffect(() => {
    if (asked.current && !asking) button.current?.focus();
    asked.current = asking;
  }, [asking]);
  if (!step) return null;
  const { control, withdraw } = step;
  const war = step.overture === "war";
  if (asking && war && control.refusal === undefined)
    return (
      <ConfirmWar
        name={row.name}
        breaks={row.brokenByWar}
        onMinor={row.warOnMinor}
        onDeclare={() => {
          submitOrder(control.order);
          ask(false);
        }}
        onKeepPeace={() => ask(false)}
      />
    );
  return (
    <div role="group" aria-label={war ? "War" : "Peace"} className={`${page.step} ${page.warCard} ${step.state === "later" ? page.warLater : ""}`} data-testid={`step-${step.name}`} data-state={step.state} title={control.help}>
      <TreatyRoll name={step.overture} width={78} />
      <div className={page.stepWords}>
        <p className={page.stepName}>
          {war ? "War" : "At war"}
          {step.state === "ordered" && <span className={page.tag}>at End Turn</span>}
        </p>
        <p>{step.state === "later" ? control.refusal : `${atWar ? `${atWar.replace("At war since", "Since")}. ` : ""}${step.purpose}`}</p>
      </div>
      {step.state === "open" && (
        <button ref={button} type="button" className={war ? page.danger : page.brass} title={control.help} data-testid={`action-${step.name}`} onClick={() => (war ? ask(true) : submitOrder(control.order))}>
          {step.name}
        </button>
      )}
      {step.state === "ordered" && withdraw && withdraw.refusal === undefined && (
        <button ref={button} type="button" className={page.plain} aria-label={withdraw.label} data-testid={`take-back-${step.name}`} onClick={() => submitOrder(withdraw.order)}>
          Take back
        </button>
      )}
    </div>
  );
};

/** FR-1763: the Treaties page: how they feel about us, the steps of friendship, and war or peace. */
export const TreatiesPage: React.FC<PageProps & { asking: boolean; ask: (on: boolean) => void }> = (props) => (
  <>
    <Feelings row={props.row} />
    <ul className={page.ladder} aria-label="Treaties">
      {treatySteps(props.state, props.row).map((step) => (
        <StepCard key={step.name} step={step} submitOrder={props.submitOrder} atWar={props.row.treaties.some((t) => t.war)} />
      ))}
    </ul>
    <div className={page.war}>
      <WarCard {...props} />
    </div>
  </>
);

/** Goods with their units, a picture each; a dash where there are none. */
export const GoodsColumn: React.FC<{ title: string; goods: readonly GoodView[] }> = ({ title, goods }) => (
  <div role="group" aria-label={title} className={page.goodsColumn}>
    <h4>{title}</h4>
    {goods.length === 0 ? (
      <p className={page.muted}>Nothing</p>
    ) : (
      <ul>
        {goods.map(({ good, name, units }) => (
          <li key={good} data-good={good} title={`${units} ${name}`}>
            <InkPicture src={goodsArt(good)} alt="" size={34} />
            <strong>{units}</strong> <span>{name}</span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

/** The treaties the page shows as pictures with a caption; the start treaties say so in the tooltip (FR-240). */
const TreatyPictures: React.FC<{ row: CountryRowView }> = ({ row }) => (
  <ul className={page.treaties} aria-label="Between us">
    {row.treaties.length === 0 && (
      <li className={page.muted} data-testid="treaty">
        No treaties
      </li>
    )}
    {row.treaties.map((t) => (
      <li key={t.text} data-testid="treaty" title={t.title ? `${t.text}. ${t.title}` : t.text}>
        <TreatyRoll name={t.icon} width={68} />
        <span>
          {t.text}
          {t.note && <span className={page.srOnly}> {t.note}</span>}
        </span>
      </li>
    ))}
  </ul>
);

/** FR-1762: the Information page: how they feel about us, the country in figures, what stands between us, its goods, its vote, and the next step. */
export const InformationPage: React.FC<PageProps & { history?: readonly RankRecord[] }> = ({ row, state, nationId, submitOrder, history }) => {
  const info = countryInfo(state, nationId, row.id);
  const placing = row.kind === "Great Power" ? settledIndustryPlacing(state, history, row.id) : undefined;
  const strength = row.strength.map((f) => (placing && f.term === "Industry" ? { ...f, value: `${f.value}, ${placing}` } : f));
  const facts = info.military ? [strength[0], { term: "Military", value: info.military }, ...strength.slice(1)] : strength;
  const { sells, buys, lastTurn } = shopWindow(state, row);
  const next = treatySteps(state, row).find((s) => s.state === "open" || s.state === "ordered");
  return (
    <>
      <Feelings row={row} />
      <dl className={page.facts}>
        {facts.map((fact) => (
          <Fact key={fact.term} {...fact} />
        ))}
        {info.favoured && (
          <Fact term="Trades most with" value={info.favoured.us ? "us" : info.favoured.name}>
            <NationFlag nationId={info.favoured.id} />
          </Fact>
        )}
      </dl>
      <TreatyPictures row={row} />
      {next && (
        <ul className={page.ladder} aria-label="Next step">
          <StepCard step={next} submitOrder={submitOrder} />
        </ul>
      )}
      {(sells.length > 0 || buys.length > 0) && (
        <div className={page.goodsPair} title={lastTurn ? "Its orders of the last turn" : undefined}>
          <GoodsColumn title="Sells" goods={sells.slice(0, MAJOR_EXPORTS)} />
          <GoodsColumn title="Buys" goods={buys.slice(0, MAJOR_EXPORTS)} />
        </div>
      )}
      {row.vote && row.votePoints && (
        <div className={page.vote} title={row.vote}>
          <DiplomacyIcon name="vote" size={36} />
          <div>
            <span className={page.muted}>Council vote</span>
            <span className={page.votePoints} aria-hidden="true">
              {row.votePoints.map(({ id, points }) => (
                <span key={id}>
                  <NationFlag nationId={id} />
                  {points}
                </span>
              ))}
            </span>
          </div>
          <span className={page.srOnly} data-testid="council-vote">
            {row.vote}
          </span>
        </div>
      )}
    </>
  );
};

/** FR-1761: our own country's page: our figures and the goods we lack (Information), our treaties or our trade policies, and how to go on. */
export const OurPage: React.FC<{ state: GameState; nationId: string; screen: DiplomacyScreen; abroad?: React.ReactNode }> = ({ state, nationId, screen, abroad }) => (
  <>
    <p className={page.hint}>{screen === "overtures" ? "Click a country to offer it a treaty." : screen === "policies" ? "Click a country to see what it trades and to set our subsidy." : "Click a country to see its page."}</p>
    {screen === "info" && (
      <dl className={page.facts}>
        {ourFacts(state, nationId).map((f) => (
          <Fact key={f.term} {...f} />
        ))}
      </dl>
    )}
    <SubjectParts parts={subjectBand(state, nationId, nationId, screen === "policies" ? "policies" : "overtures").parts} />
    {screen === "info" && abroad}
  </>
);
