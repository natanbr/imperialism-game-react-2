import React, { useState } from "react";
import { useGameStore } from "@/store/rootStore";
import type { GameState } from "@/types/GameState";
import type { TerrainType } from "@/types/Tile";
import { WorkerType, type Worker } from "@/types/Workers";
import { nextWorkSite, workSites } from "@/engine/orders/workSites";
import { InkPicture } from "./art/ArtPicture";
import { goodsArt } from "./art/inkArt";
import { cameraOnTileId } from "./camera";
import { commodityName, TERRAIN_TEXT } from "./gameText";

/**
 * FR-1114, FR-1214 (J12, OC-41): under the selected civilian's jobs, the resources it can work in our land with a count
 * each (the Prospector's terrains to search); a click centres the map on the next such tile, cycling and wrapping, and
 * says which ("Grain 2 of 3: 2-1"). The civilian stays selected, so a click on that tile on the map sends it there.
 */
export const CivilianWorkList: React.FC<{ game: GameState; nationId: string; worker: Worker }> = ({ game, nationId, worker }) => {
  const moveCamera = useGameStore((s) => s.moveCamera);
  const [shown, setShown] = useState<{ workerId: string; key: string; tileId: string } | undefined>();
  // FR-1415: the least developed tiles first, in map order among equals
  const levelOf = new Map(game.map.tiles.flat().map((t) => [t.id, t.resource?.level ?? 0]));
  const groups = workSites(game, nationId, worker.id).map((g) => ({ ...g, tileIds: [...g.tileIds].sort((a, b) => levelOf.get(a)! - levelOf.get(b)!) }));
  if (groups.length === 0) return null;
  const prospector = worker.type === WorkerType.Prospector;
  const nameOf = (key: string, by: "resource" | "terrain") => (by === "terrain" ? TERRAIN_TEXT[key as TerrainType] ?? key : commodityName(key));
  const current = shown?.workerId === worker.id ? shown : undefined;
  const group = current && groups.find((g) => g.key === current.key);
  const at = group ? group.tileIds.indexOf(current!.tileId) : -1;
  return (
    <div className="work-sites" data-testid="work-sites">
      <span className="work-sites-label">{prospector ? "Search in:" : "Can work:"}</span>
      <ul className="work-site-list" aria-label={`${worker.type.charAt(0).toUpperCase()}${worker.type.slice(1)} can ${prospector ? "search" : "work"}`}>
        {groups.map((g) => (
          <li key={g.key}>
            <button
              type="button"
              className="btn btn-plain work-site"
              title={`Show the next ${nameOf(g.key, g.by).toLowerCase()} tile on the map`}
              onClick={(e) => {
                // Not to the civilian's row, whose click selects the civilian again
                e.stopPropagation();
                const tileId = nextWorkSite(g.tileIds, current?.key === g.key ? current.tileId : undefined)!;
                setShown({ workerId: worker.id, key: g.key, tileId });
                const camera = cameraOnTileId(game, tileId);
                if (camera) moveCamera(camera.x, camera.y);
              }}>
              {g.by === "resource" && <InkPicture src={goodsArt(g.key as Parameters<typeof goodsArt>[0])} alt="" inline />}
              {nameOf(g.key, g.by)} {g.tileIds.length}
            </button>
          </li>
        ))}
      </ul>
      <p className="tile-note" role="status" data-testid="work-site-status">
        {group && at >= 0 ? `${nameOf(group.key, group.by)} ${at + 1} of ${group.tileIds.length}: ${current!.tileId}` : ""}
      </p>
    </div>
  );
};
