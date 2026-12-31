# Squadrons, foreign ports, war overseas (2026-12-30, FR-1665 to FR-1669)

Owner's play-test: other capitals' ports could not be found, the Squadrons list looked like one fleet, a new squadron could not
sail, and Corvenia could not be declared war on.

- One root cause for the list and the new squadron: the engine allowed one squadron of a nation at sea. The limit is gone; each
  squadron has its own order. Same coast or berth: they join at End Turn (`consolidateAtSea`, `consolidateBerths`).
- `shipIds` on `setFleetMission` splits a squadron as the order is given (`detachShips`), and `cancel` joins it again (`rejoin`).
- Rules revision "sqn". In `randomMapReplay` the old hashes still passed with the revision set back to "j25", so only the marker
  in the state changed those pins.
- War: the owner first listed conditions (a warship, a free regiment, a port on the same sea), then said it is up to the player.
  Asked back, they confirmed: no conditions. The computer keeps the reach check, as tuning waits (T-091).
- The anchors show only while a squadron is selected, so the map stays clean.
