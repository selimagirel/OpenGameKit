# Contributing to OpenGameKit

1. Keep `OpenFX`, `OpenSFX`, `OpenSprite`, and `OpenTile` independently usable.
2. Ensure every new generator is deterministic given identical `(assetId, style, seed, parameters)`.
3. Maintain true pixel-art craft: integer coordinates, 1 px crisp outlines, compact palette ramps, nearest-neighbor scaling (`imageSmoothingEnabled = false`), and zero unintentional anti-aliasing.
4. Run `npm test` and `node bin/ogk.mjs doctor` before submitting changes.
