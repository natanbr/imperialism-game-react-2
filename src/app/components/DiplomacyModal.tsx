"use client";
import React, { useEffect, useId, useMemo, useState } from "react";
import type { CountryId } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { money } from "./gameText";
import { diplomacyRows } from "./diplomacy/diplomacyView";
import { CountryList } from "./diplomacy/CountryList";
import { CountryDetails } from "./diplomacy/CountryDetails";
import styles from "./diplomacy/Diplomacy.module.css";
import screenStyles from "./diplomacy/DiplomacyScreen.module.css";
import { Modal } from "./Modal";
import { tradePolicyMapView } from "./market/tradePolicyMapView";
import { GoodsAbroad } from "./diplomacy/GoodsAbroad";
import { goodsAbroadNotes } from "./goodsSources";
import { BuildingBanner } from "./city/BuildingBanner";
import { UI_ART } from "./art/inkArt";
import { DiplomacyWorldMap } from "./diplomacy/DiplomacyWorldMap";
import { ScreenTabs } from "./diplomacy/ScreenTabs";
import { SubjectBand } from "./diplomacy/SubjectBand";
import { relationLevel } from "@/engine";
import { screenLabel, worldMapCountries, type DiplomacyScreen } from "./diplomacy/worldMapView";

/**
 * The Diplomacy screen (FR-177, FR-178) laid out like the original's (G12, FR-1067 to FR-1074): the City popups' banner,
 * four screens as file-card tabs on a case (Information, Diplomatic overtures, Foreign grants, Trade policies), in the case
 * the world map in clear flag colours (FR-1068, or relationship colours for grants) with each screen's information on it
 * (FR-1069) beside the slim countries list (FR-237), and under them the selected country's band: its information or the
 * screen's icon buttons, with its offers and this turn's orders at the right. The controls send orders through
 * submitOrder; the engine decides, and a refusal shows as a toast (FR-569). The selection and the screen outlive a close,
 * so the screen opens again where it was left (the first country the first time).
 */
export const DiplomacyModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isDiplomacyOpen);
  const close = useGameStore((s) => s.closeDiplomacy);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const rankHistory = useGameStore((s) => s.rankHistory);
  const [selectedId, setSelectedId] = useState<CountryId | undefined>(undefined);
  // FR-1101 (roadmap I1): the country whose side the screen shows; ours (undefined) by default, where our orders are
  const [subjectChoice, setSubject] = useState<CountryId | undefined>(undefined);
  // FR-1101: each opening starts on our side
  useEffect(() => {
    if (!isOpen) setSubject(undefined);
  }, [isOpen]);
  const [screen, setScreen] = useState<DiplomacyScreen>("info");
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
  const abroad = useMemo(() => (isOpen && nation ? goodsAbroadNotes(game, nation) : []), [isOpen, game, nation]);

  if (!isOpen) return null;
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];
  // FR-1101: a list tab chooses whose side is shown; our own tab brings our orders back
  const chooseSubject = (id: CountryId) => setSubject(id === nation?.id ? undefined : id);
  // FR-1101 (card Q-24, recommended answer): on our side a map click picks the country our orders go to; on another
  // country's side it shows that country's side
  const mapSelect = (id: string) => (ours ? setSelectedId(id as CountryId) : chooseSubject(id as CountryId));

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={styles.overlay} className={screenStyles.dialog}>
      <BuildingBanner
        titleId={titleId}
        name={`Diplomacy — ${nation?.name ?? "Unknown"}`}
        art={UI_ART.diplomacy}
        onClose={close}
        closeLabel="Close diplomacy"
        extra={
          nation && (
            <span className={screenStyles.cash} data-testid="diplomacy-cash">
              Cash: <strong>{money(nation.treasury)}</strong>
            </span>
          )
        }
      />

      <div className={screenStyles.body}>
        <ScreenTabs screen={screen} onChoose={setScreen} panelId={caseId} tabId={tabId} />
        <div id={caseId} role="tabpanel" aria-labelledby={tabId(screen)} className={screenStyles.case}>
          <div className={screenStyles.mapRow}>
            {nation && geometry && (
              <div className={screenStyles.mapFrame}>
                <DiplomacyWorldMap
                  geometry={geometry}
                  countries={countries}
                  screenName={screenLabel(screen)}
                  selectedId={ours ? selected?.id : undefined}
                  select={mapSelect}
                />
              </div>
            )}
            {nation && subject && (
              <CountryList
                rows={rows}
                us={{ id: nation.id, name: nation.name }}
                selectedId={subject}
                panelId={panelId}
                onSelect={chooseSubject}
                countries={countries}
                screen={screen}
                levels={levels}
              />
            )}
          </div>
          {nation && subject && !ours && (
            <SubjectBand
              key={subject}
              state={game}
              viewer={nation.id}
              subject={subject}
              screen={screen}
              panelId={panelId}
              ourName={nation.name}
              onOurs={() => {
                setSubject(undefined);
                // the button leaves with the band: the focus goes to our tab, which now shows our orders
                requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-testid="country-tab-${nation.id}"]`)?.focus());
              }}
            />
          )}
          {nation && selected && ours && (
            <CountryDetails
              key={selected.id}
              row={selected}
              state={game}
              nationId={nation.id}
              submitOrder={submitOrder}
              panelId={panelId}
              screen={screen}
              history={rankHistory}
              abroad={<GoodsAbroad notes={abroad} />}
            />
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DiplomacyModal;
