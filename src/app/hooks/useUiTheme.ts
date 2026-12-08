import { useCallback, useState } from "react";
import { applyUiTheme, currentUiTheme, type UiThemeId } from "@/styles/uiTheme";

/**
 * FR-969: the interface theme <html> shows, and a setter that shows and remembers another (styles/uiTheme.ts). View
 * state only: nothing reaches the store or a saved game. Read when the component first renders, on the client (the About
 * dialog opens on a click).
 */
export function useUiTheme(): [UiThemeId, (theme: UiThemeId) => void] {
  const [theme, setTheme] = useState<UiThemeId>(() =>
    currentUiTheme(typeof document === "undefined" ? undefined : document.documentElement)
  );
  const choose = useCallback((next: UiThemeId) => {
    // Reading window.localStorage itself throws where storage is blocked (FR-969): the theme still changes, unremembered
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      storage = undefined;
    }
    applyUiTheme(next, document.documentElement, storage);
    setTheme(next);
  }, []);
  return [theme, choose];
}
