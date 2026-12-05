"use client";
import React, { useId } from "react";
import { provinceById, type Order } from "@/engine";
import { deployedFleet, fleetUnderway } from "@/engine/navy/fleets";
import { squadronSpeed } from "@/engine/navy/voyages";
import { useGameStore } from "@/store/rootStore";
import { Modal } from "../Modal";
import { FleetButton, TaskForceReport, voyageEstimate } from "../capital/FleetPanel";
import { fleetName, fleetOrderedText } from "./fleetOnMap";
import { turnsText } from "./squadronView";

type FleetOrder = Extract<Order, { kind: "setFleetMission" }>;

/**
 * FR-891: the Task Force orders asked on the map once a selected squadron is sent to a coast (Imp1: click the fleet,
 * click where it goes, then the Task Force Report gives the mission). The report's four missions at that coast, how
 * long the voyage takes, "Return to berth" for a squadron away from home, and Cancel (the squadron stays selected). An
 * accepted order closes it, drops the selection and says the order on the map's status line.
 */
export const FleetOrdersDialog: React.FC = () => {
  const target = useGameStore((s) => s.fleetTarget);
  const game = useGameStore((s) => s.game);
  const closeFleetOrders = useGameStore((s) => s.closeFleetOrders);
  const titleId = useId();
  const fleet = target && game.fleets.find((f) => f.id === target.fleetId);
  const province = target && provinceById(game, target.provinceId);
  if (!target || !fleet || !province) return null;

  const coast = fleet.approach?.provinceId;
  const away = deployedFleet(game, fleet.ownerNationId)?.id === fleet.id || (fleetUnderway(game, fleet.ownerNationId)?.id === fleet.id && !!fleet.voyage?.to);
  const estimate = voyageEstimate(game, fleet, province.id);
  const order = (mission: FleetOrder["mission"], provinceId?: string): FleetOrder => ({ kind: "setFleetMission", nationId: fleet.ownerNationId, fleetId: fleet.id, mission, provinceId });
  const submit = (o: Order) => {
    const { submitOrder, selectFleet, showMapStatus } = useGameStore.getState();
    const result = submitOrder(o);
    if (!result.ok) return;
    selectFleet(null);
    if (o.kind === "setFleetMission") showMapStatus(fleetOrderedText(game, fleet, o.mission, o.provinceId));
  };

  return (
    <Modal titleId={titleId} onClose={closeFleetOrders} overlayClassName="question-overlay" className="question-dialog fleet-orders-dialog" portal>
      <h2 id={titleId} className="question-title">
        {fleetName(game, fleet)} to {province.name}
      </h2>
      {estimate !== undefined && (
        <p className="question-text" data-testid="fleet-orders-voyage">
          The voyage takes {turnsText(estimate)} at {squadronSpeed(fleet)} sea zones a turn.
        </p>
      )}
      <TaskForceReport
        game={game}
        squadron={fleet}
        coastName={coast ? provinceById(game, coast)?.name ?? coast : undefined}
        targetId={province.id}
        targetName={province.name}
        order={order}
        submitOrder={submit}
      />
      <div className="question-answers fleet-orders-answers">
        {/* As the Fleet panel's: disabled with the reason when the engine would refuse it */}
        {away && <FleetButton game={game} order={order("return")} submitOrder={submit} label="Return to berth" />}
        <button type="button" className="btn btn-plain" onClick={closeFleetOrders}>
          Cancel
        </button>
      </div>
    </Modal>
  );
};

export default FleetOrdersDialog;
