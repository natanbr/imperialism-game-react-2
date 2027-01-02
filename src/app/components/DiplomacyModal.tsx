"use client";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { countryName, relationLevel, type CountryId, type Order } from "@/engine";
import type { TradeCommodity } from "@/types/Market";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { InkPicture } from "./art/ArtPicture";
import { UI_ART } from "./art/inkArt";
import { ScreenSwitch, showScreen } from "./card/ScreenSwitch";
import switchStyles from "./card/ScreenSwitch.module.css";
import { BuildingBanner } from "./city/BuildingBanner";
import { armedTarget, blockedGrants, grantPalette, type ArmedAction } from "./diplomacy/armedAction";
import { OfferBlock } from "./diplomacy/CountryDetails";
import { CountryList } from "./diplomacy/CountryList";
import { InformationPage, OurPage, TreatiesPage } from "./diplomacy/CountryPage";
import page from "./diplomacy/CountryPage.module.css";
import { DiplomacyIcon } from "./diplomacy/DiplomacyIcons";
import screenStyles from "./diplomacy/DiplomacyScreen.module.css";
import { diplomacyRows } from "./diplomacy/diplomacyView";
import { DiplomacyWorldMap } from "./diplomacy/DiplomacyWorldMap";
import { GoodsAbroad } from "./diplomacy/GoodsAbroad";
import { GrantsPage, type PendingGrant } from "./diplomacy/GrantsPage";
import { MilitaryMap } from "./diplomacy/MilitaryMap";
import { militaryMapView, provincePower } from "./diplomacy/militaryMapView";
import { MilitaryPage } from "./diplomacy/MilitaryPage";
import { PageHeader } from "./diplomacy/PageHeader";
import { ScreenTabs } from "./diplomacy/ScreenTabs";
import { SubjectBand } from "./diplomacy/SubjectBand";
import { TradePage } from "./diplomacy/TradePage";
import { WhoTrades } from "./diplomacy/WhoTrades";
import { traderMap, tradedGoods, tradersOf } from "./diplomacy/whoTradesView";
import { screenLabel, worldMapCountries, type DiplomacyScreen } from "./diplomacy/worldMapView";
import { goodsAbroadNotes } from "./goodsSources";
import { tradePolicyMapView } from "./market/tradePolicyMapView";
import { Modal, useEscapeFirst } from "./Modal";
import { NationFlag } from "./NationFlag";

/** While the list of countries is open, Escape closes it instead of the dialog. */
const CloseOnEscape: React.FC<{ onEscape: () => void }> = ({ onEscape }) => {
  useEscapeFirst(onEscape);
  return null;
};

/**
 * The Diplomacy screen (FR-177, FR-178), as the owner picked it from pictures on 2027-01-02 (FR-1760 to FR-1769), on the
 * minister's desk: the screens as folders at the left, the world map with each screen's information on it, and beside it the page of the country clicked, with
 * all we can do there. Grants are given as in the original: one picked rides the pointer, and each country clicked gets it. The
 * controls send orders through submitOrder; the engine decides, and a refusal shows as a toast (FR-569). The screen outlives
 * a close.
 */
