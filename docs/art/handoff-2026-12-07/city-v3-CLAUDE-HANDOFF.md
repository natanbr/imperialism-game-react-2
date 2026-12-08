# Claude implementation handoff — restyled working city V3

This is the December 7 V3 standalone maximum-city motion study. It preserves V2 and the December 6 version. The city retains its layout while adopting the supplied muted sage historical ink-and-wash treatment. Read `REQUIREMENTS.md` for the requested visual behavior and `browser-validation.json` for final evidence. The study does not implement production rules, stock accounting, transport, saves or turn simulation.

## Start with the supplied files

Copy the complete `public/assets/ink-and-wash/city/animated-demo-2026-12-07-v3/` folder, including `art/`, `index.html`, `styles.css`, `scene-config.js` and `animation.js`. Open `index.html` directly or serve the folder. Classic deferred scripts and relative image paths support file-URL review without fetch. The ZIP link is deliberately hidden in file-URL mode.

Preserve the fixed 1536 × 1024 coordinate system and 3:2 viewport. The renderer scales the complete scene using ResizeObserver and a top-left transform origin. Never resize individual sites independently. `scene-config.js` is the source of positions, frame registration, windows, production parts and timings. Do not replace those coordinates with estimates from a scaled screenshot.

Keep the supplied CSS and controller together. The renderer creates decorative DOM layers once; browsers own the CSS loops. There is no JavaScript frame scheduler or React render per animation frame. Background-position sprite stepping can repaint, so this does not imply every animation is compositor-only.

## Public state API

```js
await window.demo.ready;
const readiness = window.demo.getState().assets;
if (Object.values(readiness).some(status => status !== 'ready')) {
  // Keep a usable static fallback and report missing art.
}
window.demo.setWorking('lumber-mill', true);
window.demo.setWorking('metal-works', false);
window.demo.setAllWorking(true);
window.demo.setAmbient('birds', false);
window.demo.setPaused(true);
const snapshot = window.demo.getState();
// When the city instance closes or unmounts
window.demo.destroy();
```

Facility IDs are `station`, `lumber-mill`, `steel-mill`, `textile-mill`, `refinery`, `furniture-factory`, `metal-works`, `clothing-factory`, `power-plant`, `farm`, `shipyard` and `warehouse`. Ambient IDs are `soldiers`, `cows`, `flag`, `water`, `train`, `lights`, `birds` and `fish`.

`getState()` returns a defensive JSON copy. It includes `working`, `ambient`, user `paused`, `reducedMotion`, `documentHidden`, `sceneVisible`, `artReady`, `running`, `motionRunning`, `pauseReasons`, `destroyed` and fourteen runtime asset readiness statuses. The restyled working image is a fallback/reference rather than one of those statuses. The older approved-maximum.png is retained source material, not the V3 runtime fallback. `ready` resolves for both successful and failed loads; inspect statuses. Unknown facility or ambient IDs throw `RangeError`. Changes dispatch `citydemochange` on document with a snapshot in `event.detail`.

Use game-derived state updates when integrating, not DOM checkbox values. Agree what working means when inputs, workers, power or transport are unavailable. **Disappearing output stock is only this visual demonstration's rule.** It is not authoritative warehouse inventory behavior and must not delete actual game stock or save data.

## Production layers and stock

| Layer | Native placement and size | Working / idle behavior |
| --- | --- | --- |
| `art/stock-lumber.png` | (330,403), 271 × 166 | Logs and lumber visible / hidden |
| `art/stock-furniture.png` | (35,719), 487 × 103 | Outside chairs and tables visible / hidden |
| `art/stock-metal.png` | (631,740), 145 × 80 | Output tubes visible / hidden |
| `art/stock-steel.png` | (640,502), 255 × 74 | Ingots and coal/ore contents visible / hidden; stone bins stay |
| `art/stock-textile.png` | (918,479), 304 × 96 | Bales, rolls and drying cloth visible / hidden; racks stay |
| `art/crane-hoist.png` | (659,712), 13 × 40 | Hanging hoist sways / remains visible but paused |
| `art/saw.png` | (477,458), 33 × 23 | Tiny vibration / registered still |
| `art/flag.png` | (599,195), 30 × 29 | Independent ambient movement / registered still |

