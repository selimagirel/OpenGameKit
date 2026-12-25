# Third-Party Notices & Asset Provenance

OpenGameKit keeps software licensing and authored character artwork rights strictly separate.

## 1. Upstream Open-Source Engines (MIT)
- **OpenFX** (`editors/OpenFX-main`) — MIT License © Selim.py
- **OpenSFX** (`editors/OpenSFX-main`) — MIT License © Selim.py
- **OpenSprite** (`editors/OpenSprite-main`) — MIT License © Selim.py
- **OpenTile** (`editors/OpenTile-main`) — MIT License © Selim.py

## 2. Bundled Open-Source Libraries & Fonts
- **fflate** (`editors/OpenFX-main/fflate.js`) — MIT License © Arjun Barrett (`editors/OpenFX-main/fflate-LICENSE`)
- **Lucide Icons** (`editors/OpenFX-main/icons.js`) — ISC License (`editors/OpenFX-main/icons-LICENSE`)
- **Inter Typeface** (`editors/OpenFX-main/inter.woff2`) — SIL Open Font License 1.1 (`editors/OpenFX-main/inter-LICENSE`)
- **PixelFX rig math reference** (`editors/OpenFX-main/rig/`) — MIT License © Patch and Hugo Duprez (`editors/OpenFX-main/rig/LICENSE`)
- **Sprite Fusion Pixel Snapper** (`editors/OpenTile-main/snap/`) — MIT License © Hugo Duprez (`editors/OpenTile-main/snap/LICENSE`)

## 3. Character Artwork Separation
- Procedural OpenGameKit & OpenSprite characters (`opensprite:character/ashen-knight`, `dusk-ranger`, `ember-wraith`, `fox`, `cat`) are generated procedurally in code under the MIT License (`redistributable: true`).
- Supplied reference sheets (`onyx.png`, `heroes.png`, `cycles.png` used by `opensprite:character/onyx`, `sky`, `ruby`) are © Selim.py and marked `redistributable: false` in `@opengamekit/registry` so public starter kits and redistributable bundles use procedural or user-owned artwork by default.
