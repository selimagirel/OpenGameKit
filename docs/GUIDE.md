# OpenGameKit — Complete Usage Guide

**Describe your game. Generate its assets.**

This guide walks through discovering, customizing, downloading, and integrating pixel-art worlds, characters, visual effects, interfaces, and retro audio using the OpenGameKit Workbench, CLI (`ogk`), TypeScript SDK, and AI Agent Skills.

---

## 1. Using the Web Workbench

Start the local workbench:

```sh
node bin/ogk.mjs serve --port 4173
```

Open **`http://127.0.0.1:4173/`**:

1. **Split-Pane Onyx Workbench (Top):**
   - **Left Viewport:** Previews **Onyx** rehearsing OpenFX combat animations (`192×128` at crisp integer pixel scale).
   - **Right Inspector Sidebar:** Switch between `Samurai Slash`, `Sword Slash`, `Dash Strike`, `Fireball`, `Ground Pound`, and `Arrow Shot`, read the live **Agent Integration Prompt**, and trigger **Customize**, **Download**, or **Use with Agent**.
2. **Theme Toggle (`☀ Light` / `☾ Dark`):**
   - Switch between dark obsidian and warm alabaster light mode in the top-right bar. Pixel viewports stay framed on dark slate so glowing effects and 1-bit tiles remain crisp in both modes.
3. **Browsing & Filtering the 223 Assets:**
   - Filter by `All`, `Characters` (`Onyx`, `Sky`, `Ruby`, `Fox`, `Cat`), `Effects`, `Armory`, `World` (including `One-Bit Crypt Tileset`), `Interface` (HUD widgets, nine-slice panels, and 36 `320×180` game screens), and `Audio` (72 48 kHz cues).
   - Switch **Palette** (`Original Palette`, `Duskward`, `Dark Fantasy`, `Mossy Dungeon`, `Winter Pine`, `Handheld Green`, `One-Bit`, etc.) to re-style previews, downloads, and agent prompts simultaneously.
   - Hover any effect, weapon, or character card to animate it; click any audio waveform card to audition its 48 kHz synth cue.

---

## 2. The Three Primary Actions

- **Customize:** Opens the upstream editor (`/editors/openfx/`, `/editors/opensfx/`, `/editors/opensprite/`, `/editors/opentile/`) in an embedded studio drawer (or standalone tab) with that exact preset and palette selected.
- **Download:** Exports a game-ready `.zip` containing transparent PNG sprite sheets, `atlas.json` frame rectangles & socket coordinates, Godot `.tres` / Tiled `.tmj` descriptors, `.wav` audio, `.recipe.json`, and `AGENT_PROMPT.md`.
- **Use with Agent:** Copies the contextual natural-language integration prompt to your clipboard and opens the prompt + CLI modal.

---

## 3. Working with Each Engine via CLI

### 3.1 OpenFX — Effects, Armory & Game Screens
```sh
# Melee & magic effects with contact-frame metadata
node bin/ogk.mjs generate openfx:attack/samurai-slash --style duskward --frames 16 --fps 24 --engine godot --output ./assets/fx

# Armory blades & Field Kit firearms (native 64x64 and 160x64 grids)
node bin/ogk.mjs generate openfx:armory/winter-oath --style dark-fantasy --output ./assets/armory
node bin/ogk.mjs generate openfx:armory/vector --style sci-fi-terminal --output ./assets/armory

# HUD bars & 320x180 Game Screens with layout.json element bounds
node bin/ogk.mjs generate openfx:hud/health-bar --style duskward --output ./assets/ui
node bin/ogk.mjs generate openfx:screen/guild-satchel --style dark-fantasy --title "ASHEN KEEP" --output ./assets/ui
```

### 3.2 OpenSFX — 48 kHz Retro Audio & Variation Banks
```sh
# Single sound cue
node bin/ogk.mjs generate opensfx:combat/moonblade --style duskward --output ./assets/audio

# 6 deterministic seeded variations so footsteps/shots never sound repetitive
node bin/ogk.mjs variations opensfx:movement/stone-step --count 6 --pitch-range 0.08 --seed 42 --output ./assets/audio/steps
```

### 3.3 OpenTile — 47-Mask Tilesets, 1-Bit Worlds & Solved Levels
```sh
# Generate a tileset + Godot 4 TileSet (.tres)
node bin/ogk.mjs generate opentile:terrain/moss-cavern --style mossy-dungeon --tile-size 32 --engine godot --output ./assets/world

# Strict two-color 1-Bit Crypt world
node bin/ogk.mjs generate opentile:terrain/one-bit-crypt --engine godot --output ./assets/world-1bit

# Re-skin an existing PNG tileset while preserving every silhouette & collision edge
node bin/ogk.mjs tiles vary ./my-tiles.png --tile-size 16 --style winter-pine --seed 8421 --output ./assets/world

# Route-verified procedural level (Platformer, BSP dungeon, Cellular caves, Random walk, Town grid)
node bin/ogk.mjs generate opentile:level/platformer --style duskward --width 44 --height 19 --output ./assets/world
```

### 3.4 OpenSprite — Characters & Quadrupeds (`Onyx`, `Sky`, `Ruby`, `Fox`, `Cat`)
```sh
node bin/ogk.mjs generate opensprite:character/onyx --clips idle,walk,attack --frames 8 --output ./assets/characters
node bin/ogk.mjs generate opensprite:character/sky --clips idle,walk --frames 10 --output ./assets/characters
node bin/ogk.mjs generate opensprite:character/ruby --clips idle,walk --frames 10 --output ./assets/characters
node bin/ogk.mjs generate opensprite:character/fox --clips idle,run,pounce --frames 8 --output ./assets/characters
```

---

## 4. Reproducible Project Builds (`gamekit.json`)

 commit a single `gamekit.json` to regenerate all game assets deterministically across machines and CI:

```sh
node bin/ogk.mjs init ./gamekit.json --name "My Game" --style duskward --engine godot
node bin/ogk.mjs build ./gamekit.json
node bin/ogk.mjs validate ./assets/generated
```

---

## 5. Deploying to Vercel

Run:

```sh
npm run build:vercel
```

This compiles a 100% static bundle into `dist-vercel/` and writes **`opengamekit-vercel.zip`**.
- **Option A (GitHub → Vercel):** Import the GitHub repository in Vercel. `vercel.json` automatically executes `node scripts/build-vercel.ts` and deploys `dist-vercel/`.
- **Option B (Direct Static Upload):** Extract `opengamekit-vercel.zip` and deploy its contents to Vercel (`npx vercel deploy dist-vercel --prod`) or any static CDN.
