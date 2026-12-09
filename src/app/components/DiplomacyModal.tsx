"use client";
import React, { useId, useMemo, useState } from "react";
import { UiIcon } from "./art/ArtPicture";
import type { CountryId } from "@/engine";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { money } from "./gameText";
import { diplomacyRows } from "./diplomacy/diplomacyView";
import { CountryList } from "./diplomacy/CountryList";
import { CountryDetails } from "./diplomacy/CountryDetails";
import styles from "./diplomacy/Diplomacy.module.css";
import { Modal } from "./Modal";
import { TradePolicyMap } from "./market/TradePolicyMap";
import { tradePolicyMapView } from "./market/tradePolicyMapView";
import { diplomaticCountries, homeInformation, type InformationMode } from "./market/diplomaticMapView";
import { DiplomaticMapKey } from "./market/DiplomaticMapInfo";
import { GoodsAbroad } from "./diplomacy/GoodsAbroad";
import { goodsAbroadNotes } from "./goodsSources";

const MAP_MODES: readonly InformationMode[] = ["Political status", "Relationships", "Information"];

/**
 * The Diplomacy screen (FR-177, FR-178) in two panes (FR-237): on the left every other country, the other Great Power
 * first, with its relation and treaties; on the right the selected country's overtures and controls. The controls send
 * orders through submitOrder; the engine decides, and a refusal shows as a toast (FR-569). The selection outlives a close, so the
 * screen opens again on the country last looked at (the first one the first time).
 *
 * The world map above the panes (FR-751, as the original's Diplomacy screen): the Board of Trade's diplomatic map in
 * its Political status, Relationships or Information mode. A click on a country selects it in the list, and the list's
 * selection is outlined on the map (FR-752). The mode, like the selection, outlives a close.
 *
 * Between the map and the panes, "Goods from abroad" (FR-1066, G7): the source notes that left the Warehouse.
 */
export const DiplomacyModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isDiplomacyOpen);
  const close = useGameStore((s) => s.closeDiplomacy);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const rankHistory = useGameStore((s) => s.rankHistory);
  const [selectedId, setSelectedId] = useState<CountryId | undefined>(undefined);
  const [mapMode, setMapMode] = useState<InformationMode>("Political status");
  const titleId = useId();
  const panelId = useId();

  const rows = useMemo(() => (isOpen && nation ? diplomacyRows(game, nation.id) : []), [isOpen, game, nation]);
  const geometry = useMemo(() => (isOpen ? tradePolicyMapView(game) : undefined), [isOpen, game]);
  const information = useMemo(
    () => (isOpen && nation ? diplomaticCountries(game, nation.id, mapMode, rankHistory) : []),
    [isOpen, game, nation, mapMode, rankHistory],
  );
  const home = useMemo(
    () => (isOpen && nation && mapMode === "Information" ? homeInformation(game, nation.id, rankHistory) : undefined),
    [isOpen, game, nation, mapMode, rankHistory],
  );

  const abroad = useMemo(() => (isOpen && nation ? goodsAbroadNotes(game, nation) : []), [isOpen, game, nation]);

  if (!isOpen) return null;
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={styles.overlay} className={styles.dialog}>
      <header className={styles.header}>
        <h2 id={titleId}>
          <UiIcon name="diplomacy" />Diplomacy — {nation?.name ?? "Unknown"}
        </h2>
        {nation && (
          <span className={styles.cash} data-testid="diplomacy-cash">
            Cash: <strong>{money(nation.treasury)}</strong>
          </span>
        )}
        <button onClick={close} className={styles.closeButton} aria-label="Close diplomacy">
          <span aria-hidden="true">×</span>
        </button>
      </header>

      <p className={styles.note}>
        Overtures take effect at End Turn. Until then each one can be withdrawn and its cost comes back. A grant improves
        relations; the money leaves our treasury and no country receives it.
      </p>

      {nation && geometry && (
        <section className={styles.worldMap} aria-label="World map">
          <div className={styles.mapToolbar}>
            <label className={styles.mapMode}>
              Map
              <select className={styles.select} value={mapMode} onChange={(event) => setMapMode(event.target.value as InformationMode)}>
                {MAP_MODES.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <DiplomaticMapKey mode={mapMode} />
          </div>
          <div className={styles.mapFrame}>
            <TradePolicyMap
              game={game}
              geometry={geometry}
              rows={[]}
              information={information}
              homeInformation={home}
              mode={mapMode}
              viewerId={nation.id}
              selectedId={selected?.id}
              select={(id) => setSelectedId(id as CountryId)}
            />
          </div>
        </section>
      )}

      <GoodsAbroad notes={abroad} />

      {nation && selected && (
        <div className={styles.panes}>
          <CountryList rows={rows} selectedId={selected.id} panelId={panelId} onSelect={setSelectedId} />
          <CountryDetails key={selected.id} row={selected} state={game} nationId={nation.id} submitOrder={submitOrder} panelId={panelId} />
        </div>
      )}
    </Modal>
  );
};

export default DiplomacyModal;
