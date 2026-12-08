# Imperialism art implementation guide

The last V3 city ZIP contains its standalone maximum-city example, not all game art. The combined handoff adds the current static art library and centered development layers. New UI themes remain review candidates until Nathan chooses one. File availability, prior artwork review and actual game integration are separate facts.

This guide uses paths relative to the **combined package root**. The source inventory is [combined-art-inventory.json](combined-art-inventory.json). Keep its directory namespaces; several different assets share basenames such as `militia.png`, `coal.png`, `index.html` and `manifest.json`.

## Package map

| Path | What it provides | Status |
| --- | --- | --- |
| [art/manifest.json](art/manifest.json) | 260 current static PNG/SVG exports, with IDs/families and hashes | Existing reviewed exports; no blanket user signoff or game integration inferred |
| [art/terrain-renderer.js](art/terrain-renderer.js) | Reference continuous grass/water/shore mask compositor | Standalone helper, not a complete game map renderer |
| [city-development/manifest.json](city-development/manifest.json) | 44 variable state images plus four fixed city-site patches, base and earlier-style maximum reference | Reviewed static stages; earlier visual treatment |
| [city-v3/index.html](city-v3/index.html) | Latest restyled maximum city with five stock families and decorative animation | Reviewed standalone example, maximum level only |
| [ui-kit/index.html](ui-kit/index.html) | Four matched HUD/popup themes, local textures/icons/fonts | New UI candidates, not yet selected |

Batch 2's 93 exports and Batch 4's 13 exports are already represented in the current 260-entry manifest. Do not add those ZIPs again as if they were extra unique runtime resources. The older city layer pack covers the same sixteen sites; eleven old layers are byte-identical to centered maximum patches and the remaining masks were superseded. The latest centered manifest is the registration source.

Concept city paintings, previous motion-demo versions, large generation atlases and redundant flattened stage previews are excluded from the combined runtime-oriented inventory. Provenance needed for the selected V3 example remains included. The [static catalog](static-catalog.html) is generated from the selected manifest rather than copying a gallery with links to omitted experiments.

## Static library and IDs

The audited families are workers 9, goods 23, army 33, navy 13, buildings 18, terrain 27, infrastructure 8, improvements 25, city backgrounds 2, map UI 22, worker icons 4, general UI 16, market 4, diplomacy 10, status 9, council 3, technology 28 and naval marks 6. These total 260 distinct manifest files. All current manifest paths exist and their recorded hashes match actual bytes.

Use the manifest ID and relative file together; do not derive a filename by lowercasing a game label. Technology IDs retain camel case in their filenames, and some later additions use batch-prefixed IDs. An exported `militia-era-2.png` is separate from the earlier `militia.png`. Resource `goods/steel.png`, map army `army/regulars.png`, map-status `map-ui/militia.png` and a technology icon are different roles even when subjects overlap.

The library includes the original seven civilian specialists, all twenty-three listed goods, the listed army/naval evolution images and additional unit/camp exports. Their presence does not supply the requested complete animation cycles or establish the engine's evolution mapping. Match each game enum/state deliberately and define a fallback for an unmapped state.

## Ground versus map objects

Draw continuous terrain ground before objects. `terrain/grass-base.png`, `open-water.png`, `desert-base.png` and `tundra-base.png` are opaque 512 × 512 ground textures. Map mountains, fields, forests, pasture animals, towns, improvements and infrastructure are separate object artwork. Do not lay an object PNG over a new opaque square per tile, which recreates seams and defeats the shared ground.

The reference `InkAndWashTerrain.renderShoreline(svg, rows, options)` uses staggered square cells at a default 42-pixel size. It combines land cells into rounded SVG masks, with narrow shallow-water and sand bands beneath the land. Supply a unique SVG ID for each instance because generated filter/mask IDs use it. Its row offsets and cell schema illustrate the sample; adapt them to the actual game's coordinate model rather than treating them as a game-grid specification.

The four 256 × 256 river overlays have explicit edge ports. Straight joins N/S, bend N/E, source S and mouth N/S-delta. Normal alpha spans are edge indices 107–149, with water at 117–138. The mouth's S delta is intentionally wider. Rotate the whole piece and its port metadata together. Unlike ordinary sprites, river ports intentionally touch the canvas edge; never alpha-fit them into a 220-pixel inset. Their original joined reviews establish the exported pieces, not arbitrary procedural-river correctness.

Use actual exported railroad pieces and army-order SVGs. Preserve gauge, anchors and entry/exit coordinates when rotating a piece. Do not redraw a different arrow in the preview while linking another file. Attack and transport have distinct broad red/green arrow artwork; icon colors must not be the only way the real game communicates an order.

## Sprite anchors and display scale

