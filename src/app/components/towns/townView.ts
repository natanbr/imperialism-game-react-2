import { createSelector } from "reselect";
import { TOWN_STATUS_ART, type TownSize } from "../art/inkArt";
import { capitalProvinceOf } from "@/engine/army/armies";
import { buildingOf } from "@/engine/industry/industryState";
import { hubOf } from "@/engine/map/collectingHubs";
import { nationById, tileById } from "@/engine/orders/queries";
import { advanceTown, settledTownOutput, STARTUP_SETTLEMENTS, townCapitalKind, UPGRADE_SETTLEMENTS } from "@/engine/systems/townDevelopmentSystem";
import { portWaterRoute } from "@/engine/systems/transportConnectivitySystem";
import { provinceById, startOwnerOf } from "@/engine/world/provinces";
import {
  TOWN_CAPACITY_PER_TIER, TOWN_MAX_TIER, TOWN_TILES_PER_TIER,
  townChains, townFactories, townOutput, townsOf, type TownFacts,
} from "@/engine/world/towns";
import type { GameStore } from "@/store/rootStore";
import { parseTileId } from "@/utils/tileIdUtils";
import type { CountryId, ProvinceId } from "@/types/Common";
import type { GameState } from "@/types/GameState";
import type { Province, TownProgress, TownTiers } from "@/types/Province";
import { BUILDING_TEXT } from "../gameText";
import { collectingHubText } from "../tileSiteText";

type TownStatus = "Idle" | "Developing" | "Producing" | "Disconnected";

function routeText(game: GameState, town: TownFacts) {
  if (town.hub) return `Connected through ${collectingHubText(game, town.hub)}.`;
  const network = game.transportNetwork.railroadNetworks?.[town.ownerId];
  const seat = tileById(game, town.seatTileId);
  if (network && seat) {
    const unavailablePorts = network.ports.filter(p => !p.isActive || network.closedFishingPorts?.includes(`${p.x}-${p.y}`));
    const nearby = hubOf(game.map, town.ownerId, unavailablePorts.map(p => ({ kind: "port", tileId: `${p.x}-${p.y}` })), seat);
    if (nearby) {
      const site = tileById(game, nearby.tileId)!;
      // The network records fishing closures only for ports that still carry land freight.
      const water = network.closedFishingPorts?.includes(site.id) ? "closed" : portWaterRoute(game, town.ownerId, site);
      if (water === "closed") return `Port route closed at ${site.id}. Reopen its water access or connect a depot near the seat.`;
      if (water === "open") return `Connect the port at ${site.id} to the rail network.`;
      return `The port at ${site.id} has no water access. Connect a depot near the seat to the rail network.`;
    }
  }
  return "Connect a depot or open port on the seat or an adjacent hex.";
}

function resourceRequirement(chain: keyof TownTiers, tier: number) {
  const tiles = tier * TOWN_TILES_PER_TIER;
  if (chain === "metal") return `${tiles} coal and ${tiles} iron ore tiles`;
  return `${tiles} ${chain === "wood" ? "timber" : "cotton or wool"} tiles`;
}

/** Derive town estimates only for the inspecting nation. Foreign seats use public province geometry alone. */
export function ownTownViews(game: GameState, viewerId: string) {
  const nation = nationById(game, viewerId);
  if (!nation) return [];
  const capitals = new Map<CountryId, ProvinceId | undefined>();
  return townsOf(game, viewerId).map(town => {
    const province = provinceById(game, town.provinceId)!;
    const founder = startOwnerOf(province);
    if (!capitals.has(founder)) capitals.set(founder, capitalProvinceOf(game, founder)?.id);
    const capital = townCapitalKind(game, province, capitals.get(founder));
    const excluded = capital === "minor" || capital === "own";
    const saved = game.townProgress?.[province.id];
    const progress = !excluded && saved?.ownerId === viewerId ? saved : undefined;
    const startup = capital === "captured"
      ? "A captured Great Power capital can start on its first qualifying settlement."
      : `Startup: ${Math.min(progress?.connectedSettlements ?? 0, STARTUP_SETTLEMENTS)} of ${STARTUP_SETTLEMENTS} connected settlements.`;
    const projection = excluded ? undefined : advanceTown(town, progress, capital === "captured");
    const output = town.connected && projection ? townOutput(town.supported, projection.matured) : {};
    const producing = !excluded && Object.keys(settledTownOutput(game, viewerId, town)).length > 0;
    let status: TownStatus = "Idle";
    if (!excluded) {
      if (!town.connected) status = progress?.connectedSettlements ? "Disconnected" : "Idle";
      else if (producing) status = "Producing";
      else if (Object.values(town.supported).some(tier => tier > 0)) status = "Developing";
    }
    const chains = townChains.map(([chain, material, good]) => {
      const factory = townFactories[chain];
      const factoryName = BUILDING_TEXT[factory];
      const capacity = buildingOf(nation, factory).capacity;
      const supportedTier = town.supported[chain];
      const matured = progress?.matured[chain] ?? 0;
      const tier = Math.min(supportedTier, projection?.matured[chain] ?? 0);
      const nextTier = !excluded && tier < TOWN_MAX_TIER ? tier + 1 : null;
      const nextRequirement = nextTier !== null && nextTier > supportedTier
        ? `${resourceRequirement(chain, nextTier)} and ${factoryName} capacity ${nextTier * TOWN_CAPACITY_PER_TIER}` : null;
      const growth = matured > 0 && supportedTier > matured
        ? `Growth toward tier ${matured + 1}: ${progress!.upgradeSettlements[chain]} of ${UPGRADE_SETTLEMENTS} qualifying settlements.`
        : null;
      return { chain, material, good, factoryName, capacity, supportedTier, matured, nextTier, nextRequirement, growth };
    });
    return { province, status, capital, connected: town.connected, route: routeText(game, town), resources: town.resources, startup, output, chains };
  });
}

