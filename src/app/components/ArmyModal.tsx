"use client";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useGameStore } from "../store/rootStore";
import {
  activeGroupIds,
  ARMY_REASON,
  armyView,
  attackScreenControl,
  categoryCounts,
  disbandControl,
  disbandQuestion,
  marchControl,
  stanceControl,
  stepCategory,
  type ArmyControl,
  type AttackCancelView,
  type GeneralRowView,
  type RegimentRowView,
} from "./army/armyView";
import { InkPicture, RegimentPicture, UiIcon } from "./art/ArtPicture";
import { GENERAL_ART, MARK_ART } from "./art/inkArt";
import { moveButtonText, moveChoice, selectedForceText, transportText } from "./army/moveChoice";
import styles from "./army/Army.module.css";
import { Modal, useEscapeFirst } from "./Modal";

interface ConfirmDisbandProps {
  question: string;
  onDisband: () => void;
  onKeep: () => void;
}

/** "Disband 2nd Regulars? ..." asked in place, like the war question (FR-178); Escape anywhere in the dialog keeps them. */
const ConfirmDisband: React.FC<ConfirmDisbandProps> = ({ question, onDisband, onKeep }) => {
  const panel = useRef<HTMLDivElement>(null);
  const questionId = useId();
  useEffect(() => {
    panel.current?.focus();
  }, []);
  useEscapeFirst(onKeep);
  return (
    <div ref={panel} tabIndex={-1} className={styles.confirm} role="group" aria-label="Confirm disband" aria-describedby={questionId}>
      <p id={questionId} data-testid="disband-question">
        {question}
      </p>
      <button className={`${styles.button} ${styles.dangerButton}`} onClick={onDisband}>
        Yes, disband
      </button>
      <button className={styles.button} onClick={onKeep}>
        Keep them
      </button>
    </div>
  );
};

/** A control's reason beside it while it is disabled, and its accessible description (FR-211, FR-257's rule). */
const Reason: React.FC<{ id: string; control: ArmyControl; testId?: string }> = ({ id, control, testId }) =>
  control.refusal ? (
    <span id={id} className={styles.reason} data-testid={testId}>
      {control.refusal}
    </span>
  ) : null;

interface RowProps {
  row: RegimentRowView;
  /** It has a tick box: Available in the Active tab, on guard in the Defend tab (FR-718). */
  pickable: boolean;
  ticked: boolean;
  onTick: (id: string, on: boolean) => void;
  onSubmit: (control: ArmyControl) => void;
}

/** FR-713: "2 medals" beside a regiment's name; nothing without. */
const Medals: React.FC<{ count?: number }> = ({ count }) =>
  count ? <span className={styles.medals} data-testid="medals">{count === 1 ? "1 medal" : `${count} medals`}</span> : null;

