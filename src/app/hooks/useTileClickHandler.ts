import { useCallback } from 'react';
import { countryOfTile, isChoosingCapital } from '@/engine';
import { Tile } from '@/types/Tile';
import { WorkerType, type Worker } from '@/types/Workers';
import { PossibleAction } from '@/types/actions';
import { useGameStore } from '@/store/rootStore';
import { attackPlanAt } from '@/components/army/attackView';
import { moveChoice, movedText } from '@/components/army/moveChoice';
import { selectedRegimentIds } from '@/components/army/armyView';
import { fleetClickOrder, fleetOrderedText } from '@/components/navy/fleetOnMap';
import { sendShips } from '@/components/navy/sendShips';
import { selectClickCursors } from '@/store/selectors';
import { isBlocked } from './tileCursor';
import { goOnAfterCivilianOrder } from './mapActions';
import { clickStatusText, mayEnterOverseas, moveOrders, notAtWarText, notNextToText, spendAskOf, submitFirstAccepted, tileClickOrders } from './tileClickOrders';

/**
 * Click handler for a tile. A tile of another country is only selected for viewing (FR-108, FR-155). With a
 * worker selected, the click becomes orders (see tileClickOrders) sent through the store's
 * submitOrder; otherwise it selects the tile. A map click takes the map's status line away; a refused click, or
 * one whose job was refused and whose move was made, puts its own there (FR-373, FR-374). A job of $1,000 or more asks
 * first (FR-383): the civilian stays selected until the player answers, and ConfirmSpend sends it on Spend.
 *
 * @param tile - The tile being clicked
 * @param selectedWorker - The currently selected worker (if any)
 * @param possibleAction - The action the selected worker can perform on this tile
 */
export function useTileClickHandler(
  tile: Tile,
  selectedWorker: Worker | null,
  possibleAction: PossibleAction
) {
  return useCallback(() => {
    // FR-1140 (owner 2026-12-11): a click the game would refuse shows "not allowed" and does nothing: no error line, the
    // selection stays
    if (isBlocked(selectClickCursors(useGameStore.getState()).get(tile.id))) return;
    const {
      game,
      activeNationId,
      submitOrder,
      selectedWorkerId,
      openConstructionModal,
      selectWorker,
      selectTile,
      armySelection,
      askSpend,
      clearArmySelection,
      openAttack,
      showMapStatus,
      clearMapStatus,
      fleetSelection,
      askCapitalSite,
    } = useGameStore.getState();
    clearMapStatus();
    // FR-1576: before the capital stands every click asks about a site (one it cannot stand on is blocked above)
    if (isChoosingCapital(game, activeNationId)) {
      askCapitalSite(tile.id);
      return;
    }
    const say = (text: string | undefined) => {
      if (text) showMapStatus(text);
    };

    // FR-1093 (replaces FR-891's Task Force orders dialog): with a squadron of ours selected (FR-890), a click on a coast
    // gives its one Order there (sail and hold; or, arrived, land, blockade or patrol). An accepted Order drops the
    // selection and is said; FR-1142: any other tile shows "not allowed" and its click does nothing.
    if (fleetSelection) {
      const fleet = game.fleets.find((f) => f.id === fleetSelection);
      const order = fleet ? fleetClickOrder(game, fleet, tile) : undefined;
      if (fleet && order && sendShips(order)) {
        // FR-1211: a mission (patrol, blockade, landing site) keeps the squadron selected, so Fleet operations name it and
        // another click on the coast changes it; a move drops it (FR-1093)
        if (order.mission === 'move') useGameStore.getState().selectFleet(null);
        showMapStatus(fleetOrderedText(game, fleet, order.mission, order.provinceId));
      }
      if (fleet) return;
      // A squadron gone since it was selected (sunk, scrapped): the selection goes, and the click is as usual
      useGameStore.getState().selectFleet(null);
    }

    // FR-230: with regiments of ours selected, a tile of a bordering enemy province opens the Attack screen (no order
    // yet: its Attack button orders it); FR-770, FR-773: one of ours sends them there; FR-1141: a refused move and another
    // country's province they do not border or are not at war with (FR-1627) show "not allowed" (the gate above); any other tile drops the selection and
    // is clicked as usual
    if (armySelection) {
      const plan = tile.provinceId ? attackPlanAt(game, activeNationId, armySelection, tile.provinceId) : undefined;
      if (plan) {
        openAttack(plan);
        selectTile(tile.id);
        return;
      }
      // FR-770: a province of ours sends them there (no list to pick from), FR-773: on foot when it borders theirs, by
      // rail on the same land, by sea to our squadron's coast; a refusal does nothing and the selection stays (FR-1141)
      const move = tile.provinceId
        ? moveChoice(game, activeNationId, armySelection.provinceId, selectedRegimentIds(game, activeNationId, armySelection), tile.provinceId)
        : undefined;
      if (move && move.kind !== 'attack') {
        if (move.control.refusal) return;
        if (submitOrder(move.control.order).ok) {
          clearArmySelection();
          showMapStatus(movedText(game, move.kind, move.control.order));
        }
        selectTile(tile.id);
        return;
      }
      if (tile.provinceId && (notNextToText(game, activeNationId, armySelection, tile.provinceId) ?? notAtWarText(game, activeNationId, armySelection, tile.provinceId))) return;
      clearArmySelection();
    }

    if (selectedWorker?.pendingDisband) {
      selectWorker(undefined);
      selectTile(tile.id);
      return;
    }

    // Another country's tile, a Great Power's or a minor nation's, is only viewed (FR-108, FR-155):
    // no order, so no refusal in the news; save the Minor Nation land the player's civilian may enter (FR-639)
    const country = countryOfTile(game, tile);
    const overseas = selectedWorker?.nationId === activeNationId && mayEnterOverseas(game, selectedWorker, tile);
    if (country && country !== activeNationId && !overseas) {
      // FR-1414: the pane shows the tile looked at, not the civilian the game had selected; the Developer keeps its place,
      // as the pane offers it the land there (FR-639)
      if (selectedWorker && selectedWorker.type !== WorkerType.Developer) selectWorker(undefined);
      selectTile(tile.id);
      return;
    }

    if (selectedWorker && possibleAction) {
      if (possibleAction.type === 'open-construct-modal' && selectedWorker.assignedTileId === tile.id) {
        openConstructionModal(tile.id, selectedWorker.id);
      } else {
        const orders = tileClickOrders(game, activeNationId, selectedWorker.id, tile.id, possibleAction);
        const ask = spendAskOf(game, orders, tile.id);
        if (ask) {
          askSpend(ask);
          return;
        }
        const outcome = submitFirstAccepted(submitOrder, orders);
        const text = clickStatusText(game, outcome);
        say(text);
        // FR-1414: on to the next civilian that waits
        if (outcome?.last.ok) {
          goOnAfterCivilianOrder(tile.id, text);
          return;
        }
      }
      selectWorker(undefined);
      selectTile(tile.id);
    } else if (selectedWorkerId) {
      const outcome = submitFirstAccepted(submitOrder, moveOrders(game, activeNationId, selectedWorkerId, tile.id));
      const text = clickStatusText(game, outcome);
      say(text);
      // FR-384, FR-1414: an accepted move ends the civilian's selection, as after a job, and the next that waits is selected;
      // a refused one keeps it, so the player can click elsewhere
      if (outcome?.last.ok) goOnAfterCivilianOrder(tile.id, text);
      else selectTile(tile.id);
    } else {
      selectTile(tile.id);
    }
  }, [tile, selectedWorker, possibleAction]);
}
