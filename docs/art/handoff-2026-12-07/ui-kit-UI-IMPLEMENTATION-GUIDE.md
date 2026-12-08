# UI-only implementation guide

This package contains the four matched interface candidates, not the complete game art library. Its preview is [ui-kit/index.html](ui-kit/index.html). No theme is user-selected yet.

## UI implementation

The four matched themes are brick/parchment, walnut/ledger, slate/brass and limestone/sage. Theme IDs are `brick`, `walnut`, `slate` and `limestone`. `ui-kit/styles.css` defines each set of color/material tokens; `ui-kit/ui.js` applies the selected ID to `#game-preview[data-theme]`. Theme choice updates both HUD and popup while retaining the title, worker count, working state and requested size. These are review candidates, not a selected production skin.

Copy the complete ui-kit folder for the standalone study. `index.html` loads local CSS and one deferred classic script. There are no CDN runtime dependencies. `.material-frame` repeats the relevant cropped texture with a per-theme size token. The title ribbon, content and footer are separate opaque DOM surfaces inside that frame. Text, icons, controls and close glyph are not baked into a bitmap. Resize the component, not a screenshot. Keep repeating texture separate from semantic controls and reading surfaces; preserve solid text backgrounds and their contrast when changing material intensity.

The intentionally nonmodal popup is `dialog#building-popup` inside `.city-world`, opened with `show()`. The HUD and theme controls remain usable. Do not add a modal focus trap or make the underlying city inert. The title and description use aria-labelledby/aria-describedby. The visible 44-pixel close button calls native close(), and an Escape handler supplies consistent nonmodal dismissal while respecting an already-prevented event. The browser returns focus to the actual invoker. If a future workflow really blocks the game, design that separately with showModal() and its native modal behavior.

The popup uses native CSS `resize:both` and `overflow:auto`. Desktop width is constrained to 320–760 pixels and to the city width minus 24 pixels; height is bounded by the available city-world area. Responsive CSS adjusts the top offset, minimum height and layout. A scrolling content body keeps the title/close/footer outside the inner scroll region. The width select (380/520/680), height range (360–740) and Fit content button provide keyboard alternatives to the mouse resize handle. A narrow view can clamp a requested width/height, so distinguish requested size from actual measured size.

`window.UI_KIT` exposes `themes`, `schema`, `components`, `getState()`, `setTheme(id)`, `setWidth(px)`, `setHeight(px|null)`, `setLongContent(bool)`, `openPopup(invoker)`, `closePopup(reason)`, `getContrastReport()` and `destroy()`. Components metadata records actual selectors. The DOM hooks are #city-hud, #popup-title, #popup-scroll, #close-popup, #width-control and #height-control. On component unmount, abort listeners, disconnect ResizeObserver and clear the transient-notice timer; the standalone destroy method demonstrates that cleanup.

The worker slider, production checkbox and Apply work plan update example UI values only. Their simple arithmetic is not a production simulation and must not replace the game's actual selectors or commands. Bind the real stock, workforce and output values independently from decorative city output overlays. Store selected theme and popup placement in appropriate UI state, not simulation state.

Headings use EB Garamond, body/control text uses Source Sans 3 and quantities use tabular lining figures. Source files provide real variable weights, so use the declared ranges rather than synthetic bold. Only normal variable files are packaged; add the matching licensed italic font if the product needs real italics. The title-length, long-content, body-size and size controls are review stress cases, not required product settings.

Modern Web Guidance informed native dialog/nonmodal semantics, accessible naming/focus, color contrast and keyboard alternatives. Twenty primary text/color token pairs are reported by the preview, but this is not an all-state accessibility certification. Inspect actual computed foreground/background colors, enabled/disabled controls, focus, text enlargement, narrow layouts and darker frames. Keep textures outside the opaque reading surfaces so the contrast result is meaningful.

Independent browser QA passed online HTTP 4174 and offline file URL in Chromium. All four themes were exercised at 1440, 768 and 390 widths with no page overflow or city-world expansion outside the preview. Close, Escape and keyboard activation returned focus to the actual invoker. The nonmodal background controls remained usable. Native pointer resizing changed a tested 520 × 440 popup to 594 × 494; width/height keyboard alternatives, Fit content, long content and 20-pixel body text also passed.

Both bundled font faces loaded offline. Twelve image elements decoded and seventeen loaded-file byte identities matched current local source in each mode. Forty independently measured enabled text pairs, including footer secondary surfaces, had minimum contrast 4.58:1. The preview's separate twenty primary token-pair calculation has a higher minimum; neither calculation covers every control state or proves formal accessibility conformance. Textures remain outside opaque reading surfaces. No page, console or request errors were recorded.

The packaged evidence is docs/ui-kit-2026-12-07/browser-validation.json. Theme and stress-case screenshots remain in the source workspace and are not bundled in the handoff archives. Keyboard focus visibility was tested after genuine Tab input, not inferred from a pointer-triggered programmatic focus. This is a Chromium functional/visual review, not a screen-reader test, Safari/mobile-touch resize certification or production integration.


## Fonts, artwork and rights

The packaged fonts are unmodified EB Garamond variable TTF (weights 400–800) and Source Sans 3 variable TTF (200–900). `ui-kit/fonts/font-manifest.json` records source URLs, SHA-256 values and pinned google/fonts revision `4662aa00aa3cbe69de11428b65ead922c2ab9683`. Keep both actual OFL 1.1 text files with redistributed fonts. The font license does not license the city artwork, textures or external visual references.

Generation/provenance records identify the bitmap creation sources and technical edits; they are not an independent certification of rights in every supplied reference. Retain those records. No third-party logo or fictional ownership assurance is added by this handoff.


The combined art handoff is a separate download. It provides terrain, units, resource icons, registered city development and the V3 city animation example; those folders are not part of this UI-only archive.
