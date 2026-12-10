# Owner feedback 2026-12-10 (new features), roadmap group H

Nathan, 2026-12-10 17:25 UTC, verbatim:

> More features to add to plan
> a mini map in the game hud for quick navigation
> asking to start alliance
> when there is not enought food workers become "sick" new icon needed and loosing working power
>
> we don't need the type of travel type for ships
>
> * first it must get to the destination (only move possible)
> * than after it's there player click on the province to select the type of action
>    * if it's in war and click on province -> attack (landing)
>    * if it's in war and click on dock -> blockade
>    * if it's not in war and click on province -> patrol
>
> next army should be next unit (add the image of the next unit in the button)

Also the same day, comments on the preview: free workers vs the HUD's free labour (fixed, PR 144, FR-1084 to FR-1089),
popup polish (same PR), and "missing labels for the clickable areas" in the City (FR-1090).

## What exists today (checked on main 2bba65a)

- Mini map: none. The map has zoom steps and edge scrolling; the City button and Next army sit at its bottom left.
- Alliance: you can already propose one (Diplomacy, Diplomatic overtures, Alliance, FR-178/FR-1071), and since D3 (FR-1025)
  the computer offers you one on Normal and Hard, through the Accept Offer dialog. On Easy and on the Demo/testing
  level it never asks (its `threatAllianceLevel` is Infinity there), so a testing game never shows an offer.
- Sick workers: the food system already makes workers sick when raw food runs short (foodSystem.ts, FR-0xx) and a sick
  worker gives no labour (`healthyWorkers`). The HUD only says it in the tooltip ("Untrained: 4, 1 sick"); there is no
  sick icon or count you can see.
- Ships: a coast click asks the Task Force orders (FR-891: move, landing site, patrol, blockade) before the ships sail.
- Next army: a text button ("Next army", FR-719) that cycles armies only.