export const DiplomacyModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isDiplomacyOpen);
  const close = useGameStore((s) => s.closeDiplomacy);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const rankHistory = useGameStore((s) => s.rankHistory);
  const target = useGameStore((s) => s.diplomacyTarget);

  const [screen, setScreen] = useState<DiplomacyScreen>("info");
  // FR-1761: the country whose page shows (ours when undefined), and whether the map and the page take its view of the world
  const [subjectChoice, setSubject] = useState<CountryId | undefined>(undefined);
  const [theirs, setTheirs] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // FR-1763: the war question
  const [askingWar, setAskingWar] = useState(false);
  // FR-1764: the grant picked, what the last map click did with it, and the question it opened
  const [armed, setArmed] = useState<ArmedAction | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const [confirm, setConfirm] = useState<(PendingGrant & { order: Order }) | undefined>(undefined);
  const cursor = useRef<HTMLDivElement>(null);
  // FR-1766: Trade by good in place of by country, and the good picked there
  const [byGood, setByGood] = useState(false);
  const [good, setGood] = useState<TradeCommodity | undefined>(undefined);
  // FR-1104: the province shown on the Military map
  const [province, setProvince] = useState<string | undefined>(undefined);
  const listButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const caseId = useId();
  const pageId = useId();
  const nameId = useId();
  const tabBase = useId();
  const tabId = (id: DiplomacyScreen) => `${tabBase}-screen-${id}`;

  const rows = useMemo(() => (isOpen && nation ? diplomacyRows(game, nation.id) : []), [isOpen, game, nation]);

  /** Puts down what belongs to the page that is left: a picked grant, a question, the list. */
  const clear = () => {
    setArmed(undefined);
    setNotice(undefined);
    setConfirm(undefined);
    setAskingWar(false);
    setListOpen(false);
    setProvince(undefined);
  };
  // Each opening starts on the country whose offer waits for an answer (FR-410), else on ours; FR-1690: the Board of Trade
  // opens it on a good
  useEffect(() => {
    clear();
    setTheirs(false);
    if (!isOpen) return;
    const state = useGameStore.getState();
    const us = selectActiveNation(state);
    setSubject(target || !us ? undefined : diplomacyRows(state.game, us.id).find((r) => r.offers.length > 0)?.id);
    setByGood(!!target?.good);
    setGood(target?.good);
    if (target) setScreen(target.screen);
  }, [isOpen, target]);

  const geometry = useMemo(() => (isOpen ? tradePolicyMapView(game) : undefined), [isOpen, game]);
  // A choice from another game falls back to our country (review: the modal stays mounted)
  const row = subjectChoice === undefined ? undefined : rows.find((r) => r.id === subjectChoice);
  const subject = row?.id ?? nation?.id;
  const ours = row === undefined;
  const goodsView = screen === "policies" && byGood;
  // Another country's view of the world: on the three screens that have one
  const pointOfView = theirs && !ours && !goodsView && (screen === "overtures" || screen === "grants" || screen === "policies");
  const viewOf = pointOfView ? subject : nation?.id;
  const countries = useMemo(() => (isOpen && nation && viewOf ? worldMapCountries(game, nation.id, screen, rows, viewOf) : []), [isOpen, game, nation, screen, rows, viewOf]);
  const levels = useMemo(() => {
    const out: Record<string, number | undefined> = {};
    if (isOpen && viewOf) for (const c of [...game.nations, ...game.minorNations]) out[c.id] = relationLevel(game, viewOf, c.id);
    return out;
  }, [isOpen, game, viewOf]);
  const military = useMemo(() => (isOpen && nation && screen === "military" ? militaryMapView(game, nation.id) : undefined), [isOpen, game, nation, screen]);
  const palette = useMemo(() => (isOpen && nation && screen === "grants" ? grantPalette(game, nation.id, rows) : []), [isOpen, game, nation, rows, screen]);
  // FR-1683: the grants no country can take now
  const blocked = useMemo(() => (nation ? blockedGrants(game, nation.id, rows, palette) : {}), [game, nation, rows, palette]);
  // FR-1108: while a grant is picked, why it cannot go to each country (absent where it can), or what it does there
  const reach = useMemo(() => {
    const out: Record<string, { refusal?: string; help?: string }> = {};
    if (armed && nation)
      for (const r of rows) {
        const t = armedTarget(game, nation.id, r, armed);
        out[r.id] = { refusal: t.refusal, help: t.lifts ? "takes this turn's grant back" : armed.help };
      }
    return out;
  }, [armed, game, nation, rows]);
  const goods = useMemo(() => (isOpen && nation && goodsView ? tradedGoods(game, nation) : []), [isOpen, game, nation, goodsView]);
  const traders = useMemo(() => (isOpen && nation && goodsView && good ? tradersOf(game, nation.id, good) : []), [isOpen, game, nation, goodsView, good]);
  const shownCountries = useMemo(() => (goodsView && good ? traderMap(countries, traders, good) : countries), [goodsView, good, countries, traders]);
  const abroad = useMemo(() => (isOpen && nation ? goodsAbroadNotes(game, nation) : []), [isOpen, game, nation]);

  if (!isOpen) return null;

  const chooseCountry = (id: CountryId) => {
    clear();
    setByGood(false);
    setSubject(id === nation?.id ? undefined : id);
    if (id === nation?.id) setTheirs(false);
  };
  // review: another tab puts the picked grant and any open question down, so a map click never sends a hidden screen's order
  const chooseScreen = (next: DiplomacyScreen) => {
    clear();
    setScreen(next);
  };
  const arm = (action: ArmedAction | undefined) => {
    setArmed(action);
    setNotice(undefined);
    setConfirm(undefined);
  };
  // FR-1764: the picked grant goes to the country clicked and stays on the pointer for the next one
  const applyTo = (id: string) => {
    const to = rows.find((r) => r.id === id);
    if (!armed || !nation || !to) return;
    const there = armedTarget(game, nation.id, to, armed);
    // FR-1143 (owner 2026-12-11): a refused country shows "not allowed" and its click does nothing (no error notice)
    if (there.refusal !== undefined || !there.control) return;
    if (there.ask) {
      setConfirm({ row: to, order: there.control.order, ask: there.ask });
      setNotice(undefined);
      return;
    }
    if (submitOrder(there.control.order).ok) setNotice(there.lifts ? `${armed.label}: taken back from ${to.name}.` : `${armed.label}: ordered for ${to.name}.`);
  };
  const answer = (yes: boolean) => {
    if (!confirm || !armed) return;
    const label = armed.label;
    // FR-236: the focus goes back to the grant that asked (FR-422)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-testid="action-${label}"]`)?.focus());
    const ordered = yes && submitOrder(confirm.order).ok;
    setNotice(ordered ? `${label}: ordered for ${confirm.row.name}.` : `${label} for ${confirm.row.name}: not ordered.`);
    setConfirm(undefined);
  };
  const mapSelect = (id: string) => (armed ? applyTo(id) : chooseCountry(id as CountryId));
  const listedOnOurs = (id: string) => {
    const p = military?.provinces.find((x) => x.id === id);
    return !!p && (p.ownerId === nation?.id || p.ours > 0);
  };
  const selectProvince = (id: string) => {
    const owner = military?.provinces.find((p) => p.id === id)?.ownerId;
    // On our own page a row may lie abroad (our army there): the page stays, the map shows the province
    if (owner && !(ours && listedOnOurs(id))) setSubject(owner === nation?.id ? undefined : owner);
    setProvince(id);
  };
  // FR-1107: the picked grant's picture follows the pointer over the map in place of the cursor
  const follow = (e: React.MouseEvent<HTMLDivElement>) => {
    const at = e.currentTarget;
    const box = at.getBoundingClientRect();
    if (!cursor.current) return;
    // FR-1143: over a country the grant cannot go to, the "not allowed" cursor shows instead of the picture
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

  // The Grants palette and Trade by good are pages of no one country
  const ownPage = !pointOfView && (screen === "grants" || goodsView);
  const closeList = () => {
    setListOpen(false);
    listButton.current?.focus();
  };
  const headerButtons = nation && (
    <>
      {!ours && !goodsView && screen !== "info" && screen !== "military" && (
        <button type="button" className={page.plain} aria-label="Their view" aria-pressed={pointOfView} title={pointOfView ? "Back to our view of the world" : `The world as ${row!.name} sees it`} data-testid="their-view" onClick={() => {
          arm(undefined);
          setAskingWar(false);
          setTheirs(!pointOfView);
        }}>
          <DiplomacyIcon name="world" size={20} />
          <span className={page.buttonWords}>Their view</span>
        </button>
      )}
      {!ours && !ownPage && (
        <button type="button" className={page.plain} aria-label={`Our country (${nation.name})`} title={`Our country (${nation.name})`} data-testid="our-country" onClick={() => {
          chooseCountry(nation.id);
          // the button leaves with the page: the focus goes to the list's button, which stays
          requestAnimationFrame(() => listButton.current?.focus());
        }}>
          <NationFlag nationId={nation.id} size="large" />
        </button>
      )}
      <button ref={listButton} type="button" className={page.plain} aria-label="All countries" title="All countries" aria-expanded={listOpen} data-testid="country-list-button" onClick={() => setListOpen(!listOpen)}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M3 5 H17 M3 10 H17 M3 15 H17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>
    </>
  );

  const pageBody = () => {
    if (!nation || !subject) return null;
    const shared = row && { row, state: game, nationId: nation.id, submitOrder };
    if (military)
      return <MilitaryPage view={military} viewer={nation.id} subject={subject} subjectName={countryName(game, subject) ?? subject} selectedProvince={province} power={province ? provincePower(game, nation.id, province) : undefined} select={selectProvince} />;
    if (pointOfView) return <SubjectBand state={game} viewer={nation.id} subject={subject} screen={screen} />;
    if (screen === "grants")
      return <GrantsPage state={game} nationId={nation.id} palette={palette} blocked={blocked} armed={armed} arm={arm} notice={notice} confirm={confirm} answer={answer} row={row} submitOrder={submitOrder} />;
    if (goodsView) return <WhoTrades goods={goods} picked={good} pick={setGood} traders={traders} showCountry={chooseCountry} toBoard={() => showScreen("trade")} />;
    if (!shared) return <OurPage state={game} nationId={nation.id} screen={screen} abroad={<GoodsAbroad notes={abroad} />} />;
    if (screen === "info") return <InformationPage {...shared} history={rankHistory} />;
    if (screen === "overtures") return <TreatiesPage key={shared.row.id} {...shared} asking={askingWar} ask={setAskingWar} />;
    return <TradePage {...shared} />;
  };

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={switchStyles.overlay} className={`${screenStyles.dialog} ${switchStyles.screen}`}>
      <BuildingBanner titleId={titleId} name={`Diplomacy — ${nation?.name ?? "Unknown"}`} art={UI_ART.diplomacy} onClose={close} closeLabel="Close diplomacy" extra={nation && <ScreenSwitch current="diplomacy" />} />
      <div className={screenStyles.body}>
        <div className={screenStyles.edge}>
          <div className={screenStyles.props} aria-hidden="true">
            <InkPicture src={UI_ART.center} alt="" size={88} />
            <InkPicture src={UI_ART.dashboard} alt="" size={96} />
          </div>
          <ScreenTabs screen={screen} onChoose={chooseScreen} panelId={caseId} tabId={tabId} />
        </div>
        <div id={caseId} role="tabpanel" aria-labelledby={tabId(screen)} className={screenStyles.case}>
          {nation && military && (
            <div className={screenStyles.mapFrame}>
              <MilitaryMap view={military} selectedProvince={province} select={selectProvince} />
            </div>
          )}
          {nation && geometry && !military && (
            <div className={`${screenStyles.mapFrame} ${armed ? screenStyles.armedFrame : ""}`} data-armed={armed?.label} onMouseMove={armed ? follow : undefined} onMouseLeave={armed ? hideCursor : undefined}>
              <DiplomacyWorldMap
                geometry={geometry}
                countries={shownCountries}
                screenName={screenLabel(screen)}
                soft={screen !== "grants"}
                selectedId={confirm?.row.id ?? (armed || goodsView ? undefined : subject)}
                select={mapSelect}
                withdraw={pointOfView ? undefined : ({ order }) => submitOrder(order)}
                armed={armed ? { name: armed.label, reach } : undefined}
              />
              {armed && (
                <div ref={cursor} className={screenStyles.armedCursor} aria-hidden="true" data-testid="armed-cursor">
                  <DiplomacyIcon name={armed.icon} size={46} />
                  {armed.amount && <span>{armed.amount}</span>}
                </div>
              )}
            </div>
          )}
          {nation && subject && (
            <section id={pageId} aria-labelledby={nameId} className={page.page} data-testid={`page-${ownPage ? screen : subject}`}>
              {screen === "policies" && (
                <div role="group" aria-label="Trade view" className={page.switch}>
                  <button type="button" aria-pressed={!byGood} onClick={() => setByGood(false)}>
                    <DiplomacyIcon name="world" size={26} /> By country
                  </button>
                  <button type="button" aria-pressed={byGood} onClick={() => {
                    clear();
                    setByGood(true);
                  }}>
                    <DiplomacyIcon name="trade" size={26} /> By good
                  </button>
                </div>
              )}
              <PageHeader
                nameId={nameId}
                country={ownPage ? undefined : { id: subject, name: countryName(game, subject) ?? subject }}
                title={goodsView ? "Who trades it" : "Grants"}
                kind={ownPage ? undefined : pointOfView ? "Their view of the world" : (row?.kind ?? "Our country")}
              >
                {headerButtons}
              </PageHeader>
              {listOpen && (
                <div className={page.listPopup}>
                  <CloseOnEscape onEscape={closeList} />
                  <CountryList
                    rows={rows}
                    us={{ id: nation.id, name: nation.name }}
                    selectedId={subject}
                    panelId={pageId}
                    onSelect={(id, how) => {
                      chooseCountry(id);
                      if (how === "key") setListOpen(true);
                      else requestAnimationFrame(() => listButton.current?.focus());
                    }}
                    countries={shownCountries}
                    screen={screen}
                    levels={levels}
                    armed={armed ? { name: armed.label, reach, apply: applyTo } : undefined}
                  />
                </div>
              )}
              <div className={page.content}>
                {row && !pointOfView && !ownPage && row.offers.map((offer) => <OfferBlock key={offer.id} offer={offer} submitOrder={submitOrder} />)}
                {pageBody()}
              </div>
            </section>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DiplomacyModal;
