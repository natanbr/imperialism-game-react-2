import React from "react";

type PaneButtonProps = Omit<React.ComponentProps<"button">, "children" | "title"> & {
  /** The accessible name (FR-469: the names are kept exactly), a label hidden from sight only. */
  name: string;
  icon: React.ReactNode;
  /** The mouse tooltip and the top bar's hint line (FR-1405); the name unless a longer one is given. */
  title?: string;
};

/**
 * FR-1400 (owner 2026-12-25: "follow more closely the original game way of doing things (hud, actions, buttons ...)"): one
 * square picture button of the right pane, as the original's: no caption, its name in the top bar's hint line while the
 * pointer or the focus is on it (HoverHint.tsx).
 */
export const PaneButton: React.FC<PaneButtonProps> = ({ name, icon, title = name, className, ...button }) => (
  <button type="button" className={`pane-button pane-plate${className ? ` ${className}` : ""}`} title={title} {...button}>
    {icon}
    <span className="pane-button-label">{name}</span>
  </button>
);
