"use client";
import React, { useId } from "react";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import type { WarehouseCommodities } from "@/types/Resource";
import { commodityName } from "./gameText";
import styles from "./WarehouseModal.module.css";
import city from "./city/City.module.css";
import { Modal } from "./Modal";
import { InkPicture } from "./art/ArtPicture";
import { buildingArt, goodsArt } from "./art/inkArt";
import { BuildingBanner } from "./city/BuildingBanner";
import { WAREHOUSE_SECTIONS } from "./warehouseView";

type Stock = Record<string, number>;

/** FR-1065: one commodity: its 48 px picture, the name small beside it, the count prominent under the name. */
const Item: React.FC<{ commodity: WarehouseCommodities; stock: Stock }> = ({ commodity, stock }) => (
  <li className={styles.item} data-testid={`stock-${commodity}`}>
    <InkPicture src={goodsArt(commodity)} alt="" size={48} className={styles.picture} />
    <span className={styles.name} data-part="name">{commodityName(commodity)}</span>
    <span className={styles.count} data-part="count">{stock[commodity] ?? 0}</span>
  </li>
);

const STAGE_LABELS = { resources: "Resources", materials: "Materials", goods: "Finished goods" } as const;

/** One stage of a chain, labelled for assistive tech; an empty stage renders nothing (it is always a band's last). */
const Stage: React.FC<{ stage: keyof typeof STAGE_LABELS; items: readonly WarehouseCommodities[]; stock: Stock }> = ({ stage, items, stock }) => {
  if (!items.length) return null;
  return (
    <ul className={`${styles.stage} ${styles[stage]}`} data-stage={stage} aria-label={STAGE_LABELS[stage]}>
      {items.map((commodity) => <Item key={commodity} commodity={commodity} stock={stock} />)}
    </ul>
  );
};

/** The Warehouse's content; mounted only while it is open. */
const Warehouse: React.FC = () => {
  const close = useGameStore((s) => s.closeWarehouse);
  const nation = useGameStore(selectActiveNation);
  const titleId = useId();
  const stock = (nation?.warehouse ?? {}) as Stock;

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={styles.overlay} className={city.buildingDialog}>
      <BuildingBanner titleId={titleId} name="Warehouse" art={buildingArt("warehouse")} onClose={close} />
      <div className={styles.body} data-testid="warehouse-body">
        {WAREHOUSE_SECTIONS.map((section) => (
          <section key={section.name} className={`${styles.section} ${styles[`section${section.name}`] ?? ""}`} aria-label={section.name}>
            <Stage stage="resources" items={section.resources} stock={stock} />
            <Stage stage="materials" items={section.materials} stock={stock} />
            <Stage stage="goods" items={section.goods} stock={stock} />
          </section>
        ))}
      </div>
    </Modal>
  );
};

/**
 * The Warehouse (FR-050, FR-056; G7 FR-1064, FR-1065): the City popups' banner, then the 21 commodities in six sections by
 * production chain, as the original's Warehouse stands them: resources at the left, materials in the middle, finished
 * goods at the right; each a 48 px picture, its name small beside it and its count. Opened from the City's Warehouse, the
 * top bar and the Capital. The source notes moved to the Diplomacy screen (FR-1066).
 */
export const WarehouseModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isWarehouseOpen);
  if (!isOpen) return null;
  return <Warehouse />;
};
