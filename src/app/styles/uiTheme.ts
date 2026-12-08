/**
 * FR-965, FR-969: the interface theme. A view setting, not game state: it lives on `<html data-theme>` and in
 * localStorage, never in the store or a saved game. tokens.css defines one `[data-theme="…"]` block per id.
 */

export const UI_THEMES = [
  { id: "brick", label: "Brick and parchment" },
  { id: "walnut", label: "Walnut and ledger" },
  { id: "slate", label: "Slate and brass" },
  { id: "limestone", label: "Limestone and sage" },
] as const;

export type UiThemeId = (typeof UI_THEMES)[number]["id"];

/** The owner's pick (Q-17, 2026-12-08). */
export const DEFAULT_UI_THEME: UiThemeId = "brick";

export const UI_THEME_STORAGE_KEY = "imperialism-remake.ui-theme";

export const isUiTheme = (value: unknown): value is UiThemeId => UI_THEMES.some((t) => t.id === value);

/** The stored theme, or the default when nothing valid is stored or storage is unavailable (private mode). */
export function storedUiTheme(storage: Pick<Storage, "getItem"> | undefined): UiThemeId {
  try {
    const value = storage?.getItem(UI_THEME_STORAGE_KEY);
    return isUiTheme(value) ? value : DEFAULT_UI_THEME;
  } catch {
    return DEFAULT_UI_THEME;
  }
}

/** Shows `theme` (the `data-theme` attribute) and remembers it; a storage that refuses only loses the memory. */
export function applyUiTheme(theme: UiThemeId, root: HTMLElement, storage: Pick<Storage, "setItem"> | undefined): void {
  root.dataset.theme = theme;
  try {
    storage?.setItem(UI_THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still holds for this page
  }
}

/** The theme `<html>` shows now (the attribute layout.tsx and the boot script set), or the default. */
export const currentUiTheme = (root: HTMLElement | undefined): UiThemeId => {
  const value = root?.dataset.theme;
  return isUiTheme(value) ? value : DEFAULT_UI_THEME;
};

/**
 * Runs in `<head>` before the first paint (layout.tsx), so a stored theme shows without a flash of the default. Plain
 * ES5 with no imports: it is inlined as text.
 */
export const UI_THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(UI_THEME_STORAGE_KEY)});if(${JSON.stringify(
  UI_THEMES.map((t) => t.id)
)}.indexOf(t)>=0)document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;
