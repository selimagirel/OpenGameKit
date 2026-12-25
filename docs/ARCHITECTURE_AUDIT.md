# OpenGameKit — Architecture Audit

**Tagline:** *OpenGameKit — Describe your game. Generate its assets. Open-source game development tools for humans and AI agents.*

This document records the technical audit of the four upstream projects unified by OpenGameKit. All four original repositories remain untouched under `editors/` so each editor stays independently usable while OpenGameKit extracts and orchestrates their deterministic engines.

---

## 1. Upstream Repository Inventory

| Project | Path | Version | Stack | Presets / Assets | License | Upstream Tests |
| --- | --- | --- | --- | ---: | --- | --- |
| **OpenFX** | `editors/OpenFX-main` | `1.0.0` | Vanilla ES Modules, Canvas 2D, `fflate` | **133 presets** across 7 collections (10 Astral, 10 Attack, 22 UI, 21 HUD, 27 Armory, 7 Panels, 36 Screens) | MIT (code); Onyx preview sheet © Selim.py | `tests/slash.mjs` — **1,584 sword frames passed** |
| **OpenSFX** | `editors/OpenSFX-main` | `1.0.0` | Vanilla JS + CJS CLI, Web Audio / 48 kHz PCM | **72 sound cues** across 12 categories (4-voice chip synthesizer: 2 pulse, 1 triangle, 1 clocked LFSR noise) | MIT (code, scores, graphics) | `test.cjs` — **72 sounds, WAV format & determinism passed** |
| **OpenSprite** | `editors/OpenSprite-main` | `1.5.2` | TypeScript, Canvas 2D, IndexedDB, optional MediaPipe/ONNX | **5 starter characters** (`Sky`, `Ruby`, `Onyx`, `Cat`, `Fox`), 19-joint humanoid + 23-joint quadruped rigs, standard motion clips | MIT (code & procedural animals); `heroes.png`/`cycles.png` © Selim.py | `src/motion.ts` & `src/animal.ts` kinematics verified |
| **OpenTile** | `editors/OpenTile-main` | `1.0.0` | TypeScript, React, Canvas 2D, WebGL2 lighting | **7 themes × 7 patterns × 8 variation skins**, 47-mask auto-tiling, **5 level generators** with route solver (`solve()`) | MIT (code); Sprite Fusion Pixel Snapper worker (MIT) | `tests.mjs` — **500 maps & 5-pass variation invariants passed** |

---

## 2. Engine Capabilities & Reusable Modules

### 2.1 OpenFX (`editors/OpenFX-main`)
- **Rendering Engine:** Pure pixel-grid rasterizer (`effects.js`, `attacks.js`, `shots.js`, `ui.js`, `hud.js`, `armory.js`, `guns.js`, `panels.js`, `screens.js`, `layers.js`, `radiance.js`, `tones.js`) operating on integer pixel coordinates (`fillRect`, `drawImage`, `getImageData`, `putImageData`, affine transforms, rectangular `clip`).
- **Preset Breakdown (Indices `0..132`):**
  - `0..9`: **Astral** (`Event Horizon`, `Storm Caller`, `Lotus Pulse`, `Starfall`, `Ghostwing`, `Glacial Spire`, `Solar Flare`, `Rune Gate`, `Soul Lantern`, `Aegis`)
  - `10..19`: **Attack** (`Samurai Slash`, `Dash`, `Sword Slash`, `Gunshot`, `Ground Pound`, `Arrow Shot`, `Fireball`, `Fire Fist`, `Dash Strike`, `Boomerang`)
  - `20..41`: **UI Feedback** (`Coin Collect`, `Score Multiplier`, `Heart Restore`, `Heart Break`, etc.)
  - `42..62`: **HUD Widgets** (`Health Bar`, `Mana Gauge`, `Ammo Pips`, `Currency`, `XP Strip`, `Wave Clock`, `Ability Grid`, `Radar`, etc.)
  - `63..74` & `118..132`: **Armory** (12 melee/magic relics like `Winter Oath`, `Pyre Fang`, `Orchid Edge` + 15 Field Kit firearms/energy weapons like `MOSS 76`, `ROOK 16`, `CROW 12`, `VECTOR`, `NOVA`)
  - `75..81`: **Panels** (`Timber Pack`, `Castle Vault`, `Night Sky`, `Grove Bar`, `Ironworks`, `Oracle Deck`, `Border Atlas` with 32 nine-slice borders)
  - `82..117`: **Screens** (36 complete 320×180 game screens including `Main Menu`, `Pause`, `Night Market`, `Skill Tree`, `Dialogue`, `Settings`, `Guild Satchel`, `Equipment`, `Ember Forge`, `Quest Log`, `Wayfinder`, `Hero Maker`, `Deck Builder`, `Battle Commands`, `Ready Room`)
