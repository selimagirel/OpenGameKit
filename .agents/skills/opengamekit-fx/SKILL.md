---
name: opengamekit-fx
description: Generate transparent pixel-art combat effects, sword slashes, magic spells, hit sparks, and Armory weapons using OpenFX via OpenGameKit (`ogk`). Use when adding attack trails, impacts, projectiles, or equippable pixel weapons.
---

# OpenGameKit FX & Armory Skill (`@opengamekit/fx`)

Generates transparent PNG sprite sheets, frame previews, and JSON atlases with contact-frame timing and weapon-anchor coordinates from OpenFX's verified library:
- **Attack (10):** `openfx:attack/samurai-slash`, `sword-slash`, `dash`, `dash-strike`, `gunshot`, `ground-pound`, `arrow-shot`, `fireball`, `fire-fist`, `boomerang`
- **Astral (10):** `openfx:astral/event-horizon`, `storm-caller`, `lotus-pulse`, `starfall`, `ghostwing`, `glacial-spire`, `solar-flare` (alias `openfx:fx/hit-spark`), `rune-gate`, `soul-lantern`, `aegis`
- **Armory (27):** 12 fantasy blades/relics (`openfx:armory/winter-oath` [alias `longsword`], `pyre-fang`, `orchid-edge`, `briar-song`, ...) and 15 Field Kit firearms (`openfx:armory/moss-76`, `rook-16`, `crow-12`, `vector`, `nova`, ...)

## Commands
```sh
node bin/ogk.mjs search "sword slash" --source openfx --json
node bin/ogk.mjs inspect openfx:attack/samurai-slash --json
node bin/ogk.mjs generate openfx:attack/samurai-slash --style duskward --frames 16 --fps 24 --direction right --output ./assets/fx --json
node bin/ogk.mjs generate openfx:armory/winter-oath --style dark-fantasy --size 64 --output ./assets/armory --json
```

## Socket Synchronization Rules
- Attach melee slashes to the character's `weapon-tip` or `hand-right` socket from `*.atlas.json`.
- Read `meta.contactFrame` in `<slug>.atlas.json` to align the damage hitbox window and OpenSFX swing audio with the exact visual apex frame.
- Keep hit sparks (`openfx:astral/solar-flare`) conditional on confirmed enemy hit events.
