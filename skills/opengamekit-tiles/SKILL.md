---
name: opengamekit-tiles
description: Generate 16/32/64/128px 47-mask auto-tiling pixel tilesets, apply 5-pass geometry-preserving surface variations to existing PNG sheets, and build solvable procedural platformer and dungeon maps using OpenTile via OpenGameKit.
---

# OpenGameKit World & Level Skill (`@opengamekit/tiles`)

Wraps OpenTile's procedural terrain engine, five-pass variation pipeline, and route-verified level generator.

## Capabilities
- **7 Terrain Themes:** `opentile:terrain/industrial-ruin`, `moss-cavern` (alias `mossy-dungeon`), `stone-crypt`, `sci-fi-bunker`, `forest`, `volcanic-desert`, `timber-town`
- **5 Solved Level Generators:** `opentile:level/platformer`, `bsp-dungeon`, `cellular-caves`, `random-walk`, `town-grid` (every map verifies Start-to-Exit reachability via `solve()`)
- **Geometry-Preserving Variations:** Re-skins an existing PNG tileset (`winter-pine`, `mossy-dungeon`, etc.) while locking `Empty` and `Outline` role masks so every tile coordinate and collision silhouette stays 100% intact.

## Commands
```sh
node bin/ogk.mjs generate opentile:terrain/moss-cavern --style mossy-dungeon --tile-size 32 --engine godot --output ./assets/world --json
node bin/ogk.mjs generate opentile:level/platformer --style duskward --tileset moss-cavern --width 44 --height 19 --tile-size 16 --output ./assets/world --json
node bin/ogk.mjs tiles vary ./dungeon.png --tile-size 16 --style winter-pine --seed 8421 --output ./assets/world --json
```
