"use client";
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useGameStore } from "@/store/rootStore";
import { tutorialSnapshot, tutorialSteps, type TutorialSnapshot } from "./tutorialSteps";
import styles from "./Tutorial.module.css";

/** The box of a target on the screen, or null when it is not to be seen (FR-794). */
interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * FR-794: where the step's control is, if it can be seen: in the document, not under an inert part (the map under the
 * City), not hidden, with a size, and at least partly inside the window. The first match that can be seen wins.
 */
export function targetBox(selector: string | undefined): Box | null {
  if (!selector) return null;
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    if (el.closest("[inert], [hidden]")) continue;
    if (typeof el.checkVisibility === "function" && !el.checkVisibility()) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) continue;
    // Covered (a dialog's backdrop over the top bar, the card itself): what the pointer would hit at its centre is not it
    if (typeof document.elementFromPoint === "function") {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) continue;
    }
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  }
  return null;
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (a !== null && b !== null && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/** FR-794: follows the target as the map scrolls or a dialog opens over it (a light poll; nothing to subscribe to). */
function useTargetBox(selector: string | undefined): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    const measure = () => setBox((old) => {
      const next = targetBox(selector);
      return sameBox(old, next) ? old : next;
    });
    measure();
    const timer = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [selector]);
  return box;
}

/** The ring is drawn this far outside the control. */
const RING_GAP = 4;

/**
 * The tutorial (FR-790 to FR-795): a card at the map's bottom, over every dialog so it can be read while the player does
 * the step, and a ring around the step's control. Not a dialog (no dialog role): the keys "n" and "c" and the map
 * keep working while it shows, and the dialogs keep their own focus. A step that the store shows done moves on by itself
 * (FR-793); Next and Back move without it.
 */
export const Tutorial: React.FC = () => {
  const step = useGameStore((s) => s.tutorialStep);
  return step === null ? null : <TutorialCard step={step} />;
};

const TutorialCard: React.FC<{ step: number }> = ({ step }) => {
  const game = useGameStore((s) => s.game);
  const playerId = useGameStore((s) => s.activeNationId);
  const setStep = useGameStore((s) => s.setTutorialStep);
  const end = useGameStore((s) => s.endTutorial);
  const snapshot = useGameStore(useShallow(tutorialSnapshot));
  const steps = tutorialSteps(game, playerId);
  const index = Math.min(step, steps.length - 1);
  const current = steps[index];
  const last = index === steps.length - 1;
  const titleId = useId();
  const card = useRef<HTMLElement>(null);
  const started = useRef<{ index: number; snapshot: TutorialSnapshot } | null>(null);
  const box = useTargetBox(current.target);

  // FR-793: the snapshot when the step was shown is its start; the step is done when its test says so
  useEffect(() => {
    if (started.current?.index !== index) started.current = { index, snapshot };
    const start = started.current.snapshot;
    // Only a change after the step was shown: Back onto a step already done (the City still open) stays there
    if (!last && current.done?.(snapshot, start) && !current.done(start, start)) setStep(index + 1);
  }, [index, snapshot, current, last, setStep]);

  // FR-790: the card takes the focus when the tutorial starts, so the keyboard lands on it
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      {box && (
        <div
          className={styles.ring}
          data-testid="tutorial-ring"
          aria-hidden="true"
          style={{ top: box.top - RING_GAP, left: box.left - RING_GAP, width: box.width + 2 * RING_GAP, height: box.height + 2 * RING_GAP }}
        />
      )}
      <aside ref={card} className={styles.card} aria-labelledby={titleId} data-testid="tutorial" data-step={current.id} tabIndex={-1} data-edge-scroll="">
        <div className={styles.header}>
          <span className={styles.count}>
            Tutorial · step {index + 1} of {steps.length}
          </span>
          <button type="button" className={styles.close} onClick={end} aria-label="End tutorial" title="End tutorial">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {/* A new step is read out as it comes, by itself or by Next */}
        <div aria-live="polite">
          <h2 id={titleId} className={styles.title}>
            {current.title}
          </h2>
          {current.text.map((line) => (
            <p key={line} className={styles.text}>
              {line}
            </p>
          ))}
          {current.target && !box && current.done && (
            <p className={styles.hint} data-testid="tutorial-hint">
              Cannot see it? Close the screen in front of it, or scroll the map.
            </p>
          )}
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-plain btn-sm" onClick={() => setStep(index - 1)} disabled={index === 0}>
            Back
          </button>
          {last ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={end}>
              Finish
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep(index + 1)}>
              Next
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export default Tutorial;