/** FR-715: our Generals: the one commanding here, or "Bring the 1st General here" for one elsewhere. */
const Generals: React.FC<{ rows: readonly GeneralRowView[]; onSubmit: (control: ArmyControl) => void }> = ({ rows, onSubmit }) => {
  const reasonId = useId();
  return (
    <section className={styles.generals} aria-label="Generals">
      <h3 className={styles.label}>Generals</h3>
      <ul>
        {rows.map((g, i) => (
          <li key={g.id} data-testid={`general-${g.name}`}>
            {/* FR-951: the mounted General, decorative beside his name */}
            <InkPicture src={GENERAL_ART} alt="" size={28} className={styles.rowPicture} testId="general-picture" />
            <span>{g.text}</span>
            {g.bring && (
              <>
                <button className={`${styles.button} ${styles.small}`} disabled={g.bring.refusal !== undefined}
                  aria-describedby={g.bring.refusal ? `${reasonId}-${i}` : undefined} onClick={() => onSubmit(g.bring!)}>
                  {g.bring.label}
                </button>
                <Reason id={`${reasonId}-${i}`} control={g.bring} />
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const RegimentRow: React.FC<RowProps> = ({ row, pickable, ticked, onTick, onSubmit }) => {
  const reasonId = useId();
  const upgradeReasonId = useId();
  const statusClass =
    row.status === "Disband ordered" ? styles.disbanding : row.cancel?.label === "Cancel attack" || row.cancel?.label === "Cancel landing" ? styles.attacking : row.cancel ? styles.marching : row.selectable ? "" : styles.militia;
  return (
    <tr data-testid={`regiment-${row.name}`}>
      <td>
        {pickable ? (
          <label className={styles.pick}>
            <input type="checkbox" checked={ticked} onChange={(e) => onTick(row.id, e.target.checked)} />
            <RegimentPicture type={row.type} size={28} className={styles.rowPicture} />
            {row.name}
            <Medals count={row.medals} />
          </label>
        ) : (
          <span className={styles.unpicked}>
            <RegimentPicture type={row.type} size={28} className={styles.rowPicture} />
            {row.name}
            <Medals count={row.medals} />
          </span>
        )}
      </td>
      <td data-testid="category">{row.category}</td>
      <td className={styles.number} data-testid="arms">
        {row.arms}
      </td>
      <td data-testid="health">
        <span className={styles.health}>
          <span className={styles.healthTrack} aria-hidden="true">
            <span className={styles.healthFill} data-testid="health-bar" style={{ width: `${row.health}%` }} />
          </span>
          <span className={styles.healthNumber}>{row.health}%</span>
        </span>
      </td>
      <td>
        <span className={styles.status}>
          <span className={statusClass} data-testid="status">
            {row.status}
          </span>
          {row.cancel && (
            <>
              <button
                className={`${styles.button} ${styles.small}`}
                aria-label={`${row.cancel.label} of ${row.name}`}
                disabled={row.cancel.refusal !== undefined}
                aria-describedby={row.cancel.refusal ? reasonId : undefined}
                onClick={() => onSubmit(row.cancel!)}
              >
                {row.cancel.label}
              </button>
              <Reason id={reasonId} control={row.cancel} />
            </>
          )}
          {row.upgrade && (
            <>
              <button
                className={`${styles.button} ${styles.small}`}
                aria-label={`${row.upgrade.label}: ${row.name}`}
                disabled={row.upgrade.refusal !== undefined}
                aria-describedby={row.upgrade.refusal ? upgradeReasonId : undefined}
                onClick={() => onSubmit(row.upgrade!)}
              >
                {row.upgrade.label}
              </button>
              <Reason id={upgradeReasonId} control={row.upgrade} />
            </>
          )}
        </span>
      </td>
    </tr>
  );
};

/** FR-718: one tab's regiments; the head's tick box ticks or unticks every one that may be ticked. */
const RegimentTable: React.FC<{
  rows: readonly RegimentRowView[];
  pickable: (row: RegimentRowView) => boolean;
  ticked: readonly string[];
  onTick: (id: string, on: boolean) => void;
  onTickAll: (on: boolean) => void;
  onSubmit: (control: ArmyControl) => void;
  legendId: string;
  armsLegend: string;
  label: string;
}> = ({ rows, pickable, ticked, onTick, onTickAll, onSubmit, legendId, armsLegend, label }) => {
  const picks = rows.filter(pickable);
  const all = picks.length > 0 && picks.every((r) => ticked.includes(r.id));
  return (
    <div className={styles.listPane} role="region" aria-label={label} tabIndex={0}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">
              {picks.length > 0 ? (
                <label className={styles.pick}>
                  <input type="checkbox" aria-label={`Tick all: ${label}`} checked={all} onChange={(e) => onTickAll(e.target.checked)} />
                  Regiment
                </label>
              ) : (
                "Regiment"
              )}
            </th>
            <th scope="col">Category</th>
            <th scope="col" className={styles.number} aria-describedby={legendId} title={armsLegend}>
              Arms
            </th>
            <th scope="col">Health</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <RegimentRow key={row.id} row={row} pickable={pickable(row)} ticked={ticked.includes(row.id)} onTick={onTick} onSubmit={onSubmit} />
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * FR-1218 (J12, OC-34): the original sends N of a category with arrows; here one line per category of the tickable
 * regiments, "Regular Infantry 1 of 2" with − and +, moving the same ticks as the boxes below.
 */
const CategoryCounts: React.FC<{ rows: readonly RegimentRowView[]; ticked: readonly string[]; onTicks: (ticks: string[]) => void }> = ({ rows, ticked, onTicks }) => {
  const titleId = useId();
  const lines = categoryCounts(rows, ticked);
  if (lines.length === 0) return null;
  return (
    <div className={`${styles.controlGroup} ${styles.categoryCounts}`} role="group" aria-labelledby={titleId} data-testid="category-counts">
      <span id={titleId} className={styles.label}>
        Send by category
      </span>
      {lines.map((line) => (
        <span key={line.category} className={styles.categoryCount} data-testid={`category-${line.category}`}>
          <button className={`${styles.button} ${styles.small}`} aria-label={`One fewer ${line.category}`} disabled={line.ticked === 0}
            onClick={() => onTicks(stepCategory(rows, ticked, line.category, -1))}>
            −
          </button>
          <span>
            {line.category} {line.ticked} of {line.total}
          </span>
          <button className={`${styles.button} ${styles.small}`} aria-label={`One more ${line.category}`} disabled={line.ticked === line.total}
            onClick={() => onTicks(stepCategory(rows, ticked, line.category, 1))}>
            +
          </button>
        </span>
      ))}
    </div>
  );
};

type ArmyTab = "active" | "defend";
const TABS: readonly ArmyTab[] = ["active", "defend"];
const TAB_NAME: Record<ArmyTab, string> = { active: "Active", defend: "Defend" };

/** FR-420: "Cancel attack on Arvelia" for each planned attack out of the province; the rows keep their own Cancel. */
const AttackCancels: React.FC<{ cancels: AttackCancelView[]; onCancel: (cancel: AttackCancelView) => void }> = ({ cancels, onCancel }) => {
  const titleId = useId();
  const reasonIds = useId();
  return (
    <div className={styles.controlGroup} role="group" aria-labelledby={titleId} data-testid="attack-cancels">
      <span id={titleId} className={styles.label}>
        Planned attacks
      </span>
      {cancels.map((cancel, i) => (
        <React.Fragment key={cancel.toProvinceId}>
          <button
            className={styles.button}
            disabled={cancel.refusal !== undefined}
            aria-describedby={cancel.refusal ? `${reasonIds}-${i}` : undefined}
            onClick={() => onCancel(cancel)}
          >
            {cancel.label}
          </button>
          <Reason id={`${reasonIds}-${i}`} control={{ order: cancel.orders[0], refusal: cancel.refusal }} />
        </React.Fragment>
      ))}
    </div>
  );
};

/** FR-770: the map's line once "Choose on map" closes the Army screen. */
export const MAP_PICK_TEXT = "Click where to send them: a province of ours (on foot next door, by rail farther, by sea to our squadron's coast), or a bordering foreign one to attack.";

/** The Army screen of one province (FR-211); keyed by the province, so the ticks start empty for each. */
const ArmyScreen: React.FC<{ provinceId: string }> = ({ provinceId }) => {
  const close = useGameStore((s) => s.closeArmy);
  const selection = useGameStore((s) => s.armySelection);
  const selectRegiments = useGameStore((s) => s.selectRegiments);
  const openAttack = useGameStore((s) => s.openAttack);
  const submitOrder = useGameStore((s) => s.submitOrder);
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const titleId = useId();
  const selectId = useId();
  const marchReasonId = useId();
  const disbandReasonId = useId();
  const legendId = useId();
  const disbandButton = useRef<HTMLButtonElement>(null);
  const attackButton = useRef<HTMLButtonElement>(null);
  // The ticks are the army selection (FR-230): they stay when the screen closes, so a click on a bordering enemy
  // province attacks with them; another province's screen starts with none ticked
  const ticked = useMemo(() => (selection?.provinceId === provinceId ? selection.regimentIds : []), [selection, provinceId]);
  const setTicked = (update: (list: string[]) => string[]) => selectRegiments(provinceId, update(ticked));
  // FR-279: back from the Attack screen it opens on the attacked province's entry, as the player left it
  const [returnedTo] = useState(() => useGameStore.getState().armyTargetId ?? undefined);
  const [chosen, setChosen] = useState<string | undefined>(returnedTo);
  const [asking, setAsking] = useState(false);

  const view = useMemo(() => armyView(game, nationId, provinceId), [game, nationId, provinceId]);
  // FR-718: two tabs, Active (they march as a group) and Defend (militia and the regiments set to defend); it opens on
  // Active unless only the Defend tab has regiments
  const activeRows = view.rows.filter((r) => r.tab === "active");
  const defendRows = view.rows.filter((r) => r.tab === "defend");
  const [tab, setTab] = useState<ArmyTab>(() => (activeRows.length === 0 && defendRows.length > 0 ? "defend" : "active"));
  const tabsId = useId();
  const tabId = (t: ArmyTab) => `${tabsId}-${t}`;
  const panelId = `${tabsId}-panel`;
  // FR-718: the Defend tab's ticks (guards to make active); they are not the army selection
  const [guardTicks, setGuardTicks] = useState<string[]>([]);
  // FR-718 (owner 2026-12-02: "active troops (auto selected)"): the screen opens with the free active regiments ticked,
  // so they go as a group; back from the Attack screen (FR-279: none left after Attack), or with ticks here already, the
  // player's ticks stay
  useEffect(() => {
    const current = useGameStore.getState().armySelection;
    const group = activeGroupIds(useGameStore.getState().game, nationId, provinceId);
    // review F3: a province with no free active regiment leaves a group selected elsewhere as it is
    if (!returnedTo && current?.provinceId !== provinceId && group.length > 0) selectRegiments(provinceId, group);
    // only when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Only regiments that are still Available count as ticked, in the list's order
  const selected = view.rows.filter((r) => r.selectable && ticked.includes(r.id));
  const selectedIds = selected.map((r) => r.id);
  const target = view.targets.find((t) => t.id === chosen) ?? view.targets[0];
  // FR-230: an "Attack Arvelia" entry turns March into "Attack…", which opens the Attack screen with the ticked regiments,
  // in this screen's place (FR-279)
  const attacking = target?.kind === "attack";
  // FR-773: the destination decides how they go (on foot, by rail, by sea); one button, named for the way
  const choice = target && !attacking ? moveChoice(game, nationId, provinceId, selectedIds, target.id) : undefined;
  const march = attacking ? attackScreenControl(game, nationId, provinceId, selectedIds, target.id) : choice?.control ?? marchControl(game, nationId, provinceId, selectedIds, target?.id);
  const goText = choice ? moveButtonText(game, nationId, choice.kind, target!.id) : "March";
  const disband = disbandControl(game, nationId, provinceId, selectedIds);
  const toDefend = stanceControl(game, nationId, provinceId, selectedIds, "defend");
  const guardIds = defendRows.filter((r) => r.guard && guardTicks.includes(r.id)).map((r) => r.id);
  const toActive = stanceControl(game, nationId, provinceId, guardIds, "active");
  const toDefendReasonId = useId();
  const toActiveReasonId = useId();

  const tick = (id: string, on: boolean) => setTicked((list) => (on ? [...list, id] : list.filter((x) => x !== id)));
  const clearTicks = () => setTicked(() => []);
  const send = (control: ArmyControl) => {
    submitOrder(control.order);
  };
  const keep = () => {
    setAsking(false);
    disbandButton.current?.focus();
  };

  // FR-279: the focus goes back to "Attack…", the control that opened the Attack screen (after the Modal's own first
  // focus, which runs before this parent's effect); a disabled one (the ticks went with the order) cannot take it
  useEffect(() => {
    if (returnedTo) attackButton.current?.focus();
  }, [returnedTo]);

  return (
    <Modal titleId={titleId} onClose={close} overlayClassName={styles.overlay} className={styles.dialog}>
      <header className={styles.header}>
        <h2 id={titleId}>
          <UiIcon src={MARK_ART.army} />{view.title}
        </h2>
        <span className={styles.summary} data-testid="force-size">
          Force Size: <strong>{view.forceSize}</strong>
        </span>
        <span className={styles.summary} data-testid="army-upkeep-here">
          {view.upkeepHere}
        </span>
        <button className={styles.closeButton} onClick={close} aria-label="Close army">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {/* FR-266: the whole army's upkeep apart from this province's, so a militia-only province reads $0 above */}
      <p className={styles.subSummary} data-testid="army-upkeep">
        {view.upkeep}
      </p>

      {view.upkeepWarning && (
        <div className={styles.warning} role="status" data-testid="army-upkeep-warning">
          {view.upkeepWarning}
        </div>
      )}

      {view.rows.length === 0 ? (
        <p className={styles.empty} data-testid="no-army">
          No regiment of ours is here.
        </p>
      ) : (
        <div role="tablist" aria-label="Regiment lists" className={styles.tabs}>
          {TABS.map((t, index) => (
            <button key={t} id={tabId(t)} type="button" role="tab" aria-selected={t === tab} aria-controls={t === tab ? panelId : undefined}
              tabIndex={t === tab ? 0 : -1} onClick={() => setTab(t)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
                event.preventDefault();
                const target = event.key === "Home" ? TABS[0] : event.key === "End" ? TABS[TABS.length - 1] : TABS[(index + 1) % TABS.length];
                setTab(target);
                event.currentTarget.ownerDocument.getElementById(tabId(target))?.focus();
              }}>
              {TAB_NAME[t]} ({t === "active" ? activeRows.length : defendRows.length})
            </button>
          ))}
        </div>
      )}

      {view.rows.length > 0 && (
        <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)} className={styles.tabPanel}>
          {tab === "active" ? (
            activeRows.length === 0 ? (
              <p className={styles.empty} data-testid="no-active">
                No active regiment here. Tick regiments in the Defend tab and make them active to march them.
              </p>
            ) : (
              <>
              <CategoryCounts rows={activeRows} ticked={ticked} onTicks={(ticks) => setTicked(() => ticks)} />
              <RegimentTable rows={activeRows} pickable={(r) => r.selectable} ticked={ticked} onTick={tick}
                onTickAll={(on) => setTicked(() => (on ? activeRows.filter((r) => r.selectable).map((r) => r.id) : []))}
                onSubmit={send} legendId={legendId} armsLegend={view.armsLegend} label="Active regiments" />
              </>
            )
          ) : defendRows.length === 0 ? (
            <p className={styles.empty} data-testid="no-defenders">
              No regiment defends here. Tick regiments in the Active tab and set them to defend to keep them here.
            </p>
          ) : (
            <RegimentTable rows={defendRows} pickable={(r) => r.guard === true} ticked={guardTicks}
              onTick={(id, on) => setGuardTicks((list) => (on ? [...list, id] : list.filter((x) => x !== id)))}
              onTickAll={(on) => setGuardTicks(on ? defendRows.filter((r) => r.guard).map((r) => r.id) : [])}
              onSubmit={send} legendId={legendId} armsLegend={view.armsLegend} label="Defending regiments" />
          )}
        </div>
      )}

      {view.rows.length > 0 && (
        <p id={legendId} className={styles.legend} data-testid="arms-legend">
          {view.armsLegend}
        </p>
      )}

      {view.generals.length > 0 && <Generals rows={view.generals} onSubmit={send} />}

      {view.attackCancels.length > 0 && (
        // One order a regiment, sent together (FR-420)
        <AttackCancels cancels={view.attackCancels} onCancel={(cancel) => cancel.orders.forEach((order) => submitOrder(order))} />
      )}

      {/* FR-267: militia never march or disband, so a militia-only province has no controls, only the reason, once */}
      {view.militiaOnly && tab === "defend" && (
        <p className={styles.noOrders} data-testid="army-no-orders">
          {ARMY_REASON.militiaStay}
        </p>
      )}

      {/* FR-718: the ticked guards back to the Active tab, where they are ticked to go with the group */}
      {tab === "defend" && defendRows.some((r) => r.guard) && (
        <div className={styles.controls}>
          <div className={styles.controlGroup}>
            <button className={styles.button} disabled={toActive.refusal !== undefined}
              aria-describedby={toActive.refusal ? toActiveReasonId : undefined}
              onClick={() => {
                if (submitOrder(toActive.order).ok) {
                  setGuardTicks([]);
                  selectRegiments(provinceId, [...ticked, ...guardIds]);
                }
              }}>
              Make active
            </button>
            <Reason id={toActiveReasonId} control={toActive} testId="activate-reason" />
          </div>
        </div>
      )}

      {tab === "active" && activeRows.length > 0 && (
        <div className={styles.controls}>
          {/* FR-770 (owner 2026-12-02): the ticked regiments march or attack by a click on the map; the screen closes
              and keeps the ticks, and the map's line says what to click */}
          <div className={styles.controlGroup}>
            <button
              type="button"
              className={`${styles.button} ${styles.mapButton}`}
              disabled={selectedIds.length === 0}
              aria-describedby={selectedIds.length === 0 && march.refusal ? marchReasonId : undefined}
              onClick={() => {
                close();
                useGameStore.getState().showMapStatus(MAP_PICK_TEXT);
              }}
            >
              Choose on map
            </button>
          </div>
          <div className={styles.controlGroup}>
            <label htmlFor={selectId} className={styles.label}>
              March to
            </label>
            <select id={selectId} className={styles.select} value={target?.id ?? ""} disabled={view.targets.length === 0} onChange={(e) => setChosen(e.target.value)}>
              {view.targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.text}
                </option>
              ))}
            </select>
            {attacking ? (
              <button
                ref={attackButton}
                className={`${styles.button} ${styles.attackButton}`}
                disabled={march.refusal !== undefined}
                aria-describedby={march.refusal ? marchReasonId : undefined}
                onClick={() => openAttack({ fromProvinceId: provinceId, toProvinceId: target.id, regimentIds: selectedIds, fromArmyScreen: true })}
              >
                Attack…
              </button>
            ) : (
              <button
                className={styles.button}
                disabled={march.refusal !== undefined}
                aria-describedby={march.refusal ? marchReasonId : undefined}
                onClick={() => {
                  if (submitOrder(march.order).ok) clearTicks();
                }}
              >
                {goText}
              </button>
            )}
            <Reason id={marchReasonId} control={march} testId="march-reason" />
          </div>
          <div className={styles.controlGroup}>
            <button
              ref={disbandButton}
              className={styles.button}
              disabled={disband.refusal !== undefined}
              aria-describedby={disband.refusal ? disbandReasonId : undefined}
              aria-expanded={asking && selected.length > 0}
              onClick={() => setAsking((open) => !open)}
            >
              Disband
            </button>
            <Reason id={disbandReasonId} control={disband} testId="disband-reason" />
          </div>
          {/* FR-718: the ticked regiments to the Defend tab: on guard here, out of the group */}
          <div className={styles.controlGroup}>
            <button className={styles.button} disabled={toDefend.refusal !== undefined}
              aria-describedby={toDefend.refusal ? toDefendReasonId : undefined}
              onClick={() => {
                if (submitOrder(toDefend.order).ok) clearTicks();
              }}>
              Set to defend
            </button>
            <Reason id={toDefendReasonId} control={toDefend} testId="defend-reason" />
          </div>
        </div>
      )}

      {/* FR-773: rail and sea are ways of going in "March to", not panels of their own; their limits in one line */}
      {tab === "active" && activeRows.length > 0 && (
        <p className={styles.legend} data-testid="transport-line">
          {transportText(game, nationId)}
        </p>
      )}
      {/* FR-1135 (J17): the ticked regiments' force size, which the rail limit above is counted in */}
      {tab === "active" && activeRows.length > 0 && (
        <p className={styles.legend} data-testid="selected-force-size">
          {selectedForceText(game, selectedIds)}
        </p>
      )}

      {asking && selected.length > 0 && tab === "active" && (
        <ConfirmDisband
          question={disbandQuestion(selected.map((r) => r.name))}
          onDisband={() => {
            if (disband.refusal === undefined) send(disband);
            clearTicks();
            setAsking(false);
          }}
          onKeep={keep}
        />
      )}
    </Modal>
  );
};

/**
 * The Army screen (FR-211; Imp1 Garrison Book, rules 11 section 5.2): our regiments in one province with their picture
 * (FR-272), category, ARMS, health and status; tick the Available ones to march them to a bordering province of ours, to
 * attack a bordering province of another country ("Attack Arvelia", then "Attack…" opens the Attack screen, FR-230) or
 * to disband them (asked in place first); cancel a march or an attack, or a whole attack (FR-420). Opened from our marker on the map (FR-210, store flag `armyProvinceId`). Every
 * control sends one order through submitOrder; a control the engine would refuse is disabled and says why.
 */
export const ArmyModal: React.FC = () => {
  const provinceId = useGameStore((s) => s.armyProvinceId);
  if (!provinceId) return null;
  return <ArmyScreen key={provinceId} provinceId={provinceId} />;
};

export default ArmyModal;
