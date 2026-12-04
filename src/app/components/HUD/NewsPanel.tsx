import React, { useId } from "react";
import { useGameStore } from "@/store/rootStore";
import { dateText, newsItems, tilePlaces } from "../gameText";
import { showTile } from "./showTile";
import { TIME_CONFIG } from "@/constants/gameConstants";
import { inventionNews } from "@/engine/technology";
import { NationFlag } from "../NationFlag";
import { imperialTimesHeadlines } from "../news/imperialTimes";
import { ministerAdvice } from "../news/ministerAdvice";

/**
 * The news of the last resolved turn (FR-024; FR-569: a refused order is a toast now, components/Toasts.tsx): the player's lines first,
 * then each other nation's lines under its name (FR-107). The lines are their own scroll region (FR-268): it fills the
 * HUD's space left above the fade (FR-235) in whole lines, so no line is cut behind the fade, and Tab reaches it.
 * A battle's line is a button that opens its Battle screen (FR-232), a Council meeting's line one that opens its Council
 * screen (FR-297), a sea battle's line one that opens its Sea Battle report (FR-736), a line about a tile (FR-375) one
 * that selects the tile and scrolls it into view (FR-376) and moves the focus to Tile Info (`showTile`, shared with the Work in progress rows).
 * FR-657: a turn with world headlines (FR-656) starts the list with "The Imperial Times: N headlines", which opens the paper;
 * NR-043: so does a turn with advice from the ministers (FR-658 to FR-660), and the line says so.
 */
export const NewsPanel: React.FC = () => {
  const lastReport = useGameStore((s) => s.eventLog[s.eventLog.length - 1]);
  const activeNationId = useGameStore((s) => s.activeNationId);
  const nations = useGameStore((s) => s.game.nations);
  const minorNations = useGameStore((s) => s.game.minorNations);
  const provinces = useGameStore((s) => s.game.provinces);
  const map = useGameStore((s) => s.game.map);
  const game = useGameStore((s) => s.game);
  const turn = useGameStore((s) => s.game.turn);
  const turnLimit = useGameStore((s) => s.game.turnLimit);
  const showBattle = useGameStore((s) => s.showBattle);
  const showCouncil = useGameStore((s) => s.showCouncil);
  const openImperialTimes = useGameStore((s) => s.openImperialTimes);
  const openInterceptions = useGameStore((s) => s.openInterceptions);
  const showSeaBattle = useGameStore((s) => s.showSeaBattle);
  const headingId = useId();

  // Great Powers and minor nations: diplomacy lines name both (FR-176); a march names its provinces (FR-209).
  const provinceName = (id: string) => provinces.find((p) => p.id === id)?.name ?? id;
  const nameOf = (id: string) =>
    nations.find((n) => n.id === id)?.name ?? minorNations.find((m) => m.id === id)?.name ?? provinceName(id);
  // FR-375: a tile line names its province ("Rail finished at 3-9 in Testland North-West.")
  const events = lastReport?.events ?? (turn === TIME_CONFIG.STARTING_TURN ? inventionNews({ turnLimit }, turn) : []);
  const news = newsItems(events, activeNationId, nameOf, tilePlaces({ map }, provinceName));
  // FR-657: a resolved turn with world headlines (FR-656) starts its News with the line that opens the Imperial Times
  const headlineCount = lastReport ? imperialTimesHeadlines(lastReport.events, nameOf).length : 0;
  // NR-043: advice from the ministers on the state after that turn (FR-658 to FR-660)
  const hasAdvice = lastReport ? ministerAdvice(game, activeNationId, lastReport.events).length > 0 : false;
  const councilLines = news.filter((item) => item.council).length;
  const headlineText = headlineCount > 0 ? `${headlineCount} ${headlineCount === 1 ? "headline" : "headlines"}` : "";
  const paperText = hasAdvice ? (headlineText ? `${headlineText} and advice from our ministers` : "advice from our ministers") : headlineText;
  const paperLine = paperText !== "" && (
    <li>
      <button type="button" className="news-battle" onClick={openImperialTimes}>
        The Imperial Times: {paperText}
      </button>
    </li>
  );

  return (
    <div className="news-panel" data-testid="news-panel">
      {(lastReport || news.length > 0) && (
        <>
          {/* FR-280: the news are the last resolved turn's, so the heading names it beside the HUD's current turn */}
          <h3 id={headingId} className="news-heading">
            {lastReport
              ? `News from last turn (turn ${lastReport.turn}, ${dateText(lastReport.turn, lastReport.year)})`
              : `News for turn ${turn}`}
          </h3>
          {news.length > 0 || paperText !== "" ? (
            <div className="news-scroll">
              {/* A scroll region the keyboard can reach (Tab, then the arrow keys, Page Down, End) */}
              <ul className="news-list" tabIndex={0} aria-labelledby={headingId} data-testid="news-list">
                {news.map((item, i) => {
                  const { battle, council, interception, seaBattle, tileId, nationId } = item;
                  // FR-657: the paper's line comes right after the Council's (FR-306 keeps that one first)
                  const paperHere = i === councilLines;
                  return (
                    <React.Fragment key={i}>
                      {paperHere && paperLine}
                      <li className={nationId ? "news-flagged" : undefined}>
                        {nationId && <NationFlag nationId={nationId} />}
                        {battle ? (
                          <button type="button" className="news-battle" onClick={() => showBattle(battle)}>
                            {item.text}
                          </button>
                        ) : council ? (
                          <button type="button" className="news-battle" onClick={() => showCouncil(council)}>
                            {item.text}
                          </button>
                        ) : interception ? (
                          // FR-670: an interception's line opens Enemy Merchants Intercepted
                          <button type="button" className="news-battle" onClick={openInterceptions}>
                            {item.text}
                          </button>
                        ) : seaBattle ? (
                          // FR-736: a sea battle's line opens its Sea Battle report
                          <button type="button" className="news-battle" onClick={() => showSeaBattle(seaBattle)}>
                            {item.text}
                          </button>
                        ) : tileId ? (
                          <button type="button" className="news-place" onClick={() => showTile(tileId)}>
                            {item.text}
                          </button>
                        ) : (
                          item.text
                        )}
                      </li>
                    </React.Fragment>
                  );
                })}
                {councilLines === news.length && paperLine}
              </ul>
            </div>
          ) : (
            <div>Nothing to report.</div>
          )}
        </>
      )}
    </div>
  );
};
