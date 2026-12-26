"use client";
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { selectShownMap } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";
import { mapAreaOf, mapSizePx, TILE_PX, type MapArea } from "../camera";
import { PoliticalLookFilters, softFlag } from "../map/politicalLook";
import { CenterButton, ZoomButtons } from "./PaneButtons";
import { cameraOnMapPoint, frameCorners, miniMapExtras, miniMapLayers, starPoints, viewportFrame } from "./miniMapView";

/**
 * FR-1098 (owner's pick of four looks, 2026-12-10, "D. Cartouche"): a ribbon titled "World" over the map; the land smoothed
 * into round coasts with an ink edge, in its owners' flag colours softened toward parchment; each capital a star (ours
 * gold); outside the visible area dimmed and the frame held by four brass corners.
 *
 * FR-1403: its ribbon holds the zoom steps and Center, so nothing of the interface lies over the main map.
 *
 * FR-1096 (roadmap H1, owner's list 2026-12-10): the whole world small at the foot of the HUD, the land in its owners'
 * flag colours (FR-1068), the main map's visible area drawn as a frame. A click or a drag on it centres the main map
 * there (moveCamera, as Center does), so the frame follows the pointer. Keyboard users move the map with its own keys
 * (FR-369), so the mini map is a picture to them, named, and no Tab stop.
 */
export const MiniMap: React.FC = () => {
  const map = useGameStore(selectShownMap);
  const provinces = useGameStore((s) => s.game.provinces);
  const nations = useGameStore((s) => s.game.nations);
  const minorNations = useGameStore((s) => s.game.minorNations);
  const cameraX = useGameStore((s) => s.cameraX);
  const cameraY = useGameStore((s) => s.cameraY);
  const zoom = useGameStore((s) => s.zoom);
  const moveCamera = useGameStore((s) => s.moveCamera);
  const layers = useMemo(() => miniMapLayers({ map, provinces, nations, minorNations }), [map, provinces, nations, minorNations]);
  const extras = useMemo(() => miniMapExtras({ map, provinces, nations }), [map, provinces, nations]);
  const size = mapSizePx(map.config);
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
      // The picture is the viewBox fitted in the box ("meet"): letterboxed when the box's 200 px height cap binds
      const scale = Math.min(box.width / size.width, box.height / size.height);
      const left = box.left + (box.width - size.width * scale) / 2;
      const top = box.top + (box.height - size.height * scale) / 2;
      const point = { x: (clientX - left) / scale, y: (clientY - top) / scale };
      const camera = cameraOnMapPoint(point, useGameStore.getState().zoom, mapAreaOf(window), map.config);
      moveCamera(camera.x, camera.y);
    },
    [map.config, moveCamera, size.width, size.height]
  );

  const viewBox = `0 0 ${size.width} ${size.height}`;
  // The land is its own picture under the frame's, kept as it is while the frame moves: its filters are drawn once, not
  // on every step of a drag (the frame's picture has its own layer, .hud-minimap-view)
  const land = useMemo(
    () => (
      <svg className="hud-minimap-land" aria-hidden="true" viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
        <defs>
          <PoliticalLookFilters id="mini-map" tile={TILE_PX} area={{ x: -120, y: -120, width: size.width + 240, height: size.height + 240 }} />
        </defs>
        {/* The sea reaches into the letterbox, so a box wider than the map shows water, not a band */}
        <rect className="hud-minimap-sea" x={-size.width} y={-size.height} width={size.width * 3} height={size.height * 3} />
        <path className="hud-minimap-coast" d={extras.land} filter="url(#mini-map-coast)" />
        {/* Each country smoothed on its own, so two neighbours keep a clean edge instead of blending into each other */}
        {layers.map((layer) => (
          <path key={layer.countryId ?? "unheld"} d={layer.path} style={{ fill: softFlag(layer.fill) }} filter="url(#mini-map-smooth)" data-country={layer.countryId} />
        ))}
        {extras.capitals.map((c) => (
          <polygon
            key={`${c.x}-${c.y}`}
            className={c.human ? "hud-minimap-capital hud-minimap-capital-ours" : "hud-minimap-capital"}
            points={starPoints(c.x, c.y, c.human ? 30 : 22)}
            data-testid={c.human ? "mini-map-our-capital" : undefined}
          />
        ))}
      </svg>
    ),
    [viewBox, size.width, size.height, extras, layers]
  );

  if (size.width === 0 || size.height === 0) return null;
  const frame = area && viewportFrame({ x: cameraX, y: cameraY }, zoom, area, map.config);

  return (
    <div className="hud-minimap" data-testid="mini-map">
      <div className="hud-minimap-title">
        <span className="hud-minimap-name" aria-hidden="true">World</span>
        <ZoomButtons area={area} />
        <CenterButton />
      </div>
      {land}
      <svg
        ref={svgRef}
        className="hud-minimap-view"
        role="img"
        aria-label="Mini map: click or drag to move the map there"
        viewBox={viewBox}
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
        {frame && (
          <>
            <path
              className="hud-minimap-dim"
              d={`M${-size.width} ${-size.height}H${size.width * 2}V${size.height * 2}H${-size.width}Z M${frame.x} ${frame.y}V${frame.y + frame.height}H${frame.x + frame.width}V${frame.y}Z`}
              fillRule="evenodd"
            />
            <rect
              className="hud-minimap-frame"
              data-testid="mini-map-frame"
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              vectorEffect="non-scaling-stroke"
            />
            <path className="hud-minimap-corners-ink" d={frameCorners(frame)} vectorEffect="non-scaling-stroke" />
            <path className="hud-minimap-corners" d={frameCorners(frame)} vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
    </div>
  );
};
