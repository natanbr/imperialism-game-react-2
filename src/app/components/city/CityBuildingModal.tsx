"use client";
import React, { useId, useMemo, useState } from "react";
import type { Order, ValidationResult } from "@/engine";
import { labourOf, refinesOil } from "@/engine/industry/productionPlan";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import type { GameState } from "@/types/GameState";
import type { Nation } from "@/types/Nation";
import { MaterialType } from "@/types/Resource";
import { Modal } from "../Modal";
import { LABOUR_ART, buildingArt, goodsArt } from "../art/inkArt";
import { BUILDING_TEXT } from "../gameText";
import { powerPlantView, productionCards, type BuildingCardView, type ExpansionView } from "../capital/capitalView";
import { BuildingBanner, type BannerUpgrade } from "./BuildingBanner";
import { UpgradeCard } from "./UpgradeCard";
import { AmountRow, Equation } from "./BuildingPopupParts";
import { SeaWatch } from "../navy/SquadronPanel";
import { UnitGrid } from "./UnitGrid";
import { shipyardGrid, tradeSchoolGrid, universityGrid } from "./unitGridView";
import { FREIGHT_CAR_EQUATION, POWER_PLANT_EQUATION, buildingLevel, equationText, railyardView, recipeEquations } from "./buildingPopup";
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

/** The production popups and the Power Plant get a narrow popup; the order panels (school, university, shipyard) a wider one. */
const isWide = (id: CityBuildingId): boolean => id === "tradeSchool" || id === "university" || id === "shipyard";

/** FR-1055, FR-1061: the unit grid's popups: the grid fills the body, edge to edge, as in the Armoury. */
const isUnitGrid = (id: CityBuildingId): boolean => id === "tradeSchool" || id === "university" || id === "shipyard";

type Submit = (order: Order) => ValidationResult;

/** FR-1040: the tooltip of the Upgrade icon: the next size and what it costs. */
const upgradeTooltip = (e: ExpansionView) => `Expand to ${e.to}: ${e.lumber} Lumber, ${e.steel} Steel`;

/** What the banner shows for a building, besides its name and picture (FR-1039, FR-1040). */
interface BannerParts {
  level?: number | null;
  levelTitle?: string;
  upgrade?: BannerUpgrade;
  /** FR-1720: what the Upgrade icon asks about: the size now (this turn's orders included), the next and the order. */
  question?: { from: number; expansion: ExpansionView; order: Order };
}

function bannerParts(id: CityBuildingId, game: GameState, nation: Nation, submitOrder: Submit, name: string, ask: () => void): BannerParts {
  const nationId = nation.id;
  if (id === "powerPlant") {
    const view = powerPlantView(game, nation);
    if (!view) return {};
    const stands = view.capacity > 0 || view.pendingCapacity > 0;
    return {
      level: buildingLevel("powerPlant", view.capacity),
      levelTitle: `Capacity ${view.capacity}`,
      upgrade: {
        label: stands ? "Upgrade Power Plant" : "Build Power Plant",
        tooltip: upgradeTooltip(view.expansion),
        onClick: ask,
        onCancel: () => submitOrder({ kind: "expandPowerPlant", nationId, delta: -1 }),
        pending: view.pendingCapacity,
        name,
      },
      question: { from: view.capacity + view.pendingCapacity, expansion: view.expansion, order: { kind: "expandPowerPlant", nationId } },
    };
  }
  const card = productionCards(game, nation).find((c) => c.building === id);
  if (!card) return {};
  const { building, expansion } = card;
  return {
    level: buildingLevel(building, card.capacity),
    levelTitle: card.unlimited ? undefined : `Capacity ${card.capacity}`,
    upgrade: expansion
      ? {
          label: `Upgrade ${name}`,
          tooltip: upgradeTooltip(expansion),
          onClick: ask,
          onCancel: () => submitOrder({ kind: "expandBuilding", nationId, building, delta: -1 }),
          pending: card.pendingCapacity,
          name,
        }
      : undefined,
    question: expansion ? { from: card.capacity + card.pendingCapacity, expansion, order: { kind: "expandBuilding", nationId, building } } : undefined,
  };
}

