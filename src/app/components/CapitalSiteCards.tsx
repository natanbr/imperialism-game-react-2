"use client";
import React, { useId } from "react";
import { siteFood } from "@/engine";
import { buildCapitalAt } from "@/hooks/mapActions";
import { selectIsChoosingCapital } from "@/store/capitalSiteView";
import { useGameStore } from "@/store/rootStore";
import { goodsArt } from "./art/inkArt";
import { InkPicture } from "./art/ArtPicture";
import { Card } from "./card/Card";
import { commodityName, placeText } from "./gameText";
import { NationFlag } from "./NationFlag";
import styles from "./CapitalSiteCards.module.css";

/** FR-1576: the Interior Minister's request as the game opens, once How to play is closed. */
const Request: React.FC = () => {
  const close = useGameStore((s) => s.closeSiteRequest);
  const nationId = useGameStore((s) => s.activeNationId);
  const textId = useId();
  return (
    <Card title="Choose the city site" describedBy={textId} showClose={false} onClose={close} overlayClassName="question-overlay" className={styles.card} portal
      footer={<button type="button" className="btn btn-primary" onClick={close}>OK</button>}>
      {/* No Interior Minister in the art pack yet (docs/art/missing-art.md): our flag stands in */}
      <p className={styles.from}><NationFlag nationId={nationId} />A request from the Interior Minister</p>
      <div id={textId}>
        <p>Show us on the map where our capital shall stand. Like a port or a depot, the city gathers what the land around it yields, and every railway of ours will start there.</p>
        <p>It needs flat land beside the sea or a river. The framed tiles will do; the star is our own suggestion. Look for farms, orchards, herds and fishing water: they feed our workers.</p>
      </div>
    </Card>
  );
};

/** FR-1574, FR-1576: what a city on the clicked tile would collect to eat, and the people it feeds; Cancel looks further. */
const Site: React.FC<{ tileId: string }> = ({ tileId }) => {
  const game = useGameStore((s) => s.game);
  const nationId = useGameStore((s) => s.activeNationId);
  const ask = useGameStore((s) => s.askCapitalSite);
  const { food, workers, fed, feeds } = siteFood(game, nationId, tileId);
  const cancel = () => ask(null);
  return (
    <Card title="Build the capital here?" onClose={cancel} showClose={false} overlayClassName="question-overlay" className={styles.card} portal
      footer={
        <>
          <button type="button" className="btn btn-primary" onClick={() => buildCapitalAt(tileId)}>Build the capital</button>
          <button type="button" className="btn btn-plain" onClick={cancel}>Cancel</button>
        </>
      }>
      <p className={styles.from}>{placeText(game, tileId)}</p>
      <ul className={styles.food} aria-label="Food from this site each turn">
        {food.map(({ type, amount }) => (
          <li key={type} data-testid="site-food" data-type={type}>
            <InkPicture src={goodsArt(type)} alt="" size={40} />
            <strong>{amount}</strong> {commodityName(type)}
          </li>
        ))}
        {food.length === 0 && <li>No food at all</li>}
      </ul>
      <p data-testid="site-feeds">
        {feeds >= workers ? <>This site feeds <strong>{feeds} people</strong> each turn: all {workers} of our workers.</> : <>This site feeds <strong>{fed} of our {workers} workers</strong> each turn.</>}
      </p>
    </Card>
  );
};

/** FR-1576: the two cards of the choice, as in the original: the request, then the question on each clicked site. */
export const CapitalSiteCards: React.FC = () => {
  const choosing = useGameStore(selectIsChoosingCapital);
  const seen = useGameStore((s) => s.isSiteRequestSeen);
  const waiting = useGameStore((s) => s.isHowToPlayOpen);
  const asked = useGameStore((s) => s.siteAsked);
  if (!choosing || waiting) return null;
  if (!seen) return <Request />;
  return asked ? <Site tileId={asked} /> : null;
};
