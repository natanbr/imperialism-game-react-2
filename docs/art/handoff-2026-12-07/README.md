# Imperialism combined art handoff

Open [START-HERE.html](START-HERE.html) in the extracted package. Use [static-catalog.html](static-catalog.html) for the manifest-based resource catalog, [ui-kit/index.html](ui-kit/index.html) for the four interface candidates and [city-v3/index.html](city-v3/index.html) for the restyled maximum-city motion example.

The previous V3 city ZIP was only that demonstration. This combined package adds the existing map, units, goods, building and interface exports plus the centered static development set. It contains available resources, not a claim that every planned game animation or runtime mapping is complete.

- `art/` contains the 260-entry canonical static library, manifest and shoreline reference helper. Batch 2's 93 exports and Batch 4's 13 are already included there.
- `city-development/` contains the base, registration manifest, earlier-style maximum reference and 48 registered overlays: 44 variable states plus four fixed sites. These have not been restyled to V3 or animated.
- `city-v3/` contains the reviewed restyled maximum city, its five stock families, moving parts, foreground occlusion, scripts and provenance.
- `ui-kit/` contains matched Brick/parchment, Walnut/ledger, Slate/brass and Limestone/sage HUD/popup candidates with local materials, icons, fonts and actual OFL texts. No theme has been selected by the user.

Read [ART-IMPLEMENTATION-GUIDE.md](ART-IMPLEMENTATION-GUIDE.md) before integration. It explains ground versus overlays, map sprites versus UI icons, sprite anchors, registered yard patches, maximum versus earlier-tier coordinates, animation state, nonmodal popup resizing, typography and licensing. [combined-art-inventory.json](combined-art-inventory.json) lists source/destination paths, SHA-256 values, roles, statuses, exclusions and gaps.

Keep all folders intact. Different families share filenames, and intentional local image copies keep examples self-contained. Do not flatten or merge files by basename. Earlier concept paintings and superseded demos are excluded from the selected runtime-oriented handoff.

Known gaps include complete working cycles for all civilian specialists, move/attack cycles for the full military/naval roster, map mine/oil working animation and a restyled animated set of all development tiers. Game-state mapping, stock/inventory rules and target-device performance still require implementation. Decorative city stock toggles must not be treated as real warehouse stock changes.

The static manifest hashes, batch coverage, development counts and V3 checksums were audited. Four-theme online/offline UI QA passed at 1440, 768 and 390 widths, including local fonts, native close/focus, pointer/keyboard resizing and long content. Forty sampled enabled text pairs measured at least 4.58:1 contrast. Archive extraction and download checks are recorded separately. Artwork review, UI candidate verification, user selection and production game integration remain separate statuses.
