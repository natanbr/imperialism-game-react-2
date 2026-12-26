"use client";
import React, { useId, useMemo } from "react";
import { useGameStore } from "../store/rootStore";
import { selectActiveNation } from "../store/selectors";
import { armouryView } from "./army/armouryView";
import { buildingArt } from "./art/inkArt";
import { BuildingBanner } from "./city/BuildingBanner";
import { UnitGrid } from "./city/UnitGrid";
import { armouryGrid } from "./city/unitGridView";
import { Modal } from "./Modal";
import army from "./army/Army.module.css";
import city from "./city/City.module.css";

/** The Armoury's content; mounted only while it is open. */
const Armoury: React.FC = () => {
  const close = useGameStore((s) => s.closeArmoury);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nation = useGameStore(selectActiveNation);
  const titleId = useId();
  const noteId = useId();

  const view = useMemo(() => (nation ? armouryView(game, nation) : null), [game, nation]);
  const grid = useMemo(() => (view && nation ? armouryGrid(view.cards, nation.id) : null), [view, nation]);

  return (
    <Modal titleId={titleId} describedBy={noteId} onClose={close} overlayClassName={army.overlay} className={`${city.buildingDialog} ${army.armouryPopup}`}>
      <BuildingBanner titleId={titleId} name="Armoury" art={buildingArt("armoury")} onClose={close} />
      <div className={army.armouryStrip}>
        <p id={noteId} className={army.armouryNote} data-testid="armoury-note">
          New regiments join the army in the capital next turn.
        </p>
        {view && (
          <span className={army.armouryUpkeep} data-testid="army-upkeep">
            {view.upkeep}
          </span>
        )}
      </div>
      {view?.upkeepWarning && (
        <div className={army.warning} role="status" data-testid="army-upkeep-warning">
          {view.upkeepWarning}
        </div>
      )}
      {grid && <UnitGrid view={grid} submitOrder={submitOrder} />}
    </Modal>
  );
};

/**
 * The Armoury (FR-212; Imp1 Armory, rules 11 section 4; G4 FR-1055 to FR-1057): the City popups' banner, the note and the
 * army upkeep, then the unit grid: an info panel for the selected regiment (stats, cost as "need (left)", price,
 * "Training: N") and one tile per recruitable regiment (FR-200) with "−", the count and "+" (`setRecruitment`); "+" is
 * disabled with its reason when the engine would refuse one more. Opened from the City's Armoury and the Capital.
 */
export const ArmouryModal: React.FC = () => {
  const isOpen = useGameStore((s) => s.isArmouryOpen);
  if (!isOpen) return null;
  return <Armoury />;
};

export default ArmouryModal;
