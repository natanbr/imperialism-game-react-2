"use client";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CountryId, Order } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { diplomacyRows } from "./diplomacy/diplomacyView";
import { CountryList } from "./diplomacy/CountryList";
import { InfoBand } from "./diplomacy/CountryDetails";
import { OurOrders, type Notice, type PendingConfirm } from "./diplomacy/OurOrders";
import { armedTarget, blockedActions, paletteOf, type ArmedAction } from "./diplomacy/armedAction";
import { ActionPicture } from "./diplomacy/DiplomacyIcons";
import screenStyles from "./diplomacy/DiplomacyScreen.module.css";
import { Modal } from "./Modal";
import { tradePolicyMapView } from "./market/tradePolicyMapView";
import { GoodsAbroad } from "./diplomacy/GoodsAbroad";
import { goodsAbroadNotes } from "./goodsSources";
import { ScreenSwitch, showScreen } from "./card/ScreenSwitch";
import { GoodsPicker, WhoTrades } from "./diplomacy/WhoTrades";
import { traderMap, tradedGoods, tradersOf } from "./diplomacy/whoTradesView";
import type { TradeCommodity } from "@/types/Market";
import { commodityName } from "./gameText";
import switchStyles from "./card/ScreenSwitch.module.css";
import { BuildingBanner } from "./city/BuildingBanner";
import { UI_ART } from "./art/inkArt";
import { DiplomacyWorldMap } from "./diplomacy/DiplomacyWorldMap";
import { ScreenTabs } from "./diplomacy/ScreenTabs";
import { SubjectBand } from "./diplomacy/SubjectBand";
import { MilitaryMap } from "./diplomacy/MilitaryMap";
import { MilitaryBand } from "./diplomacy/MilitaryBand";
import { militaryMapView } from "./diplomacy/militaryMapView";
import { countryName, relationLevel } from "@/engine";
import { screenLabel, worldMapCountries, type DiplomacyScreen } from "./diplomacy/worldMapView";

/**
 * The Diplomacy screen (FR-177, FR-178) laid out like the original's (G12, FR-1067 to FR-1074): the City popups' banner,
 * the screens as file-card tabs on a case, in the case the world map with each screen's information on it beside the
 * countries list, and under them the band of the country whose side is shown (FR-1101). A click on a country, on the map
 * or in the list, shows its side. Our own side holds our orders (FR-1107, owner's answer C to card Q-24): an action
 * picked there is applied by the next click on a country on the map. The controls send orders through submitOrder; the
 * engine decides, and a refusal shows as a toast (FR-569). The screen outlives a close.
 */
