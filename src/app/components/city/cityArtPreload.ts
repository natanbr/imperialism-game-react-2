"use client";
// FR-1052, FR-1053 (roadmap G10, B-U14, owner 2026-12-09: "The City loads as patchy images. Preload all City art before the
// first click and keep it in memory"): the City's pictures (about 12 MB of PNG, the base alone 3.9 MB) are fetched and
// decoded once a session, after first paint, and kept referenced; the City shows its scene only when what it draws is
// decoded. The decoded HTMLImageElements live in this module for the session, so the browser keeps their decoded data for
// the City's own <img>s of the same URLs.
import { useEffect, useState } from "react";
import { useGameStore } from "@/store/rootStore";
import { selectActiveNation } from "@/store/selectors";
import { UI_ATLAS, cityPopupArt } from "../art/inkArt";
import { CITY_BASE_ART, allCityArt, cityPatches } from "./cityDevelopment";
import { cityPlots } from "./cityLayout";
import { allCityStateArt, drawnStateArt, siteStates } from "./cityStates";

/** Fetches and decodes one picture; resolves when it can be painted at once. */
export type CityArtLoader = (src: string) => Promise<void>;

/** The pictures kept for the session, so their decoded data stays (FR-1052). */
const kept: HTMLImageElement[] = [];

/** The browser's loader: an <img> decoded off the main thread (decode()), or its load event where decode() is missing. */
const browserLoader: CityArtLoader = (src) => {
  const img = new Image();
  img.decoding = "async";
  kept.push(img);
  img.src = src;
  if (typeof img.decode === "function") return img.decode();
  return new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`City art failed: ${src}`));
  });
};

let loader: CityArtLoader = browserLoader;
/** Each picture's decode, started once; settled ones are in `done`. */
const started = new Map<string, Promise<void>>();
const done = new Set<string>();

/** Tests: a loader of their own. */
export function setCityArtLoader(next: CityArtLoader): void {
  loader = next;
}

/** Tests: forget every picture and go back to the browser's loader. */
export function __resetCityArt(): void {
  started.clear();
  done.clear();
  kept.length = 0;
  loader = browserLoader;
  preloadStarted = false;
}

/** FR-1052: fetches and decodes each picture not yet started, in the order given; a failed one counts as done. */
export function preloadCityArt(srcs: readonly string[]): Promise<void> {
  return Promise.all(
    srcs.map((src) => {
      let p = started.get(src);
      if (!p) {
        let run: Promise<void>;
        try {
          run = loader(src);
        } catch (e) {
          run = Promise.reject(e);
        }
        p = run.catch(() => undefined).then(() => {
          done.add(src);
        });
        started.set(src, p);
      }
      return p;
    })
  ).then(() => undefined);
}

/** True when every picture is decoded (or has failed). */
export const cityArtDecoded = (srcs: readonly string[]): boolean => srcs.every((src) => done.has(src));

/** The pictures the City draws now for the active nation: its base, its patches (FR-960) and their states (FR-1722). */
function currentCityArt(): string[] {
  const state = useGameStore.getState();
  const nation = selectActiveNation(state);
  if (!nation) return [CITY_BASE_ART];
  const patches = cityPatches(nation, cityPlots(state.game, nation));
  return [CITY_BASE_ART, ...patches.map((p) => p.src), ...drawnStateArt(patches, siteStates(state.game, nation))];
}

let preloadStarted = false;

/** FR-1052: the whole set, the current city's pictures first, the interface sheet (the windows' title pictures; the pane no longer draws it, FR-1640), then (FR-1311) every building popup's pictures. Once a session. */
export function preloadAllCityArt(): void {
  if (preloadStarted) return;
  preloadStarted = true;
  void preloadCityArt([...new Set([...currentCityArt(), UI_ATLAS, ...allCityArt(), ...allCityStateArt(), ...cityPopupArt()])]);
}

const INPUTS = ["pointermove", "pointerdown", "keydown", "touchstart"] as const;

/**
 * FR-1052: from the first input after the game is on screen (the hook's mount), when the browser is idle, the City's whole
 * set is preloaded. Never before an input, so the first paint's requests stay FR-339's (its e2e measures a page nobody
 * touched).
 */
export function useCityArtPreload(): void {
  useEffect(() => {
    if (preloadStarted) return;
    let cancel: (() => void) | undefined;
    const start = () => {
      for (const type of INPUTS) window.removeEventListener(type, start, true);
      const run = () => preloadAllCityArt();
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(run, { timeout: 1000 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(run, 50);
        cancel = () => window.clearTimeout(id);
      }
    };
    for (const type of INPUTS) window.addEventListener(type, start, { capture: true, passive: true });
    return () => {
      for (const type of INPUTS) window.removeEventListener(type, start, true);
      cancel?.();
    };
  }, []);
}

/** FR-1053: the most the City waits for its pictures before it shows anyway. */
export const CITY_ART_CEILING_MS = 5000;

/**
 * FR-1053: true once every picture in `srcs` is decoded (at once if they already are), or after the ceiling. Starts their
 * preload (and the whole set's) if it has not begun.
 */
export function useCityArtReady(srcs: readonly string[]): boolean {
  const key = srcs.join("|");
  const [ready, setReady] = useState(() => cityArtDecoded(srcs));
  useEffect(() => {
    const list = key.split("|");
    if (cityArtDecoded(list)) {
      setReady(true);
      return;
    }
    let live = true;
    const ceiling = window.setTimeout(() => live && setReady(true), CITY_ART_CEILING_MS);
    void preloadCityArt(list).then(() => {
      if (live) setReady(true);
    });
    preloadAllCityArt();
    return () => {
      live = false;
      window.clearTimeout(ceiling);
    };
  }, [key]);
  return ready;
}
