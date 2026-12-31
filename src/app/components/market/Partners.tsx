import React from "react";
import { NationFlag } from "../NationFlag";
import { BARRIER_TEXT, type BoardRowView, type PartnerView } from "./boardView";
import styles from "./Market.module.css";

/** The barred minors by reason, each reason's names in the row's order. */
function byBarrier(partners: readonly PartnerView[]): [barrier: string, names: string[]][] {
  const groups = new Map<string, string[]>();
  for (const p of partners) if (p.barrier) groups.set(p.barrier, [...(groups.get(p.barrier) ?? []), p.name]);
  return [...groups];
}

/** "16 need a consulate", "1 at war", "2 under boycott". */
const barrierCount = (count: number, barrier: string): string =>
  barrier === BARRIER_TEXT["no-consulate"] ? `${count} ${count === 1 ? "needs" : "need"} a consulate` : barrier === BARRIER_TEXT.boycott ? `${count} under boycott` : `${count} ${barrier}`;

/**
 * FR-1674 (replaces FR-574's row of every flag): the minors we may trade with as flags, and those we may not as one short
 * count by reason, "16 need a consulate", with their names in its tooltip and accessible name.
 */
const PartnerLine: React.FC<{ label: "Sellers" | "Buyers"; partners: PartnerView[]; testId: string }> = ({ label, partners, testId }) => (
  <div className={styles.partners} data-testid={testId}>
    {/* The list carries the name for assistive technology; the visible label is not read twice */}
    <span className={styles.partnersLabel} aria-hidden="true">
      {label}
    </span>
    <ul className={styles.flagList} aria-label={label}>
      {partners.filter((p) => !p.barrier).map((p) => (
        <li key={p.minorId} className={styles.flag}>
          <span role="img" aria-label={p.name} title={p.name}>
            <NationFlag nationId={p.minorId} />
          </span>
        </li>
      ))}
      {byBarrier(partners).map(([barrier, names]) => (
        <li key={barrier} className={styles.barredCount} data-barred={barrier} title={`${names.join(", ")} (${barrier})`}>
          {barrierCount(names.length, barrier)}
          <span className={styles.srOnly}>{`: ${names.join(", ")}`}</span>
        </li>
      ))}
    </ul>
  </div>
);

/** The row's last cell: who sells and who buys the good, and where else it may come from (FR-608, FR-644). */
export const Partners: React.FC<{ row: BoardRowView }> = ({ row }) => (
  <td className={styles.partnersCell} data-testid="market">
    <div className={styles.partnersLine}>
      {row.sellers.length > 0 && <PartnerLine label="Sellers" partners={row.sellers} testId="sellers" />}
      {row.buyers.length > 0 && <PartnerLine label="Buyers" partners={row.buyers} testId="buyers" />}
      {row.noMinorText && <span className={styles.noMinor} data-testid="no-minor-mark">{row.noMinorText}</span>}
      {row.sourceNote && <span className={styles.sourceNote}>{row.sourceNote}</span>}
    </div>
  </td>
);
