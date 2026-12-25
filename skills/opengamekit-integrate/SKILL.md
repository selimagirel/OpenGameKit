---
name: opengamekit-integrate
description: Detect game engines (Godot 4, Phaser 3, HTML5 Canvas, Unity 2D), export native nearest-neighbor descriptors (.tres, Phaser loader, Canvas manifest, Unity PPU settings), compose multi-asset events, and validate generated asset folders.
---

# OpenGameKit Engine Integration & Validation Skill

## Supported Adapters
- **Godot 4 (`--engine godot`):** Emits `SpriteFrames` `.tres` resources, `TileSet` `.tres` definitions, and nearest-neighbor texture coordinates.
- **Phaser 3 (`--engine phaser`):** Emits sprite sheets, `atlas.json`, and `phaser-loader.js` (`preloadOpenGameKit(scene)`).
- **HTML5 Canvas (`--engine canvas`):** Emits `opengamekit.manifest.json` with integer frame rectangles, sockets, collision matrices, and audio cues (`imageSmoothingEnabled = false`).
- **Unity 2D (`--engine unity`):** Emits `*.unity-import.json` with `filterMode: Point`, `compression: None`, and `pixelsPerUnit`.

## Commands
```sh
node bin/ogk.mjs integrate --project . --dry-run --json
node bin/ogk.mjs compose player-sword-attack --style duskward --engine godot --output ./assets/events/sword-attack --json
node bin/ogk.mjs build ./gamekit.json --json
node bin/ogk.mjs validate ./assets --json
```
