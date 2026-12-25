---
name: opengamekit-sprites
description: Generate transparent rigged 2D character and quadruped sprite sheets (`idle`, `walk`, `run`, `jump`, `attack`, `hurt`, `pounce`) with animated weapon and effect attachment sockets using OpenSprite via OpenGameKit.
---

# OpenGameKit Character & Animation Skill (`@opengamekit/sprites`)

Exports transparent RGBA sprite sheets paired with `atlas.json` frame tags and per-frame socket coordinates (`root`, `head`, `chest`, `hand-left`, `hand-right`, `weapon-grip`, `weapon-tip`, `foot-left`, `foot-right`).

## Verified Characters
- **Procedural MIT Rigs (palette-adaptive):** `opensprite:character/ashen-knight` (alias `hero`), `dusk-ranger`, `ember-wraith`, `fox`, `cat`
- **Editor Preview Presets (Selim.py Artwork notice):** `opensprite:character/onyx`, `sky`, `ruby`

## Commands
```sh
node bin/ogk.mjs generate opensprite:character/ashen-knight --style duskward --clips idle,walk,jump,attack --frames 8 --fps 12 --size 64 --output ./assets/characters --json
node bin/ogk.mjs generate opensprite:character/fox --clips idle,run,pounce --frames 8 --fps 14 --output ./assets/characters --json
```

## Licensing & Redistribution Note
Prefer `ashen-knight`, `dusk-ranger`, `ember-wraith`, `fox`, and `cat` (all MIT procedural pixel art) for redistributable starter kits and public games. Check `license.redistributable` via `ogk inspect` before shipping character sheets.