The crane's local pivot is (7,2), world position (666,714). `crane-sway` rotates the hanging part by −4° to +4° over 9.6 seconds. The painted mast and boom remain rigid. This is a hoist animation, not movement of the complete crane. It is constrained to the existing open yard; there is no general occlusion or collision engine. The supplied cleaned hook background prevents a second baked hook.

The saw is an exposed half-blade above a table. Its 160 ms vibration is less than one pixel, with no brightness flashing. Do not rotate the complete crop as a full blade without new table foreground art. Seven sawdust particles originate at (506,484), travel roughly 8–20 pixels across the local yard and appear only when lumber is working. Their CSS periods begin at 2.4 seconds with staggered delays.

Production groups expose `data-facility` and `data-working`. Stock images expose `data-output=lumber|furniture|metal|steel|textile`, dust uses `data-effect=lumber-dust` and the hoist uses `data-effect=metal-crane`. CSS hides `.working-effect` inside idle groups. The hoist is explicitly `staticWhenIdle`, so the controller pauses its animation rather than hiding it.

## Smoke, heat and lights

Steel, textile and power each have seven staggered smoke particles. Their chimney anchors are (806,367), (1083,371) and (1395,627), and their periods are 8.0, 8.8 and 9.2 seconds. Metal works adds six particles at (716,646), period 8.5 seconds. Clothing adds six at (939,645), period 8.9 seconds. Particles begin with visible opacity at the chimney and rise 74–86 native pixels, avoiding the previous long blank interval. Train steam uses a separate ambient group and four staggered particles at (447,578).

Steel heat uses small registered gradients at pot centers (760,499), (803,509) and furnace mouth (738,469). `forge-breathe` gently changes opacity and scale over 7.4 seconds. The idle plate contains dark pot contents; hiding these gradients restores that idle state. Do not use the bright restyled-working.png as the active animated background. It is the fallback/reference; idle-city.png is the cleaned runtime plate.

The scene has 122 local window masks grouped into twelve animated banks. Industrial windows follow production state; the university bank follows ambient `lights`. Each mask stays within its painted opening. Banks and the lumber workshop glow use `window-warmth` over 12.5 seconds. Keeping the bank opacity animated rather than every window separately limits animation count. Positions and opening sizes are listed in `facilities[].lights`, `bayLight` and `civicLights`; copy those data rather than a single broad building tint.

## Stationary cows and ranks

| Subject | Strip | One frame | Contact anchor | Display |
| --- | --- | --- | --- | --- |
| Cow | `cow-graze-strip.png`, 512 × 128 | 128 × 128, four poses | (64,118) | Two frames at 70 × 70 and 62 × 62 |
| Soldier | `soldier-idle-strip.png`, 384 × 128 | 96 × 128, four poses | (48,122) | Sixteen frames at 17.5 × 23.33 |
| Bird | `bird-strip.png`, 192 × 64 | 96 × 64, two poses | (48,32) | Two visitors at width 46 and 44 |
| Fish | `fish-strip.png`, 128 × 64 | 64 × 64, two poses | (32,56) | Two visitors at width 32 and 30 |

Cows are fixed at foot positions (1265,290) and (1353,287). Only pose frames change; there is no actor translation or facing-reversal loop. Their 8.8-second sequence lowers and raises the head to graze. Shared crops and placement avoid per-frame alpha-fit recentering. Small hand-drawn pose variation remains possible; these are simple bitmap loops, not skeletal animation.

The sixteen soldiers form two rows of eight in the original upper-left parade ground. The first row starts at (79,190) and advances approximately 8.6 pixels per soldier. The second starts at (59,233) and advances 8.4 pixels. Their outer frames remain fixed. `soldier-poses` keeps the rest pose for roughly 72% of staggered 30–42.4 second cycles, with occasional small idle poses. There are no doorway walkers. Original painted ranks were removed from the clean plate before these replacements were placed.

The nested DOM is `.actor` → `.actor-facing` → `.actor-sprite`. Native placement is `left = positionX - footX * displayWidth / frameWidth` and the equivalent top formula. The facing node mirrors a stationary subject. The sprite node steps across its horizontal background strip. Do not add movement to the wrapper when adapting the grazing or standing actors. Turning cows off retains a still pose; turning the parade ground off hides the soldiers.

