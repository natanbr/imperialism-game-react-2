import React from "react";

/**
 * FR-1091 stand-in for the owner's sick-worker icon (docs/art/missing-art.md section 13): a worker's head and shoulders
 * with a bandage and a small red cross, in the pack's ink and the theme's warn colour. Replace with the PNG when delivered.
 */
export const SickIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" data-art="sick-worker-standin">
    <circle cx="14" cy="11" r="6.5" style={{ fill: "var(--color-surface)", stroke: "var(--color-ink-muted)" }} strokeWidth="1.6" />
    <path d="M3.5 29 C4.5 21 8.5 18.5 14 18.5 C19.5 18.5 23.5 21 24.5 29 Z" style={{ fill: "var(--color-surface)", stroke: "var(--color-ink-muted)" }} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M8 9.5 L20 7.5" style={{ stroke: "var(--color-ink-muted)" }} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="24.5" cy="8.5" r="6" style={{ fill: "var(--color-bad)" }} />
    <path d="M24.5 5.2 V11.8 M21.2 8.5 H27.8" style={{ stroke: "var(--color-surface)" }} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