/** FR-1089: the free labour the City HUD shows ("1/12"), under each equation's labour term. */
const freeLabour = (game: GameState, nation: Nation): number => Math.max(0, labourOf(nation, refinesOil(game)).free);

/** FR-1042, FR-1043: a production building: its equations, then one draggable amount per product. */
const ProductionBody: React.FC<{ card: BuildingCardView; nationId: string; labourFree: number; submitOrder: Submit }> = ({ card, nationId, labourFree, submitOrder }) => {
  const { building } = card;
  return (
    <div className={styles.popupContent} data-testid={`building-${building}`}>
      {recipeEquations(building).map((eq) => {
        // The stock and shortfall of each input, from the first output it makes (they share the recipe)
        const first = card.outputs.find((o) => o.output === eq.outputs[0].output);
        // FR-1569: the second equation of canned food is the single can's
        const views = eq.outputs[0].amount === 1 && first?.singleInputs ? first.singleInputs : first?.inputs;
        const text = equationText(eq);
        return (
          <Equation
            key={text}
            text={text}
            labour={eq.labour}
            labourFree={labourFree}
            inputs={eq.inputs.map((input, i) => ({ ...input, stock: views?.[i]?.stock, missing: views?.[i]?.missing }))}
            outputs={eq.outputs.map((o) => ({ pictures: [goodsArt(o.output)], amount: o.amount }))}
          />
        );
      })}
      {card.outputs.map((out) => (
        <AmountRow
          key={out.output}
          testId={`output-${out.output}`}
          picture={goodsArt(out.output)}
          name={out.name}
          value={out.planned}
          max={out.max}
          step={out.batch}
          order={out.order}
          onChange={(amount) => submitOrder({ kind: "setProduction", nationId, building, output: out.output, amount })}
          note={
            out.short && (
              <span data-testid={`short-${out.output}`}>
                {out.acceptsInputs ? `Order ${out.order}: only ${out.planned} can be made (short of ${out.short})` : `Order ${out.order}: waiting for an oil supply`}
              </span>
            )
          }
        />
      ))}
    </div>
  );
};

/** FR-1042, FR-1043: the Power Plant: 1 Fuel makes labour, and the Fuel it burns this turn. */
const PowerPlantBody: React.FC<{ game: GameState; nation: Nation; submitOrder: Submit }> = ({ game, nation, submitOrder }) => {
  const view = powerPlantView(game, nation);
  if (!view) return <p className={styles.unbuilt}>Needs Oil Drilling.</p>;
  const fuelStock = { types: [MaterialType.Fuel], amount: POWER_PLANT_EQUATION.fuel, stock: view.fuelInStock, missing: view.fuelInStock < 1 };
  return (
    <div className={styles.popupContent} data-testid="power-plant">
      <Equation text={POWER_PLANT_EQUATION.text} labour={0} inputs={[fuelStock]} outputs={[{ pictures: [LABOUR_ART], amount: POWER_PLANT_EQUATION.labour }]} />
      {view.capacity > 0 ? (
        <AmountRow
          testId="output-power"
          picture={goodsArt(MaterialType.Fuel)}
          name="Fuel burned"
          value={view.burned}
          max={Math.max(view.burned, Math.min(view.capacity, view.fuelInStock))}
          order={view.fuel}
          clearLabel="Clear Fuel order"
          onChange={(fuel) => submitOrder({ kind: "setPowerPlant", nationId: nation.id, fuel })}
          note={
            (view.fuel > view.burned || view.power > 0) && (
              <>
                {view.fuel > view.burned && <span data-testid="short-power">{`Order ${view.fuel}: only ${view.burned} Fuel in the warehouse. `}</span>}
                {view.power > 0 && <span data-testid="power-labour">{`+${view.power} labour this turn`}</span>}
              </>
            )
          }
        />
      ) : (
        <p className={styles.unbuilt}>{view.pendingCapacity > 0 ? "Built at the end of this turn." : "Not built yet: the Build icon above builds it."}</p>
      )}
    </div>
  );
};