## Occasional wildlife and water

Bird visits now cross the entire top corridor in 50- and 58-second cycles. They are visible for roughly the first 40%, giving 20- and 23.2-second flights and gaps between visits. The first path is (-65,42) → (1605,60), and the second (1595,68) → (-125,50), crossing above the civic area rather than across lower workshops. Fish visits use 47- and 61-second cycles and briefly surface around 13–18%. Initial negative delays prevent every subject appearing together. Bird wing frames run over 950 ms; fish mouth poses over 1700 ms. These are decorative loops with no randomized simulation or gameplay meaning.

Fish are clipped to the water window (0,1006), 1536 × 18, so their lower parts do not cover the quay. Their positions are near (847,1028) and (1326,1029). The lower-water ripple strokes near these positions and the separate water ambient group provide surface motion. The fish art itself has no painted water. Preserve the water clip if moving a fish, and recheck the local shoreline; arbitrary new positions can put it on land.

Birds and fish use `.wildlife` → `.wildlife-facing` → `.wildlife-sprite`. The visit animation changes outer opacity/translation while the inner strip supplies the pose. Their timing is intentionally occasional. Forced-cycle QA screenshots explicitly identify a selected test phase and do not imply all wildlife is naturally visible at once.

## Lifecycle and accessible control

`running` combines user pause, reduced-motion preference, document visibility, scene intersection and idle-art readiness. Setting `data-running=false` pauses all descendant animations, retaining their phase. Reduced motion creates no motion loops. Working pot/window/stock cues remain visible, cows and ranks remain still, and transient wildlife/smoke/dust are suppressed. A visible Pause motion / Resume motion button remains available independently of the system setting.

Native checkboxes and buttons support keyboard use. The changing pause label does not also use `aria-pressed`. Decorative effects are aria-hidden under a single scene description. Missing art layers stay hidden and the restyled working image provides the initial static fallback. The renderer does not invent substitute sprites.

`destroy()` aborts event listeners, disconnects ResizeObserver and IntersectionObserver, cancels all scene animations and guards later image-load callbacks. For React integration, replace the standalone global singleton and fixed IDs with component-local refs/data, subscribe to working-state changes, and call cleanup on unmount. Also pause when the city is closed or a covering view makes it irrelevant, rather than relying only on document visibility.

**Maximum-level registration only.** Centered early development tiers have different structures within their sites. They need per-level clean plates, window masks, stock patches, pivots and occlusion before effects are enabled. Do not apply this maximum city's coordinates to lower levels.

## V3 art and exact registration

`generation.json` records the exact built-in imagegen prompts, references and original generated sources for `restyled-working.png` and `restyled-idle-generated.png`. The attached image supplies style only; the existing city supplies layout. The restyle is an artistic redraw, not a filter and not pixel-identical to V2. The retained style-reference PNG documents the supplied visual reference.

`prepare-production-art.cjs` and `production-art.json` record local masks and the actual exported stock/cutouts. Cleanup pixels come from the V3 generated idle image. All stock, flag, saw and hoist cutouts come from V3 restyled-working source pixels. Its reconstruction test reports zero differences outside separately animated-object/glow masks after stock layers are restored, and zero changes outside declared cleanup masks. That is a V3-to-V3 invariant, not equality to V2.

Steel stock includes ingots plus bin contents. Its clean plate leaves recessed stone containers and rims visible. Textile stock includes bales, rolls and cloth; its clean plate leaves the empty rack crossbars and legs. Keep the stock mask together with its matching clean plate. A V2 patch can carry old shading, overwrite the new structure or leave a seam.

The four character/wildlife runtime strips are intentionally inherited unchanged from V2. `inherited-art-provenance.json` includes their hashes and exact original generation prompts, reference paths, generated-image source paths and preparation metadata. They were not regenerated by the V3 city restyle. Cow/soldier common crops and wildlife registration remain as shown above.

## Refinery steam behind structures