- **Headless Compatibility Note:** `ui.js` allocates a module-scope scratch canvas via `document.createElement('canvas')`. OpenGameKit's `@opengamekit/core` provides `PortableCanvas` + `installDomCanvasShim()` so all 133 OpenFX presets render pixel-for-pixel identically in Node.js and browsers without a headless Chromium dependency.

### 2.2 OpenSFX (`editors/OpenSFX-main`)
- **Synthesis Engine:** `skills/opensfx/scripts/engine.js` + `scores.json`. Completely DOM-free, deterministic 48,000 Hz 16-bit mono PCM synthesizer using a 1.789773 MHz clock divider, two variable-duty pulse channels, a stepped triangle bass channel, a 15-bit LFSR noise channel (`Long` / `Metal` modes), 2-pole low-pass warmth filter, echo delay line, and loudness/peak limiter.
- **Controls (16 integer parameters):** `pitch` (-12..12 st), `speed` (55..170%), `bend` (-24..24 st), `attack` (0..32 ms), `tail` (20..150%), `punch` (0..100%), `width` (0..3), `pulse` (0..140%), `bass` (0..140%), `noise` (0..140%), `grain` (-6..6), `short` (0..1), `arp` (0..4), `vib` (0..8), `warmth` (0..100%), `echo` (0..100%).

### 2.3 OpenTile (`editors/OpenTile-main`)
- **Tileset & Variation Engine:** `art.ts` + `variation.ts`. Supports 16, 32, 64, and 128 px square tiles, 47 valid 8-neighbor Wang/blob auto-tile masks, 10 extra terrain/hazard tiles (`Platform`, `Pillar`, `Slope`, `Ladder`, `Water`, `Spikes`, `Acid`, `Wall`), and 12 decorative props (`Pipe`, `Crate`, `Barrel`, `Lantern`, etc.).
- **Five-Pass Geometry-Preserving Variation Workflow (`variation.ts`):**
  1. Role classification (`Empty`, `Outline`, `Highlight`, `Interior`, `Emissive`) via `fromPixels()` / `baseTile()`
  2. Band shifts
  3. Periodic domain warp
  4. Interior cluster growth
  5. Weathering / drips & constrained palette swaps
  - **Invariant:** Non-interior pixels (`Empty`, `Outline`, `Emissive`) preserve exact silhouette and collision geometry across all variation passes.
- **Procedural Level Engine (`world.ts`):** 5 generators (`Platformer`, `BSP dungeon`, `Cellular caves`, `Random walk`, `Town grid`) paired with `solve(p, L)` reachability verification from `Start` to `Exit`.

### 2.4 OpenSprite (`editors/OpenSprite-main`)
- **Rigging & Kinematics Engine:** `src/motion.ts` (19-joint humanoid hierarchy with monotone Hermite pose interpolation `between()` and side-view stride projection) and `src/animal.ts` (23-joint quadruped + 4-link tail hierarchy with procedural pixel rasterizer `paintAnimal()`).
- **Licensing Separation:** Procedural rigs (`Cat`, `Fox`, and OpenGameKit's procedural humanoid archetypes `Knight`, `Ranger`, `Wraith`) are MIT-licensed generated pixel art. Supplied character sheets (`Onyx`, `Sky`, `Ruby`) carry explicit `Selim.py Artwork` provenance metadata in the registry so public exports and attribution manifests keep software and artwork rights distinct.

---

## 3. Unified Contract Decisions

1. **Zero-Cloud, Zero-Account, Native TypeScript Execution:** Every `@opengamekit/*` package runs directly in Node.js 22.12+ / 26+ and modern browsers as standard ES modules, requiring zero API keys, zero telemetry, and zero external cloud calls.
2. **Stable Namespaced IDs + Legacy Aliases:** Every asset uses `<source>:<category>/<slug>` (e.g., `openfx:attack/samurai-slash`, `opensfx:combat/moonblade`, `opentile:terrain/moss-cavern`, `opensprite:character/onyx`) with verified aliases (`opensfx:combat/sword-swing`, `openfx:ui/health-bar`, `openfx:screen/inventory`, `openfx:armory/longsword`, `opentile:terrain/mossy-dungeon`).
3. **Three Primary Actions Everywhere:**
   - **Customize:** Deep-links into the live original editor (`/editors/openfx/`, `/editors/opensfx/`, `/editors/opensprite/`, `/editors/opentile/`) with the selected preset, `GameStyle` palette, and seed pre-loaded.
   - **Download:** Exports game-ready transparent PNG sprite sheets, `atlas.json`, 48 kHz `.wav`, Tiled `.tmj` / Godot `.tres`, and `.recipe.json` ZIP archives immediately.
   - **Use with Agent:** Generates a contextual, copy-ready natural-language AI agent prompt paired with deterministic `ogk` CLI commands and expected file outputs.
