"use client";
import React, { useMemo } from "react";
import { THEME } from "@/styles/theme";
import type { CursorAction } from "@/hooks/tileCursor";
import { useTileVisuals } from "@/hooks/useTileVisuals";
import { placeNames } from "../map/mapNames";
import { softFlag } from "../map/politicalLook";
import type { TacticalLine } from "../map/tacticalMap";
import { paleLand } from "./DiplomacyWorldMap";
import type { MilitaryMapView, MilitaryProvinceView, MilitaryShipView } from "./militaryMapView";
import styles from "./DiplomacyScreen.module.css";

/** FR-1205 to FR-1208: the tactical map's click-to-order on the same drawing (absent on the Diplomacy screen). */
export interface TacticalMode {
  /** Each province's cursor for the selected unit (FR-1206, FR-1207); none with nothing selected. */
  targets: ReadonlyMap<string, CursorAction>;
  /** The province whose regiments are selected (pressed). */
  armyProvince?: string;
  /** Our squadron selected (pressed). */
  fleetId: string | null;
  selectShip: (fleetId: string) => void;
  /** This turn's moves (FR-1208). */
  lines: readonly TacticalLine[];
}

interface Props {
  view: MilitaryMapView;
  selectedProvince?: string;
  select: (provinceId: string) => void;
  tactical?: TacticalMode;
}

const onKey = (act: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  act();
};

/**
 * FR-1205, FR-1206: a province on the tactical map: a button with the cursor of what its click does (the way's picture,
 * or "not allowed" with the reason as its tooltip, FR-1141), pressed while its regiments are selected.
 */
function TargetProvince({ p, target, pressed, select }: { p: MilitaryProvinceView; target: CursorAction | undefined; pressed: boolean; select: (id: string) => void }) {
  const { cursor } = useTileVisuals(target ?? null);
  const blocked = target?.type === "blocked";
  const kind = !target ? undefined : target.type === "blocked" ? "blocked" : target.type === "army" ? target.kind : target.type;
  return (
    <path
      d={p.d}
      fill={p.fill}
      fillRule="evenodd"
      className={styles.province}
      style={{ cursor }}
      data-province={p.id}
      data-target={kind}
      role="button"
      tabIndex={0}
      aria-label={p.label}
      aria-pressed={pressed}
      aria-disabled={blocked || undefined}
      onClick={() => select(p.id)}
      onKeyDown={onKey(() => select(p.id))}
    >
      <title>{blocked ? target.reason : p.label}</title>
    </path>
  );
}

const LINE_KINDS: TacticalLine["kind"][] = ["walk", "rail", "sea", "attack", "voyage"];

/** FR-1208: the colour of a move's line: the attack red, the movement green, our squadron's gold. */
const lineColour = (kind: TacticalLine["kind"]) => (kind === "attack" ? THEME.armyAttack : kind === "voyage" ? "var(--color-military-ours)" : THEME.armyMove);

/** The tallest column, in view units: about 45 px on screen at the map's usual 650 px. */
const COLUMN = 120;
/** FR-1767: on the Diplomacy screen's page every province of the world shows at once: shorter, so a column stays by its province. */
const PAGE_COLUMN = 84;
const BAR = 18;

/** FR-1105: one province's two columns at its seat: ours on the left, the others' on the right (a range drawn open); on the page one alone stands on it. */
function Columns({ p, top, tactical, scale }: { p: MilitaryProvinceView; top: number; tactical: boolean; scale: number }) {
  const h = (n: number) => (n <= 0 ? 0 : Math.max(6, (n / top) * (tactical ? COLUMN : PAGE_COLUMN)));
  const base = p.seat.y + 14;
  const ours = h(p.ours);
  const o = p.others;
  const solid = o.kind === "exact" ? h(o.count) : o.kind === "estimate" ? h(o.low) : 0;
  const range = o.kind === "estimate" ? h(o.high) : 0;
  const alone = !tactical && (ours > 0) !== (solid > 0 || range > 0);
  const left = alone ? p.seat.x - BAR / 2 : p.seat.x - BAR - 1;
  const right = alone ? p.seat.x - BAR / 2 : p.seat.x + 1;
  return (
    <g data-columns-for={p.id} aria-hidden="true" className={styles.militaryOverlay}
      transform={scale === 1 ? undefined : `translate(${p.seat.x * (1 - scale)} ${base * (1 - scale)}) scale(${scale})`}>
      {ours > 0 && (
        <g data-column="ours">
          <rect className={styles.columnOurs} x={left} y={base - ours} width={BAR} height={ours} />
          <text className={styles.columnCount} x={left + BAR / 2} y={base - ours - 7} textAnchor="middle">
            {p.ours}
          </text>
        </g>
      )}
      {range > 0 && <rect className={styles.columnRange} data-column="range" x={right} y={base - range} width={BAR} height={range} />}
      {solid > 0 && <rect className={styles.columnOthers} data-column="others" x={right} y={base - solid} width={BAR} height={solid} />}
      {(solid > 0 || range > 0) && (
        <text className={styles.columnCount} x={right + BAR / 2} y={base - Math.max(solid, range) - 7} textAnchor="middle">
          {o.kind === "exact" ? o.count : o.kind === "estimate" ? (o.low === o.high ? o.low : `${o.low}-${o.high}`) : ""}
        </text>
      )}
      {tactical && o.kind === "unknown" && (
        <text className={styles.columnUnknown} data-column="unknown" x={right + BAR / 2} y={base - 4} textAnchor="middle">
          ?
        </text>
      )}
      {(ours > 0 || range > 0 || solid > 0) && <line className={styles.columnFoot} x1={left - 3} x2={right + BAR + 3} y1={base} y2={base} />}
    </g>
  );
}

