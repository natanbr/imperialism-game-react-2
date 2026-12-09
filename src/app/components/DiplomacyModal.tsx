"use client";
import React, { useId, useMemo, useState } from "react";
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
  const [screen, setScreen] = useState<DiplomacyScreen>("info");
  const titleId = useId();
  const panelId = useId();
  const caseId = useId();
  const tabBase = useId();
  const tabId = (id: DiplomacyScreen) => `${tabBase}-screen-${id}`;

  const rows = useMemo(() => (isOpen && nation ? diplomacyRows(game, nation.id) : []), [isOpen, game, nation]);
  const geometry = useMemo(() => (isOpen ? tradePolicyMapView(game) : undefined), [isOpen, game]);
  const countries = useMemo(() => (isOpen && nation ? worldMapCountries(game, nation.id, screen, rows) : []), [isOpen, game, nation, screen, rows]);
  const abroad = useMemo(() => (isOpen && nation ? goodsAbroadNotes(game, nation) : []), [isOpen, game, nation]);

  if (!isOpen) return null;
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];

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
                  selectedId={selected?.id}
                  select={(id) => setSelectedId(id as CountryId)}
                />
              </div>
            )}
            {nation && selected && <CountryList rows={rows} selectedId={selected.id} panelId={panelId} onSelect={setSelectedId} />}
          </div>
          {nation && selected && (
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
