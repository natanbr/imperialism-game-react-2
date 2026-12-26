import { useEffect } from 'react';

interface KeyboardShortcutsOptions {
  /** Left out while the City covers the map (FR-1413). */
  onAdvanceTurn?: () => void;
  /** FR-1216: F5, the next civilian with no orders (FR-1215). */
  onNextCivilian?: () => void;
  /** FR-1216: F6, the next free army. */
  onNextArmy?: () => void;
  /** FR-1216: F7, the next idle squadron. */
  onNextSquadron?: () => void;
  /** FR-1402: 1 to 4 open the pane's four screens; FR-1216's 4, Diplomacy, is the original's (rules 11 §3.1). */
  onScreen?: Partial<Record<string, () => void>>;
}

/** A form field or editable text: its keys are typing (or picking an option: "n" on a select jumps to "none"). */
function isField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable === true ||
    target.closest('[contenteditable]:not([contenteditable="false"])') !== null
  );
}

/** Any dialog or menu (FR-1544) on the page: the player is choosing there, so a key never ends the turn under it. */
const isDialogOpen = (): boolean => document.querySelector('[role="dialog"], [role="menu"]') !== null;

/** FR-1417: a slider, a check box or a radio button takes no digits, so 1 to 4 work with the focus on one. */
const takesNoText = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement && ["range", "checkbox", "radio"].includes(target.type);

/** FR-1417: the one dialog open is a main screen (it carries the four screen buttons), with no question or card over it. */
function isOnlyMainScreenOpen(): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  return dialogs.length === 1 && dialogs[0].querySelector('[data-testid="screen-switch"]') !== null;
}

/**
 * Global keyboard shortcuts. "n" ends the turn (End Turn cannot be undone), but never from a form field or while a
 * dialog or a menu is open (FR-178, review fix round; FR-1544). FR-1216 (J12, OC-32): the original's F5, F6 and F7 select the next
 * civilian, army and squadron, and FR-1402: 1 to 4 open the four screens, under the same two conditions; F5 no longer reloads the page.
 * FR-1417: 1 to 4 also go from Transport, the Board of Trade or Diplomacy straight to another, as their buttons do.
 */
export function useKeyboardShortcuts({ onAdvanceTurn, onNextCivilian, onNextArmy, onNextSquadron, onScreen }: KeyboardShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const toScreen = onScreen?.[e.key];
      if (toScreen && (!isField(e.target) || takesNoText(e.target)) && isOnlyMainScreenOpen()) {
        e.preventDefault();
        toScreen();
        return;
      }
      if (isField(e.target) || isDialogOpen()) return;

      const action =
        e.key === 'n' || e.key === 'N' ? onAdvanceTurn
        : e.key === 'F5' ? onNextCivilian
        : e.key === 'F6' ? onNextArmy
        : e.key === 'F7' ? onNextSquadron
        : toScreen;
      if (action) {
        e.preventDefault();
        action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onAdvanceTurn, onNextCivilian, onNextArmy, onNextSquadron, onScreen]);
}
