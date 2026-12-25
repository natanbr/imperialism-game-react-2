// The side pane's button rows (FR-1400 to FR-1402) for tests that open a screen the way a player does.
import React from 'react';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ScreenButtons, ViewButtons } from '@/components/HUD/PaneButtons';

/** The two rows with the HUD's buttons, without the mini map and the orders under them. */
export const PaneRows = () => (
  <>
    <ViewButtons />
    <ScreenButtons />
  </>
);

const GAME = ['New game', 'About', 'Dashboard', 'Final scores'];

/** The Game or the Help button: what opened an entry's screen, and has the focus when it closes. */
export const menuButtonOf = (entry: string) => screen.getByRole('button', { name: GAME.includes(entry) ? 'Game' : 'Help' });

/** Opens the menu that holds `entry` and returns its items' names. */
export function openMenu(entry: string): string[] {
  const button = menuButtonOf(entry);
  act(() => button.focus());
  if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(button);
  return within(screen.getByRole('menu')).getAllByRole('menuitem').map((item) => item.textContent ?? '');
}

/** Chooses an entry of the Game or Help menu; returns the menu's button. */
export function chooseEntry(entry: string): HTMLElement {
  const button = menuButtonOf(entry);
  openMenu(entry);
  fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: entry }));
  return button;
}
