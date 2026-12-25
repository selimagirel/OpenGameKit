---
name: opengamekit-ui
description: Generate pixel-art HUD bars, UI feedback animations, nine-slice panel packs, and 36 complete 320x180 game screens (Main Menu, Inventory/Guild Satchel, Pause, Skill Tree, Dialogue, Shop, Crafting, Quest Log) with layout JSON using OpenFX via OpenGameKit.
---

# OpenGameKit UI & Screen Builder Skill

Exports crisp 1 px pixel-art interfaces and element layout manifests (`*.layout.json`):
- **HUD Widgets (21):** `openfx:hud/health-bar` (alias `openfx:ui/health-bar`), `mana-gauge`, `ammo-pips`, `currency`, `xp-strip`, `ability-grid`, `radar`, ...
- **UI Feedback (22):** `openfx:ui/coin-collect`, `score-multiplier`, `heart-restore`, `heart-break`, ...
- **Nine-Slice Panels (7):** `openfx:panel/timber-pack`, `castle-vault`, `border-atlas` (32 nine-slice borders), ...
- **Game Screens (36 at 320×180):** `openfx:screen/main-menu`, `pause`, `settings`, `guild-satchel` (alias `inventory`), `night-market` (`shop`), `ember-forge` (`crafting`), `skill-tree`, `dialogue`, `quest-log`, `wayfinder` (`map`), `hero-maker`, `deck-builder`, `battle-commands`, `ready-room`, ...

## Commands
```sh
node bin/ogk.mjs generate openfx:ui/health-bar --style duskward --engine godot --output ./assets/ui --json
node bin/ogk.mjs generate openfx:screen/guild-satchel --style dark-fantasy --title "ASHEN KEEP" --output ./assets/ui --json
```

> Exported screens provide visual templates and element bounds (`layout.json`), not backend save/economy/networking logic. Wire interaction states to the host game's own state machine.