export const DiplomacyModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isDiplomacyOpen);
  const close = useGameStore((s) => s.closeDiplomacy);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const rankHistory = useGameStore((s) => s.rankHistory);
  // FR-1107: the action picked on our side, the line on what the last map click did, and a question it opened
  const [armed, setArmed] = useState<ArmedAction | undefined>(undefined);
  const [notice, setNotice] = useState<Notice | undefined>(undefined);
  const [confirm, setConfirm] = useState<PendingConfirm | undefined>(undefined);
  const cursor = useRef<HTMLDivElement>(null);
  // FR-1101 (roadmap I1): the country whose side the screen shows; ours (undefined) by default, where our orders are
  const [subjectChoice, setSubject] = useState<CountryId | undefined>(undefined);
  // FR-1101: each opening starts on our side
  useEffect(() => {
    if (!isOpen) {
      setSubject(undefined);
      setProvince(undefined);
      setArmed(undefined);
      setNotice(undefined);
      setConfirm(undefined);
    }
  }, [isOpen]);
  const [screen, setScreen] = useState<DiplomacyScreen>("info");
  // FR-1688: the good whose traders the Trade screen shows; FR-1690: the Board of Trade opens it on one
  const [good, setGood] = useState<TradeCommodity | undefined>(undefined);
  const target = useGameStore((s) => s.diplomacyTarget);
  useEffect(() => {
    if (!isOpen) setGood(undefined);
    else if (target) {
      setScreen(target.screen);
      setGood(target.good);
      setSubject(undefined);
      setArmed(undefined);
      setNotice(undefined);
      setConfirm(undefined);
    }
  }, [isOpen, target]);
  // FR-1104: the province shown on the Military map
  const [province, setProvince] = useState<string | undefined>(undefined);
  const titleId = useId();
  const panelId = useId();
  const caseId = useId();
  const tabBase = useId();
  const tabId = (id: DiplomacyScreen) => `${tabBase}-screen-${id}`;

  const rows = useMemo(() => (isOpen && nation ? diplomacyRows(game, nation.id) : []), [isOpen, game, nation]);
  const geometry = useMemo(() => (isOpen ? tradePolicyMapView(game) : undefined), [isOpen, game]);
  // A choice from an earlier opening or another game falls back to our side (review: the modal stays mounted)
  const subject = subjectChoice && rows.some((r) => r.id === subjectChoice) ? subjectChoice : nation?.id;
  const ours = subject === nation?.id;
  const countries = useMemo(
    () => (isOpen && nation && subject ? worldMapCountries(game, nation.id, screen, rows, subject) : []),
    [isOpen, game, nation, screen, rows, subject]
  );
  const levels = useMemo(() => {
    const out: Record<string, number | undefined> = {};
    if (isOpen && subject) for (const c of [...game.nations, ...game.minorNations]) out[c.id] = relationLevel(game, subject, c.id);
    return out;
  }, [isOpen, game, subject]);
  const military = useMemo(
    () => (isOpen && nation && screen === "military" ? militaryMapView(game, nation.id) : undefined),
    [isOpen, game, nation, screen]
  );
  const palette = useMemo(() => (isOpen && nation ? paletteOf(game, nation.id, rows, screen) : []), [isOpen, game, nation, rows, screen]);
  // FR-1683: the actions no country can take now
  const blocked = useMemo(() => (nation && palette.length > 0 ? blockedActions(game, nation.id, rows, palette) : {}), [game, nation, rows, palette]);
  // FR-1108: while an action is picked, why it cannot go to each country (absent where it can), or what it does there
  const reach = useMemo(() => {
    const out: Record<string, { refusal?: string; help?: string }> = {};
    if (armed && nation)
      for (const row of rows) {
        const t = armedTarget(game, nation.id, row, armed);
        // review: a toggle in force (a standing boycott) is lifted by the same click, so the map says so
        out[row.id] = { refusal: t.refusal, help: t.lifts ? `lifts the standing ${armed.name.toLowerCase()} with ${row.name}` : t.control?.help };
      }
    return out;
  }, [armed, game, nation, rows]);
  const goods = useMemo(() => (isOpen && nation && ours && screen === "policies" ? tradedGoods(game, nation) : []), [isOpen, game, nation, ours, screen]);
  const traders = useMemo(() => (isOpen && nation && good ? tradersOf(game, nation.id, good) : []), [isOpen, game, nation, good]);
  const shownCountries = useMemo(() => (good && ours && screen === "policies" ? traderMap(countries, traders) : countries), [good, ours, screen, countries, traders]);
  const abroad = useMemo(() => (isOpen && nation ? goodsAbroadNotes(game, nation) : []), [isOpen, game, nation]);

  if (!isOpen) return null;
  // FR-1101: a list tab or a map click chooses whose side is shown; our own tab brings our orders back
  const chooseSubject = (id: CountryId) => {
    setGood(undefined);
    setSubject(id === nation?.id ? undefined : id);
    setProvince(undefined); // FR-1104: the band lists another country's provinces
    setArmed(undefined);
    setNotice(undefined);
    setConfirm(undefined);
  };
  const pickGood = (next: TradeCommodity | undefined) => {
    setArmed(undefined);
    setNotice(undefined);
    setConfirm(undefined);
    setGood(next);
  };
  const arm = (action: ArmedAction | undefined) => {
    if (action) setGood(undefined);
    setArmed(action);
    setNotice(undefined);
    setConfirm(undefined);
  };
  // FR-1107: with an action picked, a map click applies it to the country clicked; without one it shows that country's side
  const applyTo = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!armed || !nation || !row) return;
    const target = armedTarget(game, nation.id, row, armed);
    // FR-1143 (owner 2026-12-11): a refused country shows "not allowed" and its click does nothing (no error notice)
    if (target.refusal !== undefined || !target.control) return;
    if (target.inForce) {
      setNotice({ text: `${armed.name} is already in force with ${row.name}.` });
      setArmed(undefined);
      return;
    }
    if (target.war) {
      setConfirm({ kind: "war", row, order: target.control.order });
      setNotice(undefined);
      return;
    }
    if (target.ask) {
      setConfirm({ kind: "grant", row, order: target.control.order, ask: target.ask });
      setNotice(undefined);
      return;
    }
    const result = submitOrder(target.control.order);
    setNotice(result.ok ? { text: `${armed.name}: ordered for ${row.name}.` } : { text: `${armed.name} for ${row.name}: refused`, refused: true });
    setArmed(undefined);
  };
  const answer = (yes: boolean) => {
    if (!confirm) return;
    // FR-236: the focus goes back to the tile that asked (FR-178's Declare war, FR-422's grant)
    const asked = armed?.label;
    requestAnimationFrame(() => (asked ? document.querySelector<HTMLElement>(`[data-testid="action-${asked}"]`)?.focus() : undefined));
    const name = armed?.name ?? (confirm.kind === "war" ? "Declare war" : "Grant");
    if (yes) {
      const result = submitOrder(confirm.order);
      setNotice(result.ok ? { text: `${name}: ordered for ${confirm.row.name}.` } : { text: `${name} for ${confirm.row.name}: refused`, refused: true });
      setArmed(undefined);
    } else {
      setNotice({ text: `${name} for ${confirm.row.name}: not ordered.` });
    }
    setConfirm(undefined);
  };
  // review: another tab puts the picked action and any open question down, so a map click never sends a hidden screen's order
  const chooseScreen = (next: typeof screen) => {
    setGood(undefined);
    setScreen(next);
    setArmed(undefined);
    setNotice(undefined);
    setConfirm(undefined);
  };
  // FR-1685: a click on an order's badge on the map takes the order back
  const withdraw = ({ what, order }: { what: string; order: Order }) => {
    if (submitOrder(order).ok) setNotice({ text: `${what}: taken back.` });
  };
  const mapSelect = (id: string) => (ours && armed ? applyTo(id) : chooseSubject(id as CountryId));
  // FR-1107: the picked action's picture follows the pointer over the map in place of the cursor
  const follow = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = e.currentTarget;
    if (!cursor.current) return;
    // FR-1143: over a country the action cannot go to, the "not allowed" cursor shows instead of the action's picture
    if (e.target instanceof Element && e.target.closest('[data-armed="refused"]')) {
      cursor.current.style.opacity = "0";
      return;
    }
    // FR-1408: the pointer is in window pixels, the picture's place in the dialog's own, which a large monitor enlarges
    const scale = box.width / at.offsetWidth || 1;
    cursor.current.style.transform = `translate(${(e.clientX - box.left) / scale - at.clientLeft - 4}px, ${(e.clientY - box.top) / scale - at.clientTop - 4}px)`;
    cursor.current.style.opacity = "1";
  };
  const hideCursor = () => {
    if (cursor.current) cursor.current.style.opacity = "0";
  };
  const subjectRow = rows.find((r) => r.id === subject);

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={switchStyles.overlay} className={`${screenStyles.dialog} ${switchStyles.screen}`}>
      <BuildingBanner
        titleId={titleId}
        name={`Diplomacy — ${nation?.name ?? "Unknown"}`}
        art={UI_ART.diplomacy}
        onClose={close}
        closeLabel="Close diplomacy"
        extra={
          nation && (
            <ScreenSwitch current="diplomacy" />
          )
        }
      />

      <div className={screenStyles.body}>
        <ScreenTabs screen={screen} onChoose={chooseScreen} panelId={caseId} tabId={tabId} />
        <div id={caseId} role="tabpanel" aria-labelledby={tabId(screen)} className={screenStyles.case}>
          <div className={screenStyles.mapRow}>
            {nation && military && (
              <div className={screenStyles.mapFrame}>
                <MilitaryMap view={military} subject={ours ? undefined : subject} selectedProvince={province} select={setProvince} />
              </div>
            )}
            {nation && geometry && !military && (
              <div
                className={`${screenStyles.mapFrame} ${ours && armed ? screenStyles.armedFrame : ""}`}
                data-armed={ours && armed ? armed.label : undefined}
                onMouseMove={ours && armed ? follow : undefined}
                onMouseLeave={ours && armed ? hideCursor : undefined}
              >
                <DiplomacyWorldMap
                  geometry={geometry}
                  countries={shownCountries}
                  screenName={screenLabel(screen)}
                  selectedId={confirm?.row.id}
                  select={mapSelect}
                  withdraw={ours ? withdraw : undefined}
                  armed={ours && armed ? { name: armed.name, reach } : undefined}
                />
                {ours && armed && (
                  <div ref={cursor} className={screenStyles.armedCursor} aria-hidden="true" data-testid="armed-cursor">
                    <ActionPicture name={armed.icon} size={40} />
                  </div>
                )}
              </div>
            )}
            {nation && subject && (
              <CountryList
                rows={rows}
                us={{ id: nation.id, name: nation.name }}
                selectedId={subject}
                panelId={panelId}
                onSelect={chooseSubject}
                countries={shownCountries}
                screen={screen}
                levels={levels}
                armed={ours && armed ? { name: armed.name, reach, apply: applyTo } : undefined}
              />
            )}
          </div>
          {nation && subject && military && (
            <MilitaryBand
              view={military}
              viewer={nation.id}
              subject={subject}
              subjectName={countryName(game, subject) ?? subject}
              panelId={panelId}
              selectedProvince={province}
              select={setProvince}
            />
          )}
          {nation && subject && !ours && !military && (
            <SubjectBand
              key={subject}
              state={game}
              viewer={nation.id}
              subject={subject}
              screen={screen}
              panelId={panelId}
              ourName={nation.name}
              info={screen === "info" && subjectRow ? <InfoBand row={subjectRow} state={game} nationId={nation.id} submitOrder={submitOrder} history={rankHistory} /> : undefined}
              onOurs={() => {
                setSubject(undefined);
                // the button leaves with the band: the focus goes to our tab, which now shows our orders
                requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-testid="country-tab-${nation.id}"]`)?.focus());
              }}
            />
          )}
          {nation && ours && !military && (
            <OurOrders
              state={game}
              nationId={nation.id}
              ourName={nation.name}
              rows={rows}
              screen={screen}
              panelId={panelId}
              palette={palette}
              blocked={blocked}
              armed={armed}
              arm={arm}
              notice={notice}
              confirm={confirm}
              answer={answer}
              submitOrder={submitOrder}
              abroad={<GoodsAbroad notes={abroad} />}
              goods={goods.length > 0 ? <GoodsPicker goods={goods} picked={good} pick={pickGood} /> : undefined}
              traders={good && <WhoTrades name={commodityName(good)} good={good} traders={traders} toBoard={() => showScreen("trade")} />}
            />
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DiplomacyModal;
