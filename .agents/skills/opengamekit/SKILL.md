---
name: opengamekit
description: Orchestrate OpenGameKit to discover, generate, customize, validate, and integrate deterministic pixel-art worlds (OpenTile), rigged character animations (OpenSprite), visual effects, weapons & game screens (OpenFX), and 48 kHz retro sound effects (OpenSFX) into any game project. Use whenever a developer asks for pixel-art game assets, sword attacks, tilesets, levels, sprites, HUD/UI screens, or retro game audio.
---

# OpenGameKit — Primary Orchestrator Skill

**Describe your game. Generate its assets.**

OpenGameKit unifies four deterministic, local-first pixel-art and retro audio engines (`OpenTile`, `OpenSprite`, `OpenFX`, `OpenSFX`) behind one CLI (`ogk`), TypeScript SDK (`@opengamekit/core`), and registry of 225+ verified presets and 15 shared `GameStyle` definitions.

## 10-Step Agent Orchestration Workflow

Never simulate browser editor clicks or invent fake asset paths. Follow this exact sequence:

1. **Inspect target project:** Run `node bin/ogk.mjs integrate --project <game-dir> --dry-run --json` to detect the game engine (`godot`, `phaser`, `canvas`, `unity`) and asset folders.
2. **Identify scale & style:** Match the game's logical pixel scale (`16` or `32` px tiles, `320x180` native UI) and choose one of the 15 `GameStyle` IDs (`node bin/ogk.mjs styles --json`), such as `duskward`, `dark-fantasy`, `mossy-dungeon`, `winter-pine`, `handheld-green`, or `retro-arcade`.
3. **Search verified registry:** Run `node bin/ogk.mjs search "<keywords>" --json` or `node bin/ogk.mjs list --category <world|characters|effects|armory|interface|audio> --json`.
4. **Inspect contract & schema:** Run `node bin/ogk.mjs inspect <asset-id> --style <style> --engine <engine> --json` to read valid parameter bounds, sockets, companion sounds, and expected output files.
5. **Plan reproducible recipe:** Declare multi-asset bundles in `gamekit.json` or use `ogk compose <event-id>` for synchronized combat/UI events (e.g., `player-sword-attack`).
6. **Generate deterministically:** Pass an explicit `--seed` so builds reproduce identically across runs (`node bin/ogk.mjs generate <asset-id> --style <style> --seed 8421 --engine <engine> --output <dir> --json`).
7. **Generate audio variation banks:** For repeated events (footsteps, swings, pickups), run `node bin/ogk.mjs variations opensfx:movement/stone-step --count 4 --seed 42 --output <audio-dir> --json`.
8. **Validate buffers & manifests:** Run `node bin/ogk.mjs validate <output-dir> --json` to verify PNG dimensions/alpha, 48 kHz RIFF/WAVE headers & non-clipping levels, and JSON atlases.
9. **Integrate safely:** Connect exported sprite sheets, sockets (`weapon-tip`, `hand-right`), collision matrices, and `.wav` files into the game without overwriting user-authored combat or gameplay logic.
10. **Verify & report:** Run project tests, report every generated file, and save `gamekit.json` so any developer can rebuild with `ogk build gamekit.json`.

## Focused Sub-Skills

- `opengamekit-fx` — Visual effects, sword slashes, projectiles, impacts, and Armory weapons (`openfx:attack/*`, `openfx:astral/*`, `openfx:armory/*`)
- `opengamekit-sfx` — 4-voice 48 kHz retro game audio synthesis and seeded variation banks (`opensfx:*`)
- `opengamekit-tiles` — 47-mask auto-tiling terrain, 5-pass geometry-preserving variations, and solvable procedural levels (`opentile:*`)
- `opengamekit-sprites` — Rigged 2D character & quadruped sprite sheets with animated attachment sockets (`opensprite:*`)
- `opengamekit-ui` — Pixel HUD bars, nine-slice panels, and 36 320×180 game screens (`openfx:hud/*`, `openfx:ui/*`, `openfx:screen/*`)
- `opengamekit-integrate` — Engine adapters (`godot`, `phaser`, `canvas`, `unity`) and post-export asset validation

See `references/natural-language-recipes.md` for end-to-end command mappings.
