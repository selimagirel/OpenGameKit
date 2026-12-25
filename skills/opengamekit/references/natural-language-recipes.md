# OpenGameKit — Natural-Language Prompt to CLI Recipes

## 1. "Add this OpenFX Samurai Slash effect to my existing player attack..."
```sh
node bin/ogk.mjs generate openfx:attack/samurai-slash --style duskward --frames 16 --fps 24 --seed 8421 --output ./assets/fx --json
node bin/ogk.mjs generate opensfx:combat/moonblade --style duskward --seed 8421 --output ./assets/audio --json
node bin/ogk.mjs generate openfx:astral/solar-flare --style duskward --frames 10 --output ./assets/fx --json
node bin/ogk.mjs validate ./assets --json
```

## 2. "Create a complete dark fantasy inventory for this Godot project"
```sh
node bin/ogk.mjs generate openfx:screen/guild-satchel --style dark-fantasy --engine godot --title "ASHEN KEEP" --output ./assets/ui --json
node bin/ogk.mjs generate opensfx:interface/menu-open --style dark-fantasy --engine godot --output ./assets/audio --json
```

## 3. "Make this tileset winter/overgrown while preserving every tile position and collision shape"
```sh
node bin/ogk.mjs tiles vary ./assets/tiles/dungeon.png --tile-size 16 --style winter-pine --seed 8421 --output ./assets/tiles --json
```

## 4. "Generate matching footsteps, jumps and landing sounds"
```sh
node bin/ogk.mjs variations opensfx:movement/stone-step --count 6 --pitch-range 0.08 --seed 42 --output ./assets/audio/footsteps --json
node bin/ogk.mjs generate opensfx:movement/cloud-hop --style duskward --output ./assets/audio --json
node bin/ogk.mjs generate opensfx:movement/landing --style duskward --output ./assets/audio --json
```

## 5. "Scaffold a complete playable dark fantasy kit"
```sh
node bin/ogk.mjs kit create dark-fantasy --engine canvas --seed 42 --output ./my-game --json
```