`rearSmoke` defines eight refinery particles at (1430,430), size 26 × 19, drifting 24 pixels and rising 145 pixels over a 10-second cycle. The sage-gray `refinery-steam` wash remains readable against the pale scene. This emission belongs to refinery working state; the front windows use the same facility state.

`art/refinery-foreground.png` is a real 262 × 198 alpha silhouette of the restyled tanks, building and pipes at (1256,347). It preserves transparent gaps between the actual structures. It is not a rectangular city patch. `prepare-refinery.cjs` and `refinery-occlusion.json` record its source and registration.

The isolated rear effect plane has z-index 1. Production stock uses 2; the actual foreground silhouette uses 3; windows use 5. A child particle's z-index cannot escape its rear stacking context. This allows steam outside the tank silhouettes while the tank fronts remain unchanged. The renderer hides the whole rear plane until its foreground asset has loaded, avoiding unoccluded steam if the silhouette fails. Maintain the plane/facility composite key when adapting production groups; front and rear refinery groups must update together.

The flag is also re-cut from V3 art. Its fixed hoist pivot is (0,2) within the 30 × 29 image at (599,195). `flag-wave` uses a 4.6-second cycle, scaleX down to .83 and skewY from −4.5° to +4.8°. Keep that local pivot so the stronger flap does not detach from the painted pole.

## Integration and performance limits

Modern Web Guidance's motion guidance was applied to visible pause, reduced motion, gentle light changes and transform/opacity movement. Relevant primary guidance is [web.dev animation performance](https://web.dev/articles/animations-guide), [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) and [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).

This scene uses DOM/CSS rather than adding Canvas/WebGL to the application. Keep that as an implementation candidate until profiling the real city at target device sizes. Do not add blanket `will-change`. CSS background-position stepping, gradients, blending and shadows can paint. DOM/animation counts and screenshot differences are review observations, not an FPS, GPU, memory or representative-mobile benchmark. Game integration and production readiness remain unverified.

## Verification status

Online HTTP 4174 and offline file-URL checks passed. All fourteen runtime asset statuses are ready. Fifteen configured image references, including the restyled fallback, six production parts and foreground silhouette, decode. Image and frontend HTTP hashes match current files. All twelve working controls, eight ambient controls, keyboard pause, unknown-key rejection and cleanup passed without console, page or request errors. Responsive checks at 1440, 768 and 390 preserve the 3:2 viewport with no horizontal overflow.

The observed all-working scene contains 292 descendants and 101 CSS animations. Its 122 window masks use twelve banks. The running comparison changed 54,180 scene pixels over 1.1 seconds; paused and reduced-motion comparisons changed zero pixels. Working steel increased sampled pot luminance from 109.92 to 126.15. All five stock-family comparisons changed visibly and their layers hid while idle. Dust hid and the visible crane hoist paused. Eighteen cow/soldier outer frames stayed fixed.

Native-scale refinery testing compared the running steam layer with only that rear plane hidden after pausing motion. Across 23,091 opaque foreground pixels, 0 changed. Another 5,950 pixels changed outside the opaque silhouette, confirming the steam is visible rather than entirely covered. The retained steel bins and bare textile racks were visually inspected in their actual exported idle state.

Wildlife visibility evidence selects the active 15% phase in a later cycle and is explicitly labeled forced. To seek the active fraction, include the actual CSS delay and keep Animation.currentTime nonnegative, for example duration * 1.15 + negative CSS delay. The recorded video does not force animation timing. Current bird configuration and the inspection screenshot place their travel in the top corridor above the civic area.

Actual scrolling outside the scene stopped motion. The hidden-document handler was tested with a synthetic document.hidden override and visibilitychange event; actual OS-hidden tabs were not measured. Destroy canceled all scene animations. All 33 V2 files covered by its SHA256SUMS.txt remain byte-identical. Four inherited runtime sprite strips also match their V2 hashes.

Evidence includes browser-validation.json, occlusion-validation.json, previous-version-validation.json, online/offline-1440.png, online/offline-768.png, online/offline-390.png, full working/idle images, five stock-family crops, forced wildlife images, refinery-steam-working.png and refinery-steam-hidden.png. maximum-city-motion.webm records the actual page running. These checks establish a standalone functional and visual review, not production game acceptance, GPU/CPU/memory budgets or representative-device performance.

