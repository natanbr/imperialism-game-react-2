"use client";
import React, { useId, useMemo, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation, selectFoodForecast } from "@/store/selectors";
import { Modal } from "../Modal";
import TransportAllocationModal from "../TransportAllocationModal";
import { InkPicture } from "../art/ArtPicture";
import { buildingArt } from "../art/inkArt";
import { BUILDING_TEXT } from "../gameText";
import { labourView, powerPlantView, productionCards, tradeSchoolCosts } from "../capital/capitalView";
import { ProductionCard } from "../capital/ProductionCard";
import { PowerPlantCard } from "../capital/PowerPlantCard";
import { LabourBar, TradeSchoolPanel } from "../capital/LabourPanel";
import { FreightCars } from "../capital/FreightCars";
import { TownIncome } from "../capital/TownIncome";
import { UniversityPanel } from "../capital/UniversityPanel";
import { ShipyardPanel } from "../capital/ShipyardPanel";
import type { CityBuildingId } from "./cityLayout";
import capital from "../capital/Capital.module.css";
import styles from "./City.module.css";

const OFFICE_NAME: Record<"powerPlant" | "tradeSchool" | "railyard" | "university" | "shipyard", string> = {
  powerPlant: "Power Plant",
  tradeSchool: "Trade School",
  railyard: "Railyard",
  university: "University",
  shipyard: "Shipyard",
};

/** The popup's visible name (also its accessible name). */
function cityBuildingName(id: CityBuildingId): string {
  return id in OFFICE_NAME ? OFFICE_NAME[id as keyof typeof OFFICE_NAME] : BUILDING_TEXT[id as keyof typeof BUILDING_TEXT];
}

/** The one-card buildings get a narrow popup; the order panels (school, railyard, university, shipyard) a wider one. */
const isCard = (id: CityBuildingId): boolean => !(id === "tradeSchool" || id === "railyard" || id === "university" || id === "shipyard");

/**
 * FR-729: a City building opens its own popup, as in the original game: its production card, the Power Plant's card, or
 * its order panel, alone, with the city's labour bar (FR-566) above it, the same views and orders as the Capital's. The
 * Capitol still opens the whole Capital. Mounted only while open.
 */
export const CityBuildingModal: React.FC = () => {
  const id = useGameStore((s) => s.cityBuilding);
  return id ? <BuildingDialog id={id} /> : null;
};

const BuildingDialog: React.FC<{ id: CityBuildingId }> = ({ id }) => {
  const close = useGameStore((s) => s.closeCityBuilding);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const food = useGameStore(selectFoodForecast);
  const [isAllocOpen, setAllocOpen] = useState(false);
  const titleId = useId();
  const labour = useMemo(() => (nation ? labourView(game, nation) : null), [game, nation]);
  const name = cityBuildingName(id);

  const body = (): React.ReactNode => {
    if (!nation || !labour) return null;
    switch (id) {
      case "powerPlant": {
        const view = powerPlantView(game, nation);
        return view ? <PowerPlantCard view={view} nationId={nation.id} submitOrder={submitOrder} /> : <p className={styles.unbuilt}>Needs Oil Drilling.</p>;
      }
      case "tradeSchool":
        return <TradeSchoolPanel view={labour} costs={tradeSchoolCosts(nation)} nationId={nation.id} submitOrder={submitOrder} />;
      case "railyard":
        return (
          <>
            <FreightCars
              nationId={nation.id}
              capacity={nation.transportCapacity ?? 0}
              carsOrdered={labour.carsOrdered}
              submitOrder={submitOrder}
              onOpenAllocations={() => setAllocOpen(true)}
            />
            <TownIncome />
          </>
        );
      case "university":
        return <UniversityPanel game={game} nation={nation} submitOrder={submitOrder} />;
      case "shipyard":
        return <ShipyardPanel game={game} nation={nation} submitOrder={submitOrder} />;
      default: {
        const card = productionCards(game, nation).find((c) => c.building === id);
        return card ? <ProductionCard card={card} nationId={nation.id} submitOrder={submitOrder} /> : <p className={styles.unbuilt}>Not built.</p>;
      }
    }
  };

  return (
    <Modal
      titleId={titleId}
      onClose={close}
      overlayClassName={capital.overlay}
      className={`${styles.buildingDialog} ${isCard(id) ? styles.buildingDialogNarrow : ""}`}
    >
      <header className={capital.header}>
        <h2 id={titleId} className={capital.title}>
          <InkPicture src={buildingArt(id)} alt="" inline />
          {name}
        </h2>
        <button className={capital.closeButton} onClick={close} aria-label={`Close ${name}`}>
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div className={styles.buildingBody} data-testid="city-building-body">
        {labour && <LabourBar view={labour} food={food} />}
        {body()}
      </div>
      {isAllocOpen && <TransportAllocationModal capacity={nation?.transportCapacity ?? 0} onClose={() => setAllocOpen(false)} />}
    </Modal>
  );
};
