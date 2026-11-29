import React from 'react';
import { DevelopmentJob } from '@/types/jobs/DevelopmentJob';
import { ConstructionJob } from '@/types/jobs/ConstructionJob';
import { UiIcon } from '../art/ArtPicture';
import { MARK_ART } from '../art/inkArt';
import styles from './Tile.module.css';

export interface TileJobsProps {
  prospecting?: { startedOnTurn: number; workerId: string };
  developmentJob?: DevelopmentJob;
  constructionJob?: ConstructionJob;
  /** The tile holds a depot and a port, side by side along the top: the markers stand below the level badge there (FR-356). */
  low?: boolean;
}

/** Markers for the jobs running on a tile, the pack's job marks (FR-665); their titles name them (FR-085). */
const TileJobsInner: React.FC<TileJobsProps> = ({ prospecting, developmentJob, constructionJob, low = false }) => {
  if (!prospecting && !developmentJob && !constructionJob) return null;
  return (
    <span className={low ? `${styles.jobs} ${styles.jobsLow}` : styles.jobs}>
      {prospecting && (
        <span className={styles.job} title="Prospecting in progress">
          <UiIcon src={MARK_ART.prospecting} size={12} />
        </span>
      )}
      {developmentJob && (
        <span className={styles.job} title="Development in progress">
          <UiIcon src={MARK_ART.development} size={12} />
        </span>
      )}
      {constructionJob && (
        <span className={styles.job} title="Construction in progress">
          <UiIcon src={MARK_ART.construction} size={12} />
        </span>
      )}
    </span>
  );
};

export const TileJobs = React.memo(TileJobsInner);
TileJobs.displayName = 'TileJobs';
