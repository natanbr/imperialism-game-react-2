// FR-1666: an order for the ships picked in the pane. The rest stay where they are as a squadron of their own.
import { useGameStore } from "@/store/rootStore";
import type { Order } from "@/engine";
import type { Fleet } from "@/types/Navy";

/** The order for the ships of `fleet` not left behind; the whole squadron's when none is. */
export function forPicked<T extends Order>(order: T, fleet: Fleet, staying: readonly string[]): T {
  if (order.kind !== "setFleetMission" || order.mission === "cancel" || order.fleetId !== fleet.id) return order;
  const going = fleet.ships.filter((s) => !staying.includes(s.id)).map((s) => s.id);
  return going.length === 0 || going.length === fleet.ships.length ? order : { ...order, shipIds: going };
}

/** Submits it and keeps the ships that took it selected (a squadron of their own now, or joined again by a cancel). */
export function sendShips(order: Order): boolean {
  const { game, shipsStaying, submitOrder } = useGameStore.getState();
  const fleet = order.kind === "setFleetMission" ? game.fleets.find((f) => f.id === order.fleetId) : undefined;
  if (!fleet) return submitOrder(order).ok;
  const sent = forPicked(order, fleet, shipsStaying);
  if (!submitOrder(sent).ok) return false;
  const lead = sent.kind === "setFleetMission" && sent.shipIds ? sent.shipIds[0] : fleet.ships[0].id;
  const { game: next, selectFleet } = useGameStore.getState();
  selectFleet(next.fleets.find((f) => f.ships.some((s) => s.id === lead))?.id ?? null);
  return true;
}
