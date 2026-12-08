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
    applyUiTheme(next, document.documentElement, typeof window === "undefined" ? undefined : window.localStorage);
    setTheme(next);
  }, []);
  return [theme, choose];
}
