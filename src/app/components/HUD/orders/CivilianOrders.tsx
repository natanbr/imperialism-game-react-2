import React, { useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { validateOrder } from "@/engine";
import { findWorker } from "@/engine/orders/queries";
import { workSites } from "@/engine/orders/workSites";
import { WorkerStatus, WorkerType, type Worker } from "@/types/Workers";
import type { Tile } from "@/types/Tile";
import { InkPicture } from "../../art/ArtPicture";
import { civilianArt } from "../../art/inkArt";
import { placeText, workerJobLabel } from "../../gameText";
import { buyLandOffer, cancelQuestion, jobNote, jobOffers } from "../../tileSiteText";
import { minorLandOf } from "@/engine/overseas/holdings";
import { CivilianWorkList } from "../../CivilianWorkList";
import { JobOfferRow } from "../../TileInfoPanel";
import { completionText } from "../hudView";
import { selectNextCivilian } from "@/hooks/mapActions";
import { submitAndSay } from "@/hooks/tileClickOrders";
import { HudAction, HudActions } from "./HudAction";
import { HudIcon } from "./HudIcons";
import { QuestionCard, sendAll, type UnitQuestion } from "./QuestionCard";
import styles from "./Orders.module.css";

const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** FR-1302: the civilian's state in the HUD's words. */
export function civilianStateText(tile: Tile, worker: Worker, asleep: boolean, skipped: boolean, turn: number): string {
  if (worker.pendingDisband) return "Disbanding next turn";
  if (worker.status === WorkerStatus.Available) return asleep ? "Asleep" : skipped ? "No orders this turn" : "Ready for orders";
  const job = workerJobLabel(tile, worker) ?? worker.status;
  const left = worker.status === WorkerStatus.Working ? completionText(turn, tile, worker.id) : undefined;
  return left ? `${job} · ${left}` : job;
}

/**
 * FR-1302 (owner 2026-12-11, the original's civilian buttons): the selected civilian in the HUD: its picture, where it is
 * and what it does; the other civilians of ours on its tile to pick from; Next unit, Sleep (or Wake), No orders this turn,
 * Disband (at once, FR-1662; Undo disband only for one an older game left waiting for End Turn) and Cancel its order; the jobs it can start here (FR-381) and the tiles of our land it can
 * work, counted, each a click that shows the next on the map (FR-1114, FR-1214). Every button sends the same Orders as
 * Tile Info did; a refused one is "not allowed" (FR-1140).
 */
export const CivilianOrders: React.FC<{ workerId: string }> = ({ workerId }) => {
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const skipped = useGameStore((s) => s.skippedUnitIds);
  const sleeping = useGameStore((s) => s.sleepingUnitIds);
  const selectedTileId = useGameStore((s) => s.selectedTileId);
  const [question, setQuestion] = useState<UnitQuestion | undefined>();
  const found = findWorker(game, workerId);
  if (!found || found.worker.nationId !== nationId) return null;
  const { worker, tile } = found;
  const { selectWorker, selectTile, skipUnit, sleepUnit, wakeUnit } = useGameStore.getState();
  const asleep = sleeping.includes(worker.id);
  const isSkipped = skipped.includes(worker.id);
  const free = worker.status === WorkerStatus.Available && !worker.pendingDisband;
  const others = tile.workers.filter((w) => w.nationId === nationId);
  const offers = free ? jobOffers(game, nationId, worker, tile) : [];
  const note = free ? jobNote(worker, tile) : undefined;
  const sites = free ? workSites(game, nationId, worker.id) : [];
  const siteCount = sites.reduce((n, g) => n + g.tileIds.length, 0);
  const cancel = cancelQuestion(game, nationId, worker, tile);
  // FR-639: our Developer selected and a Minor Nation's tile selected elsewhere: Buy land there (as Tile Info offered it)
  const elsewhere = selectedTileId && selectedTileId !== tile.id ? game.map.tiles.flat().find((t) => t.id === selectedTileId) : undefined;
  const buyAt = elsewhere && free && worker.type === WorkerType.Developer && minorLandOf(game, elsewhere) ? elsewhere : undefined;
  const disband = validateOrder(game, { kind: "disbandCivilian", nationId, workerId: worker.id });
  const name = capital(worker.type);

  const pick = (id: string) => {
    selectTile(tile.id);
    selectWorker(id);
  };

  return (
    <section className={styles.panel} aria-label={`${name} orders`} data-testid="civilian-orders">
      <HudActions label="Civilian actions">
        <HudAction name="Next unit" icon="next" onClick={selectNextCivilian} testId="civilian-next" />
        {asleep ? (
          <HudAction name="Wake" icon="wake" onClick={() => wakeUnit(worker.id)} />
        ) : (
          <HudAction name="Sleep" icon="sleep" refusal={free ? undefined : "Only a civilian without orders can sleep."}
            onClick={() => {
              sleepUnit(worker.id);
              selectNextCivilian();
            }} />
        )}
        <HudAction name="No orders this turn" icon="skip"
          refusal={free ? (isSkipped ? "It already has no orders this turn." : undefined) : "It already has its orders this turn."}
          onClick={() => {
            skipUnit(worker.id);
            selectNextCivilian();
          }} />
        {worker.pendingDisband ? (
          <HudAction name="Undo disband" icon="cancel"
            onClick={() => submitAndSay({ kind: "cancelDisbandCivilian", nationId, workerId: worker.id })} />
        ) : (
          <HudAction name="Disband" icon="disband"
            refusal={disband.ok ? undefined : "Only a civilian without orders this turn can be disbanded."}
            onClick={() =>
              setQuestion({
                title: `Disband ${worker.type}?`,
                consequence: `The ${worker.type} becomes an expert worker at once. The money and paper spent on it are not returned.`,
                confirm: `Disband ${worker.type}`,
                keep: `Keep ${worker.type}`,
                orders: [{ kind: "disbandCivilian", nationId, workerId: worker.id, atOnce: true }],
                after: () => selectWorker(undefined),
              })
            } />
        )}
      </HudActions>

      <header className={styles.unitHeader}>
        <InkPicture src={civilianArt(worker.type)} alt="" size={72} className={styles.unitPicture} testId="civilian-picture" />
        <div className={styles.unitTitle}>
          <h3 className={styles.unitName}>{name}</h3>
          <p className={styles.unitLine} data-testid="civilian-place">{placeText(game, tile.id)}</p>
          {!cancel && <p className={styles.unitLine} data-testid="civilian-state">{civilianStateText(tile, worker, asleep, isSkipped, game.turn)}</p>}
        </div>
      </header>

      {others.length > 1 && (
        <div className={styles.chooser} role="group" aria-label="Civilians here" data-testid="civilian-chooser">
          {others.map((w) => (
            <button key={w.id} type="button" className={styles.chooserItem} aria-pressed={w.id === worker.id}
              aria-label={`${capital(w.type)}: ${civilianStateText(tile, w, sleeping.includes(w.id), skipped.includes(w.id), game.turn)}`}
              title={capital(w.type)} onClick={() => pick(w.id)}>
              <InkPicture src={civilianArt(w.type)} alt="" size={36} />
            </button>
          ))}
        </div>
      )}

      {cancel && (
        // FR-1418: the original's Civilian Report (its order, the time left, Rescind Orders), here without a window over the map
        <div className={styles.section} data-testid="civilian-report">
          <h4 className={styles.sectionTitle}>Its orders</h4>
          <p className={styles.report} data-testid="civilian-state">{civilianStateText(tile, worker, asleep, isSkipped, game.turn)}</p>
          <p className={styles.unitLine}>{`If you cancel: ${cancel.consequence.charAt(0).toLowerCase()}${cancel.consequence.slice(1)}`}</p>
          <button type="button" className="btn btn-plain" onClick={() => (cancel.free ? sendAll(cancel.orders) : setQuestion(cancel))}>
            <HudIcon name="cancel" size={24} /> {cancel.confirm}
          </button>
        </div>
      )}

      {(offers.length > 0 || note) && (
        <div className={styles.section} data-testid="civilian-jobs">
          <h4 className={styles.sectionTitle}>Work here</h4>
          <div className="job-offers">
            {offers.map((offer) => (
              <JobOfferRow key={offer.name} offer={offer} tileId={tile.id} />
            ))}
            {note && <p className="tile-note">{note}</p>}
          </div>
        </div>
      )}

      {buyAt && (
        <div className={styles.section} data-testid="civilian-buy-land">
          <h4 className={styles.sectionTitle}>{`Land at ${buyAt.id}`}</h4>
          <div className="job-offers">
            <JobOfferRow offer={buyLandOffer(game, nationId, worker, buyAt)} tileId={buyAt.id} />
          </div>
        </div>
      )}

      {sites.length > 0 && (
        <div className={styles.section}>
          {/* FR-1302: how many tiles of our land it can work; each resource's button shows them in order */}
          <h4 className={styles.sectionTitle} data-testid="work-site-count">
            {siteCount === 1 ? "1 tile to work" : `${siteCount} tiles to work`}
          </h4>
          <CivilianWorkList game={game} nationId={nationId} worker={worker} />
        </div>
      )}

      {question && <QuestionCard question={question} onDone={() => setQuestion(undefined)} />}
    </section>
  );
};
