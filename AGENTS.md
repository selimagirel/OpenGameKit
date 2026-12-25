# Agent Instructions for OpenGameKit (`AGENTS.md`)

When operating inside this repository or integrating assets into a user's game:

1. **Prefer CLI & SDK over UI automation:** Run `node bin/ogk.mjs ... --json` or import `@opengamekit/core`. Never click browser canvases to export files.
2. **Preserve upstream editors:** Do not destructively edit `editors/OpenFX-main`, `editors/OpenSFX-main`, `editors/OpenSprite-main`, or `editors/OpenTile-main`.
3. **Determinism required:** Always pass `--seed` (or record seeds in `gamekit.json`). Never rely on unseeded randomness for exported files.
4. **Validate outputs:** Run `node bin/ogk.mjs validate <output-dir> --json` after generating assets to verify PNG dimensions, transparency, 48 kHz WAV headers, non-clipping audio, and JSON manifests.
5. **Respect licensing flags:** Check `license.redistributable` via `node bin/ogk.mjs inspect <asset-id> --json` before bundling character sprites into public templates.