/**
 * FR-1767 (owner 2027-01-02: "we will also show the fleet power in a similar way with columns"): a squadron where it lies, its
 * warships as a column beside it, ours gold and the others' red as the regiments' are.
 */
function FleetColumn({ ships, own, top }: { ships: number; own: boolean; top: number }) {
  const height = Math.max(10, (ships / top) * PAGE_COLUMN);
  return (
    <g data-fleet-column={own ? "ours" : "others"}>
      <rect className={own ? styles.columnOurs : styles.columnOthers} x={20} y={18 - height} width={BAR} height={height} />
      <line className={styles.columnFoot} x1={17} x2={20 + BAR + 3} y1={18} y2={18} />
      <text className={styles.columnCount} x={20 + BAR / 2} y={18 - height - 6} textAnchor="middle">
        {ships}
      </text>
    </g>
  );
}

/** The room a squadron and its column take, in view units; the places a crowded one moves to, in those steps. */
const SHIP_ROOM = { x: 66, y: 46 };
const ASIDE = [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [0, -2]];

/** FR-1767: squadrons off one coast stand beside each other, none over another; ours keeps its place first. */
function apart(ships: readonly MilitaryShipView[], scale: number): MilitaryShipView[] {
  const placed: MilitaryShipView[] = [];
  const [w, h] = [SHIP_ROOM.x * scale, SHIP_ROOM.y * scale];
  for (const ship of [...ships].sort((a, b) => Number(b.own) - Number(a.own))) {
    const spots = ASIDE.map(([dx, dy]) => ({ ...ship, x: ship.x + dx * w, y: ship.y + dy * h }));
    placed.push(spots.find((s) => placed.every((p) => Math.abs(p.x - s.x) >= w - 0.5 || Math.abs(p.y - s.y) >= h - 0.5)) ?? ship);
  }
  return placed;
}

/** The country names' lettering (.militaryName) and the room they keep to the map's edge, in view units. */
const NAME_SIZE = 30;
const NAME_EDGE = 12;

/**
 * FR-1104 (roadmap I4, owner 2026-12-10, after the original's province map): every province in its owner's colour with its
 * edge drawn (on the Diplomacy screen the land our scouts do not see pale, FR-1687) and the countries' borders stronger; our regiments and the others' as two columns at each province's city
 * (FR-1105); every squadron on the water with its ship count, ours ringed in gold (FR-1106), on the Diplomacy screen as a column (FR-1767). A click on a province shows
 * it on the page beside the map; the page's list is the keyboard's way in. FR-1205 to FR-1208: with `tactical` it is the tactical map: the
 * provinces and our squadrons are buttons, each province with its click's cursor, and this turn's moves drawn as lines.
 */
