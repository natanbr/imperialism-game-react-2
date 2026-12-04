import React from 'react';
import { InkPicture } from '../art/ArtPicture';
import { DEPOT_ART, PORT_ART, STATION_ART } from '../art/inkArt';
import styles from './Tile.module.css';
import { TileLighthouse, type LighthouseState } from './TileLighthouse';

export interface TileInfrastructureProps {
  depot: boolean;
  depotActive: boolean;
  port: boolean;
  portActive: boolean;
  /** FR-821: the lighthouse of a port or a coastal capital, open or blockaded, with its words. */
  lighthouse?: LighthouseState;
  lighthouseLabel?: string;
}

/**
 * The station's picture, readable at 1x (FR-347): 20 px wide, its box cropped to the drawing's 14 rows (FR-356), so the
 * civilians' button below it leaves the drawing clear; and its state mark.
 */
const STATION_PX = 20;
const STATION_ROWS = 14;
const MARK_PX = 11;

const Station: React.FC<{ kind: 'Depot' | 'Port'; active: boolean; children?: React.ReactNode }> = ({ kind, active, children }) => {
  const name = `${kind}: ${active ? 'connected' : 'not connected'}`;
  return (
    <span className={styles.station} role="img" aria-label={name} title={name} data-connected={active ? 'true' : 'false'}>
      <InkPicture src={kind === 'Depot' ? DEPOT_ART : PORT_ART} alt="" width={STATION_PX} height={STATION_ROWS} className={styles.stationPicture} />
      <InkPicture src={active ? STATION_ART.connected : STATION_ART.disconnected} alt="" size={MARK_PX} className={styles.stationMark} />
      {children}
    </span>
  );
};

/**
 * Depots and ports: the art pack's pictures at 20 px in the tile's top-right corner (a depot and a port side by side, the
 * depot rightmost, FR-356), each with the pack's station mark at 11 px on its top-right, a filled disc when connected and a
 * ring when not, and the state in the title and accessible name, so it does not rest on colour alone (FR-079, FR-093,
 * FR-347).
 */
const TileInfrastructureInner: React.FC<TileInfrastructureProps> = ({ depot, depotActive, port, portActive, lighthouse, lighthouseLabel }) => {
  if (!depot && !port && !lighthouse) return null;
  // FR-821: on a port the lighthouse stands on the picture's left; a coastal capital has no station, only the lighthouse
  const light = lighthouse && <TileLighthouse state={lighthouse} label={lighthouseLabel ?? ''} />;
  return (
    <span className={styles.stations}>
      {depot && <Station kind="Depot" active={depotActive} />}
      {port && <Station kind="Port" active={portActive}>{light}</Station>}
      {!port && light}
    </span>
  );
};

export const TileInfrastructure = React.memo(TileInfrastructureInner);
TileInfrastructure.displayName = 'TileInfrastructure';
