"use client";
import React, { useId } from "react";
import type { GameState } from "@/types/GameState";
import { NationFlag } from "../NationFlag";
import { useSliderDraft } from "../useSliderDraft";
import { GoodsColumn, type Submit } from "./CountryPage";
import { shopWindow } from "./countryPageView";
import { DiplomacyIcon, TreatyRoll } from "./DiplomacyIcons";
import { policyButtons, subsidyPriceText, type CountryRowView, type PolicyToggleView } from "./diplomacyView";
import type { DiplomacyIconName } from "./iconNames";
import { countryInfo } from "./worldMapView";
import page from "./CountryPage.module.css";

interface Props {
  row: CountryRowView;
  state: GameState;
  nationId: string;
  submitOrder: Submit;
}

/** FR-1765: our subsidy on a slider of the seven steps; it orders once, on release, and a click on a step's figure orders it too. */
const Subsidy: React.FC<Props> = ({ row, state, nationId, submitOrder }) => {
  const nameId = useId();
  const whyId = useId();
  const { steps } = policyButtons(state, nationId, row);
  const now = Math.max(0, steps.findIndex((s) => s.pressed));
  const { input, shown, setDraft, commit } = useSliderDraft(now, (at) => submitOrder(steps[at].order));
  // The steps share their refusal (no consulate, at war): said once, and the slider stands still
  const refusal = steps.find((s, i) => i !== now && s.refusal !== undefined)?.refusal;
  const percent = steps[shown].value;
  return (
    <div role="group" aria-labelledby={nameId} className={`${page.subsidy} ${refusal ? page.stepLater : ""}`}>
      <h4 className={page.partTitle}>
        <DiplomacyIcon name="subsidy25" size={32} />
        <span id={nameId}>Our subsidy</span>
        <strong className={page.end}>{percent}%</strong>
      </h4>
      <input
        ref={input}
        type="range"
        className={page.slider}
        style={{ "--fill": `${(shown / (steps.length - 1)) * 100}%` } as React.CSSProperties}
        min={0}
        max={steps.length - 1}
        value={shown}
        disabled={refusal !== undefined}
        aria-labelledby={nameId}
        aria-describedby={whyId}
        aria-valuetext={`${percent}%`}
        title={refusal ?? steps[shown].help}
        onChange={(event) => {
          // The release's change event is the hook's native listener's; here only the steps of a drag
          if (event.nativeEvent.type === "change") return;
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <div className={page.ticks}>
        {steps.map((s, i) => (
          <button
            key={s.value}
            type="button"
            tabIndex={-1}
            className={i === shown ? page.tickNow : undefined}
            aria-label={s.label}
            aria-pressed={s.pressed}
            aria-disabled={s.refusal !== undefined || undefined}
            title={s.refusal ? `${s.label}: ${s.refusal}` : s.help}
            data-testid={`action-${s.label}`}
            onClick={s.refusal || s.pressed ? undefined : () => submitOrder(s.order)}
          >
            {s.value}%
          </button>
        ))}
      </div>
      <p id={whyId} className={refusal ? page.needs : undefined} data-testid="subsidy-words">
        {refusal ?? subsidyPriceText(state, row.id, percent)}
      </p>
    </div>
  );
};

/** One way to stop trade: its picture, what it stops, and its button, which lifts it again while it stands. */
const StopCard: React.FC<{ toggle: PolicyToggleView; icon: DiplomacyIconName; words: string; submitOrder: Submit }> = ({ toggle, icon, words, submitOrder }) => {
  const refused = toggle.refusal !== undefined;
  return (
    <li className={page.row} title={toggle.help}>
      <TreatyRoll name={icon} width={64} />
      <span>{words}</span>
      <button
        type="button"
        className={`${page.end} ${toggle.pressed ? page.danger : page.plain}`}
        aria-label={toggle.pressed ? `Lift the ${toggle.label.toLowerCase()}` : toggle.label}
        aria-pressed={toggle.pressed}
        aria-disabled={refused || undefined}
        title={refused ? `${toggle.label}: ${toggle.refusal}` : toggle.help}
        data-testid={`action-${toggle.label}`}
        onClick={refused ? undefined : () => submitOrder(toggle.order)}
      >
        {toggle.pressed ? "Lift" : toggle.label}
      </button>
    </li>
  );
};

/** FR-1765 (owner 2027-01-02: "trade: option 2"): the country as a shop window: what it sells and buys, whom it deals with first, our subsidy, and a boycott. */
export const TradePage: React.FC<Props> = (props) => {
  const { row, state, nationId, submitOrder } = props;
  const { sells, buys, lastTurn } = shopWindow(state, row);
  const { favoured } = countryInfo(state, nationId, row.id);
  const { boycott, colonyBoycott, totalBoycott } = policyButtons(state, nationId, row);
  const colony = row.treaties.find((t) => t.icon === "empire");
  return (
    <>
      {colony ? (
        <p className={page.row}>
          <TreatyRoll name="empire" width={64} /> {colony.text}
        </p>
      ) : (
        <div className={page.goodsPair} title={lastTurn ? "Its orders of the last turn" : undefined}>
          <GoodsColumn title={lastTurn ? "Offered last turn" : "Sells"} goods={sells} />
          <GoodsColumn title={lastTurn ? "Wanted last turn" : "Buys"} goods={buys} />
        </div>
      )}
      {favoured && (
        <p className={page.row} data-testid="favoured">
          <DiplomacyIcon name="favoured" size={42} /> Trades first with <NationFlag nationId={favoured.id} /> <strong>{favoured.us ? "us" : favoured.name}</strong>
        </p>
      )}
      <Subsidy key={row.id} {...props} />
      <ul className={page.stops} aria-label="Boycott">
        <StopCard toggle={boycott} icon="boycott" words="All trade between us" submitOrder={submitOrder} />
        {colonyBoycott && <StopCard toggle={colonyBoycott} icon="colonyBoycott" words="Their land in our colonies" submitOrder={submitOrder} />}
        {totalBoycott && <StopCard toggle={totalBoycott} icon="totalBoycott" words="Both" submitOrder={submitOrder} />}
      </ul>
    </>
  );
};