export function MilitaryMap({ view, selectedProvince, select, tactical }: Props) {
  const selected = view.provinces.find((p) => p.id === selectedProvince);
  // FR-1416: the country names clear of each other
  const places = useMemo(() => {
    const [, , width, height] = view.viewBox.split(" ").map(Number);
    return placeNames(view.countries.map((c) => ({ id: c.id, name: c.name, ...c.centre })), NAME_SIZE, { width, height }, NAME_EDGE);
  }, [view]);
  // FR-1687: on a world of small provinces the Diplomacy screen's columns shrink with them, down to letters still readable
  const scale = tactical ? 1 : Math.min(1, Math.max(0.75, view.tile / 26));
  const ships = tactical ? view.ships : apart(view.ships, scale);
  return (
    <svg className={`${styles.map} ${styles.militaryMap} ${tactical ? "" : styles.militaryPage}`} viewBox={view.viewBox} role="group" aria-label="Military map" preserveAspectRatio="xMidYMid meet">
      {!tactical && (
        // FR-1692: under the land, so a line ends at the coast
        <g aria-hidden="true" className={styles.militaryOverlay} data-testid="sea-lines">
          <path d={view.sea.lines} className={styles.seaLine} />
          {view.sea.names.map((n) => (
            <text key={n.id} className={styles.seaName} x={n.at.x} y={n.at.y} textAnchor="middle" dy=".35em">
              {n.name}
            </text>
          ))}
        </g>
      )}
      <g>
        {tactical
          ? view.provinces.map((p) => <TargetProvince key={p.id} p={p} target={tactical.targets.get(p.id)} pressed={tactical.armyProvince === p.id} select={select} />)
          : view.provinces.map((p) => (
          <path
            key={p.id}
            d={p.d}
            fill={p.others.kind === "unknown" ? paleLand(p.fill) : softFlag(p.fill)}
            fillRule="evenodd"
            className={styles.province}
            data-province={p.id}
            data-fog={p.others.kind === "unknown" || undefined}
            role="img"
            aria-label={p.label}
            onClick={() => select(p.id)}
          >
            <title>{p.label}</title>
          </path>
        ))}
      </g>
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.borders.map((b) => (
          <path key={b.id} d={b.d} fillRule="evenodd" className={styles.countryBorder} />
        ))}
      </g>
      {selected && <path aria-hidden="true" pointerEvents="none" d={selected.d} fillRule="evenodd" className={styles.provinceSelected} data-testid="province-selected" />}
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.countries.map((c) => {
          const { x, y, size } = places.get(c.id)!;
          return (
            <text key={c.id} className={styles.militaryName} x={x} y={y} textAnchor="middle" dy=".35em"
              style={size < NAME_SIZE ? { fontSize: size, strokeWidth: (5 * size) / NAME_SIZE } : undefined}>
              {c.name}
            </text>
          );
        })}
      </g>
      <g aria-hidden="true" className={styles.militaryOverlay}>
        {view.provinces.map((p) => (
          <circle key={p.id} className={styles.provinceSeat} cx={p.seat.x} cy={p.seat.y + 14} r={3} />
        ))}
      </g>
      {view.provinces.map((p) => (
        <Columns key={p.id} p={p} top={view.top} tactical={!!tactical} scale={scale} />
      ))}
      {tactical && tactical.lines.length > 0 && (
        <g className={styles.militaryOverlay}>
          <defs>
            {LINE_KINDS.map((kind) => (
              <marker key={kind} id={`tactical-arrow-${kind}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={lineColour(kind)} />
              </marker>
            ))}
          </defs>
          {tactical.lines.map((l) => (
            <line
              key={l.key}
              x1={l.from.x}
              y1={l.from.y}
              x2={l.to.x}
              y2={l.to.y}
              stroke={lineColour(l.kind)}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={l.kind === "voyage" ? "12 8" : undefined}
              markerEnd={`url(#tactical-arrow-${l.kind})`}
              role="img"
              aria-label={l.label}
              data-testid="tactical-order"
              data-kind={l.kind}
            >
              <title>{l.label}</title>
            </line>
          ))}
        </g>
      )}
      <g>
        {ships.map((s) => {
          // FR-1205: on the tactical map our squadron is a button that selects it
          const button = tactical && s.own;
          const pick = () => tactical?.selectShip(s.fleetId);
          return (
          <g key={s.fleetId} data-ship={s.fleetId} data-own={s.own} data-on-the-way={s.from ? true : undefined} opacity={s.from ? 0.6 : undefined} transform={`translate(${s.x} ${s.y})${scale === 1 ? "" : ` scale(${scale})`}`} role={button ? "button" : "img"} aria-label={s.label}
            {...(button && { tabIndex: 0, "aria-pressed": tactical.fleetId === s.fleetId, onClick: pick, onKeyDown: onKey(pick), style: { cursor: "pointer" } })}>
            <title>{s.label}</title>
            <circle r={tactical?.fleetId === s.fleetId ? 24 : 20} className={s.own ? styles.shipOurs : styles.shipOthers} style={{ stroke: s.own ? undefined : s.colour }} />
            <image href={s.art} x={-16} y={-16} width={32} height={32} />
            {tactical ? (
              <text className={styles.columnCount} y={34} textAnchor="middle">
                {s.ships}
              </text>
            ) : (
              <FleetColumn ships={s.ships} own={s.own} top={view.fleetTop} />
            )}
          </g>
          );
        })}
      </g>
    </svg>
  );
}