export type OwnTownView = ReturnType<typeof ownTownViews>[number];

export const selectOwnTownViews = createSelector(
  [(s: GameStore) => s.game, (s: GameStore) => s.activeNationId],
  ownTownViews
);


/**
 * FR-772 (owner 2026-12-02: "add small label for city name on the map"): the town's name for its map label, the
 * province's name without a Great Power's name in front ("Testland North-West" reads "North-West"), as the tile already
 * sits inside that country's border.
 */
export function townShortName(provinceName: string, powerNames: readonly string[]): string {
  const power = powerNames.find(name => provinceName.startsWith(`${name} `));
  return power ? provinceName.slice(power.length + 1) : provinceName;
}

/**
 * FR-733: how large the map draws a province's town (rules 02: every province has one town, a hamlet, a village or a
 * town). The rules do not say what decides it, so the map follows the town's development as the game models it (FR-619):
 * - our own town, from its progress under us: a hamlet until it has been connected to the rail net, a village once it
 *   has, a full town once its industry has started (a chain matured);
 * - another country's town, from what the map already shows (its progress is private, FR-625): a village when its seat
 *   has a depot or a port, else a hamlet.
 * A view only: no rule reads it.
 */
export function townSize(province: Pick<Province, "ownerId">, progress: TownProgress | undefined): TownSize {
  if (progress?.ownerId !== province.ownerId) return "hamlet";
  if (Object.values(progress.matured).some(tier => tier > 0)) return "town";
  return progress.connectedSettlements > 0 ? "village" : "hamlet";
}

/** FR-733, FR-625: a rival's town size from its seat's public marks alone. */
export const publicTownSize = (seat: { depot?: boolean; port?: boolean } | undefined): TownSize =>
  seat?.depot || seat?.port ? "village" : "hamlet";

export const selectTownMarkers = createSelector(
  [
    (s: GameStore) => s.game.provinces, (s: GameStore) => s.game.nations, selectOwnTownViews, (s: GameStore) => s.game.townProgress,
    (s: GameStore) => s.game.map, (s: GameStore) => s.activeNationId,
  ],
  (provinces, nations, ownTowns, progress, map, viewer) => {
    const seatOf = (id: string) => {
      const at = parseTileId(id);
      return at ? map.tiles[at.y]?.[at.x] : undefined;
    };
    const statuses = new Map(ownTowns.map(town => [town.province.id, town.status]));
    const powerNames = nations.map(n => n.name);
    return new Map(provinces.map(province => {
      const status = statuses.get(province.id);
      const label = `${province.name} town${status ? `, ${status}` : ""}`;
      // FR-676: the pack's town mark of its state; a seat with no state of ours its plain mark. FR-1655: an idle town of
      // ours has none on the map (its state stays in the tile's description and Tile Info)
      return [province.seatTileId, {
        label,
        name: townShortName(province.name, powerNames),
        art: !status ? TOWN_STATUS_ART.seat : status === "Idle" ? undefined : TOWN_STATUS_ART[status],
        size: province.ownerId === viewer ? townSize(province, progress?.[province.id]) : publicTownSize(seatOf(province.seatTileId)),
      }];
    }));
  }
);
