"use client";
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { mapAreaOf, mapSizePx, type MapArea } from "../camera";
import { cameraOnMapPoint, miniMapExtras, miniMapLayers, viewportFrame } from "./miniMapView";
import { LOOKS, MINI_MAP_LOOKS, type MiniMapLook } from "./miniMapLooks";

/**
 * FR-1096 (roadmap H1, owner's list 2026-12-10): the whole world small at the foot of the HUD, the land in its owners'
 * flag colours (FR-1068), the main map's visible area drawn as a frame. A click or a drag on it centres the main map
 * there (moveCamera, as Center does), so the frame follows the pointer. Keyboard users move the map with its own keys
 * (FR-369), so the mini map is a picture to them, named, and no Tab stop.
 */
export const MiniMap: React.FC = () => {
  const map = useGameStore((s) => s.game.map);
  const provinces = useGameStore((s) => s.game.provinces);
  const nations = useGameStore((s) => s.game.nations);
  const minorNations = useGameStore((s) => s.game.minorNations);
  const cameraX = useGameStore((s) => s.cameraX);
  const cameraY = useGameStore((s) => s.cameraY);
  const zoom = useGameStore((s) => s.zoom);
  const moveCamera = useGameStore((s) => s.moveCamera);
  const layers = useMemo(() => miniMapLayers({ map, provinces, nations, minorNations }), [map, provinces, nations, minorNations]);
  const extras = useMemo(() => miniMapExtras({ map, provinces, nations, minorNations }), [map, provinces, nations, minorNations]);
  const size = mapSizePx(map.config);
  const [look, setLook] = useState<MiniMapLook>("current");
  useLayoutEffect(() => {
    const saved = window.localStorage.getItem("imp.minimapStyle") as MiniMapLook | null;
    if (saved && MINI_MAP_LOOKS.includes(saved)) setLook(saved);
  }, []);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);
  // The map area is the window's, read after the first commit (the server render knows no window, so its HTML has no
  // frame and hydrates as it is), and again on a resize
  const [area, setArea] = useState<MapArea | undefined>(undefined);
  useLayoutEffect(() => {
    const read = () => setArea(mapAreaOf(window));
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const jump = useCallback(
    (clientX: number, clientY: number) => {
      const box = svgRef.current?.getBoundingClientRect();
      if (!box || box.width === 0 || box.height === 0) return;
      // The picture is the viewBox fitted in the box ("meet"): letterboxed when the box's 160 px height cap binds
      const scale = Math.min(box.width / size.width, box.height / size.height);
      const left = box.left + (box.width - size.width * scale) / 2;
      const top = box.top + (box.height - size.height * scale) / 2;
      const point = { x: (clientX - left) / scale, y: (clientY - top) / scale };
      const camera = cameraOnMapPoint(point, useGameStore.getState().zoom, mapAreaOf(window), map.config);
      moveCamera(camera.x, camera.y);
    },
    [map.config, moveCamera, size.width, size.height]
  );

  if (size.width === 0 || size.height === 0) return null;
  const frame = area && viewportFrame({ x: cameraX, y: cameraY }, zoom, area, map.config);

  return (
    <div className="hud-minimap" data-testid="mini-map" data-look={look}>
      {look === "cartouche" && <div className="hud-minimap-title">World</div>}
      <svg
        ref={svgRef}
        role="img"
        aria-label="Mini map: click or drag to move the map there"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={(e) => {
          if (e.button > 0) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          jump(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging.current) jump(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          dragging.current = false;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      >
        {look === "current" ? (
          <>
        <rect className="hud-minimap-sea" x={0} y={0} width={size.width} height={size.height} />
        {layers.map((layer) => (
          <path key={layer.countryId ?? "unheld"} d={layer.path} style={{ fill: layer.fill }} data-country={layer.countryId} />
        ))}
        {frame && (
          <rect
            className="hud-minimap-frame"
            data-testid="mini-map-frame"
            x={frame.x}
            y={frame.y}
            width={frame.width}
            height={frame.height}
            vectorEffect="non-scaling-stroke"
          />
        )}
          </>
        ) : (
          React.createElement(LOOKS[look], { layers, extras, size, frame })
        )}
      </svg>
      {look === "chart" && <span className="hud-minimap-compass" aria-hidden="true">N</span>}
    </div>
  );
};