Most map sprites use a 256 × 256 transparent frame. Later normalized map exports fit within 220 × 220, bottom-centered with eighteen clear rows beneath the subject. At a 42-pixel frame display, that margin is about 2.95 pixels and the nominal ground contact is around y=39.05 within the frame. Prefer an explicit manifest anchor or generation/export record over assuming every older asset follows the same rule.

Place the frame from its contact point, rather than centering its visible alpha bounds on every render. For a source contact `(ax, ay)` and scale `s`, set frame top-left to `(worldX - ax*s, worldY - ay*s)`. Scaling every animation pose around a fresh alpha bounding box creates visible jitter. Keep frame dimensions and registration constant through a cycle.

UI icons mostly use 128 × 128 frames with centered subject placement. They are meant for interface markers and resource rows, not ground contact. `worker-icons/` describes workforce categories, whereas `workers/` contains map specialist figures. `map-ui/` markers describe map states; `army/` contains map units and camps. Keep separate components/styles for these roles. Inspect small icons at the actual intended display size, not only their source resolution.

Some assets are SVGs and the two city ground illustrations are 1536 × 1024. The inventory records the actual dimensions. Do not force every file through a single square PNG resize pipeline or remove genuine white regions while clearing transparency.

## Centered city development

The development manifest describes sixteen registered site layers. Twelve sites vary: station and shipyard have two levels; ten others have four. That gives 44 variable-state PNGs. Capitol, army precinct, training campus and incoming train are fixed, giving four more PNGs and 48 total overlays. The base and maximum reference are additional images.

Each patch includes its building **and local yard/ground/equipment/shadows**. Preserve `x`, `y`, `width`, `height` and `zIndex` from the manifest on the common 1536 × 1024 canvas. Scale the entire scene together. These are not generic isolated building sprites that can be moved to arbitrary plots.

Earlier tiers are visual interpretations, not a pixel-identical sequence of construction operations. In particular, one refinery transition replaces some equipment. The maximum image remains the earlier city style, while V3 is a later restyle. No restyled, animated set of all 44 states exists in this handoff.

Never apply V3 maximum window masks, chimney origins, stock cutouts, pivots or clean ground to centered earlier tiers. A smaller early building can sit elsewhere within its patch. It needs its own clean plate, source-derived cutouts and foreground occlusion before animation is enabled.

## Restyled V3 maximum city

See [city-v3/CLAUDE-HANDOFF.md](city-v3/CLAUDE-HANDOFF.md) for exact code and native coordinates. `idle-city.png` is the cleaned runtime plate; `restyled-working.png` is the reference/fallback, not the animated background. The actual five stock overlays are lumber, furniture, metal, steel and textile. Steel bins remain empty containers when idle; textile racks remain bare structures. The hoist, saw and flag are cut from the same V3 source as their surroundings.

The refinery uses a real alpha foreground silhouette at (1256,347), 262 × 198. Rear steam is in an isolated z-index 1 plane, stocks use 2, the foreground uses 3 and window banks use 5. Do not replace the silhouette with a rectangular patch or move the child smoke to a front stacking context. The rear plane stays hidden until its foreground asset loads. Native screenshot testing found zero changes over 23,091 opaque foreground pixels while steam remained visible around them.

`window.demo` exposes `ready`, `setWorking(id,bool)`, `setAllWorking(bool)`, `setAmbient(name,bool)`, `setPaused(bool)`, `getState()` and `destroy()`. The state controls twelve production groups and eight ambient groups. CSS owns the animation loops; there is no per-frame React/JavaScript scheduler. Preserve the reduced-motion, document/offscreen pause and cleanup lifecycle when adapting it to a component.

The demo's current maximum scene uses 122 window masks in twelve banks, 101 CSS animations, two stationary grazing cows and sixteen standing soldiers. Those counts describe this reviewed example; they are not a performance budget. Its four sprite strips are inherited from V2 with provenance and matching hashes. General army movement/attack and worker working cycles are not supplied by these idle/grazing poses.

## Resource icons are independent inventory

Goods and resource icons represent actual game data only when the application maps them to that data. The city's working/idle switches merely hide decorative output piles. They do not create, consume, transport or remove warehouse inventory. Bind real inventory rows, production status and city decoration through separate state selectors; do not derive a stock count from a decorative image's visibility.

Likewise, depot/port connectivity, army deployment arrows, specialist jobs, civilian workforce icons and diplomatic/technology symbols need explicit state mapping. A static icon's presence does not implement the rules behind it.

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

## Known missing work

There is no evidenced complete set of working animations for all civilian specialists, move/attack animations for every army/naval unit, or working mine/oil map animation. The development levels are still earlier-style static patches. Procedural shoreline/river integration, directional/faction systems, game-state asset mappings and production performance remain implementation work. The UI themes need user selection, and functional/visual testing is not a formal accessibility conformance certification.
