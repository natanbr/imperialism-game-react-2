import { useId, useState } from "react";
import type { GameState } from "@/types/GameState";
import { Card } from "../card/Card";
import { NO_FORCES_SEEN, scoutingView } from "./scoutingView";

interface Props {
  game: GameState;
  viewerId: string;
  provinceId: string;
}

/**
 * Tile Info's "Scouting report" on another country's province (FR-650): a button, disabled with the reason when no one of
 * ours can scout it, and the read-only report dialog it opens, with the fogged estimate and its accuracy (FR-903). Opening and closing it changes only this component's
 * state: no Order, no store write (NR-041). Nothing on the viewer's own province or without a province.
 */
export function ScoutingReport({ game, viewerId, provinceId }: Props) {
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  const titleId = useId();
  const estimatorId = useId();
  const accuracyId = useId();
  const view = scoutingView(game, viewerId, provinceId);
  // A report that stops being available closes, so it cannot reopen by itself when scouting is possible again
  if (open && (!view || view.refusal)) setOpen(false);
  if (!view) return null;
  return (
    <div className="job-offers" data-testid="tile-scouting">
      <div className="job-offer">
        <button
          type="button"
          className="btn btn-plain"
          disabled={view.refusal !== undefined}
          aria-describedby={view.refusal ? reasonId : undefined}
          onClick={() => setOpen(true)}>
          Scouting report
        </button>
        {view.refusal && (
          <div className="job-reason" id={reasonId}>
            {view.refusal}
          </div>
        )}
      </div>
      {open && !view.refusal && (
        // FR-1300: the one card banner; OK is its footer
        <Card titleId={titleId} describedBy={`${estimatorId} ${accuracyId}`} title={view.title} onClose={() => setOpen(false)} showClose={false}
          overlayClassName="question-overlay" className="question-card" bodyClassName="question-body" portal
          footer={
            <button type="button" className="btn btn-action" onClick={() => setOpen(false)}>
              OK
            </button>
          }>
          <div className="scouting-estimate">
            {view.forces.length > 0 ? (
              // role="list": Safari drops the list role of a list styled list-style: none
              <ul role="list" aria-label="Army forces seen">
                {view.forces.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p>{NO_FORCES_SEEN}</p>
            )}
          </div>
          <p id={estimatorId} className="question-text">
            {view.estimator}
          </p>
          {/* FR-903: how sharp the estimate is and what would sharpen it */}
          <p id={accuracyId} className="question-text" data-testid="scouting-accuracy">
            {view.accuracy}
          </p>
        </Card>
      )}
    </div>
  );
}