/** FR-1044 (G2): the Railyard: labour, lumber and steel make a freight car, and the cars ordered this turn. */
const RailyardBody: React.FC<{ game: GameState; nation: Nation; submitOrder: Submit }> = ({ game, nation, submitOrder }) => {
  const view = railyardView(game, nation);
  const stock = nation.warehouse as Record<string, number>;
  const inputs = FREIGHT_CAR_EQUATION.inputs.map((i) => {
    const held = stock[i.types[0]] ?? 0;
    return { ...i, stock: held, missing: held < i.amount };
  });
  return (
    <div className={styles.popupContent} data-testid="freight-cars">
      <Equation text={FREIGHT_CAR_EQUATION.text} labour={FREIGHT_CAR_EQUATION.labour} labourFree={freeLabour(game, nation)} inputs={inputs} outputs={[{ pictures: [buildingArt("railyard")], amount: 1 }]} />
      <AmountRow
        testId="cars"
        picture={buildingArt("railyard")}
        name="Freight cars"
        value={view.ordered}
        max={view.max}
        onChange={(cars) => submitOrder({ kind: "changeTransportCapacity", nationId: nation.id, delta: cars - view.ordered })}
        aside={<span className={styles.amountAside} data-testid="cars-in-service">{`${view.inService} in service`}</span>}
        note={<span data-testid="cars-ordered">Cars ordered now carry goods from next turn.</span>}
      />
    </div>
  );
};

/**
 * FR-729, FR-1038 to FR-1045 (roadmap G1, G2): a City building opens its own popup, one style for all: the shared banner
 * (picture, title, level, Upgrade icon, Close), then, for a production building, the Power Plant and the Railyard, the
 * recipe equation in large pictures and one draggable amount per product; the Trade School, University and Shipyard show
 * the Armoury's unit grid (FR-1058, FR-1059, FR-1061; no Fleet operations: squadrons are commanded on the map, FR-1062). No
 * labour bar (the City HUD shows labour). The Capitol still opens the whole Capital, which keeps its cards. Mounted only
 * while open.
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
  const titleId = useId();
  const name = cityBuildingName(id);
  const [asking, setAsking] = useState(false);
  const { question, ...banner } = useMemo<BannerParts>(
    () => (nation ? bannerParts(id, game, nation, submitOrder, name, () => setAsking(true)) : {}),
    [id, game, nation, submitOrder, name]
  );

  const body = (): React.ReactNode => {
    if (!nation) return null;
    switch (id) {
      case "powerPlant":
        return <PowerPlantBody game={game} nation={nation} submitOrder={submitOrder} />;
      case "tradeSchool":
        return <UnitGrid view={tradeSchoolGrid(game, nation)} submitOrder={submitOrder} />;
      case "railyard":
        return <RailyardBody game={game} nation={nation} submitOrder={submitOrder} />;
      case "university":
        return <UnitGrid view={universityGrid(game, nation)} submitOrder={submitOrder} />;
      case "shipyard":
        // FR-1063 (review fix): under the grid, our closed ports and the rivals' squadrons sighted, read only
        return (
          <>
            <UnitGrid view={shipyardGrid(game, nation)} submitOrder={submitOrder} />
            <SeaWatch game={game} nationId={nation.id} className={styles.seaWatch} />
          </>
        );
      default: {
        const card = productionCards(game, nation).find((c) => c.building === id);
        return card ? <ProductionBody card={card} nationId={nation.id} labourFree={freeLabour(game, nation)} submitOrder={submitOrder} /> : <p className={styles.unbuilt}>Not built.</p>;
      }
    }
  };

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={capital.overlay} className={`${styles.buildingDialog} ${isWide(id) ? "" : styles.buildingDialogNarrow}`}>
      <BuildingBanner titleId={titleId} name={name} art={buildingArt(id)} onClose={close} {...banner} />
      <div className={`${styles.buildingBody} ${isUnitGrid(id) ? styles.buildingBodyFlush : ""}`} data-testid="city-building-body">
        {body()}
      </div>
      {asking && nation && question && banner.upgrade && (
        <UpgradeCard
          title={banner.upgrade.label}
          art={buildingArt(id)}
          {...question}
          game={game}
          nation={nation}
          onAccept={() => {
            setAsking(false);
            submitOrder(question.order);
          }}
          onDecline={() => setAsking(false)}
        />
      )}
    </Modal>
  );
};
