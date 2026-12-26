import { tilesetImageName } from './filenames.ts';
import { installDomCanvasShim, PortableCanvas } from '../../core/src/portable-canvas.ts';
import { decodePng, encodePng } from '../../core/src/png.ts';
import { resolveStyle, styleToTileRamp, type GameStyle } from '../../styles/src/index.ts';
import { resolveAsset, type AssetDefinition } from '../../registry/src/index.ts';

installDomCanvasShim();

import { atlas, masks, extra, props, ramps, skins, rng as tileRng } from '../../../editors/OpenTile-main/art.ts';
import { fromPixels, mutate, options, palette as tilePalette, renderTile, Role, sheetTones } from '../../../editors/OpenTile-main/variation.ts';
import { defaults as worldDefaults, generate as generateWorld, solve, entities, layers as worldLayers, modes as worldModes } from '../../../editors/OpenTile-main/world.ts';
import { scene as renderWorldScene, tile as pickTileIndex } from '../../../editors/OpenTile-main/render.ts';

export interface TilesetGenerateOptions {
  preset?: string;
  style?: string | Partial<GameStyle>;
  tileSize?: 16 | 32 | 64 | 128;
  skin?: string | number;
  pass?: number;
  seed?: string | number;
  dither?: boolean;
  texture?: number;
}

export interface GeneratedTilesetAsset {
  kind: 'tileset';
  asset: AssetDefinition;
  styleId: string;
  seed: string;
  tileSize: number;
  columns: number;
  tileCount: number;
  tilesPng: Uint8Array;
  previewPng: Uint8Array;
  emissivePng: Uint8Array;
  propsPng: Uint8Array;
  godotTres: string;
  recipe: Record<string, unknown>;
}

function buildTileParams(themeIndex: number, opts: TilesetGenerateOptions, style: GameStyle, useStyleColors: boolean) {
  const skinIdx =
    typeof opts.skin === 'number'
      ? opts.skin
      : typeof opts.skin === 'string'
        ? Math.max(0, skins.findIndex((s: string) => s.toLowerCase() === opts.skin!.toString().toLowerCase()))
        : 0;
  const tileSize = opts.tileSize ?? style.tileSize ?? 32;
  const hex = useStyleColors ? styleToTileRamp(style) : ramps[themeIndex] ?? ramps[0];
  return {
    ...worldDefaults,
    engine: true,
    pass: opts.pass ?? 5,
    size: tileSize,
    theme: themeIndex,
    pattern: themeIndex,
    hex,
    skin: skinIdx,
    rules: skins.map((_: string, i: number) => i),
    names: skins,
    dither: opts.dither ?? style.dithering !== 'none',
    texture: opts.texture ?? Math.round(style.textureDensity * 100),
    outline: style.outline === 'none' ? 'None' : style.outline === 'light' ? 'Light' : 'Dark',
    seed: String(opts.seed ?? `Foundry-0${themeIndex + 1}`),
    alpha: [0, 65, 100, 100, 100, 0, 100, 40]
  };
}

export function generateTileset(opts: TilesetGenerateOptions = {}): GeneratedTilesetAsset {
  const asset = resolveAsset(opts.preset ? (opts.preset.includes(':') ? opts.preset : `opentile:terrain/${opts.preset}`) : 'opentile:terrain/moss-cavern')!;
  if (!asset || asset.source !== 'opentile') {
    throw new Error(`Unknown OpenTile preset: ${opts.preset}`);
  }
  const style = resolveStyle(opts.style);
  const isOneBitPreset = asset.slug === 'one-bit-crypt';
  const effectiveStyle = isOneBitPreset && !opts.style ? resolveStyle('one-bit') : style;
  const themeIndex = isOneBitPreset ? 2 : asset.sourceIndex >= 100 ? (asset.sourceIndex - 100) % 7 : asset.sourceIndex;
  const p = buildTileParams(themeIndex, { ...opts, tileSize: opts.tileSize ?? 16 }, effectiveStyle, Boolean(opts.style || isOneBitPreset));

  const built = atlas(p, p.skin);
  const tilesCanvas = built.g.canvas as unknown as PortableCanvas;
  const emissiveCanvas = built.e.canvas as unknown as PortableCanvas;
  const n = p.size;

  // Render a clean, centered 18x11 auto-tiled mini-world showcase vignette for gallery previews
  const previewW = 18;
  const previewH = 11;
  const isStrictOneBit = effectiveStyle.id === 'one-bit';
  const previewAlpha = [0, isStrictOneBit ? 0 : 65, 100, 100, 0, 0, 0, 0];
  const previewMapParams = { ...p, w: previewW, h: previewH, mode: 0, rooms: 4, pits: 30, branches: 55, alpha: previewAlpha };
  const previewLayers = generateWorld(previewMapParams);
  const previewCanvas = new PortableCanvas(previewW * n, previewH * n);
  const pvCtx = previewCanvas.getContext('2d')!;
  pvCtx.fillStyle = effectiveStyle.palette.ink;
  pvCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
  renderWorldScene(pvCtx, previewMapParams, previewLayers, built, built, [], 0, 0);

  const propsCanvas = new PortableCanvas(n * 15, n);
  const pCtx = propsCanvas.getContext('2d')!;
  for (let j = 0; j < 15; j++) {
    const id = built.base + built.A + j;
    pCtx.drawImage(
      tilesCanvas,
      (id % built.cols) * n,
      Math.floor(id / built.cols) * n,
      n,
      n,
      j * n,
      0,
      n,
      n
    );
  }

  const godotTres = [
    `[gd_resource type="TileSet" load_steps=3 format=3]`,
    `[ext_resource type="Texture2D" path="${tilesetImageName(asset.slug)}" id="1"]`,
    `[sub_resource type="TileSetAtlasSource" id="Atlas"]`,
    `texture = ExtResource("1")`,
    `texture_region_size = Vector2i(${n}, ${n})`,
    ...Array.from({ length: built.count }, (_, i) => `${i % built.cols}:${Math.floor(i / built.cols)}/0 = 0`),
    `[resource]`,
    `tile_size = Vector2i(${n}, ${n})`,
    `sources/0 = SubResource("Atlas")`
  ].join('\n');

  return {
    kind: 'tileset',
    asset,
    styleId: effectiveStyle.id,
    seed: p.seed,
    tileSize: n,
    columns: built.cols,
    tileCount: built.count,
    tilesPng: tilesCanvas.toPngBytes(),
    previewPng: previewCanvas.toPngBytes(),
    emissivePng: emissiveCanvas.toPngBytes(),
    propsPng: propsCanvas.toPngBytes(),
    godotTres,
    recipe: {
      generator: '@opengamekit/tiles',
      version: '0.1.0',
      assetId: asset.id,
      style: effectiveStyle.id,
      seed: p.seed,
      tileSize: n,
      skin: skins[p.skin],
      pass: p.pass,
      masks: masks.length,
      extra,
      props
    }
  };
}

export interface VaryImportedSheetOptions {
  pngBytes: Uint8Array;
  tileSize: 16 | 32 | 64 | 128;
  style?: string | Partial<GameStyle>;
  skin?: number;
  pass?: number;
  seed?: string | number;
}

export function varyImportedTileset(opts: VaryImportedSheetOptions) {
  const decoded = decodePng(opts.pngBytes);
  const n = opts.tileSize;
  if (decoded.width % n !== 0 || decoded.height % n !== 0) {
    throw new Error(`Sheet (${decoded.width}x${decoded.height}) is not divisible by tileSize ${n}`);
  }
  const style = resolveStyle(opts.style);
  const cols = decoded.width / n;
  const rows = decoded.height / n;
  const ramp = styleToTileRamp(style);
  const p = { ...worldDefaults, engine: true, size: n, pass: opts.pass ?? 5, skin: opts.skin ?? 1, hex: ramp };
  const mutOpts = { ...options(p), pass: opts.pass ?? 5, protect: true };
  const pal = tilePalette(p.skin, ramp);
  const tones = sheetTones(decoded.data, decoded.width);

  const outCanvas = new PortableCanvas(decoded.width, decoded.height);
  const emCanvas = new PortableCanvas(decoded.width, decoded.height);
  const outCtx = outCanvas.getContext('2d')!;
  const emCtx = emCanvas.getContext('2d')!;

  const srcCanvas = new PortableCanvas(decoded.width, decoded.height);
  srcCanvas.data.set(decoded.data);
  const srcCtx = srcCanvas.getContext('2d')!;

  let preservedSilhouettes = 0;
  for (let i = 0; i < cols * rows; i++) {
    const x = (i % cols) * n;
    const y = Math.floor(i / cols) * n;
    const cell = srcCtx.getImageData(x, y, n, n).data;
    const base = fromPixels(cell, n, tones);
    const varied = mutate(base, mutOpts, tileRng(`${opts.seed ?? 8421}:tile:${i}`));
    for (let k = 0; k < n * n; k++) {
      if (base.roleMask[k] === Role.Empty || base.roleMask[k] === Role.Outline) {
        if (varied.roleMask[k] === base.roleMask[k]) preservedSilhouettes++;
      }
    }
    renderTile(outCtx, emCtx, x, y, varied, pal, cell, false);
  }

  return {
    width: decoded.width,
    height: decoded.height,
    tileSize: n,
    tileCount: cols * rows,
    preservedSilhouettes,
    variedPng: encodePng(outCanvas.width, outCanvas.height, outCanvas.data),
    emissivePng: encodePng(emCanvas.width, emCanvas.height, emCanvas.data)
  };
}

export interface LevelGenerateOptions {
  mode?: 'platformer' | 'bsp-dungeon' | 'cellular-caves' | 'random-walk' | 'town-grid' | number;
  tileset?: string;
  style?: string | Partial<GameStyle>;
  width?: number;
  height?: number;
  tileSize?: 16 | 32;
  rooms?: number;
  seed?: string | number;
}

export interface GeneratedLevelAsset {
  kind: 'level';
  asset: AssetDefinition;
  styleId: string;
  seed: string;
  modeName: string;
  width: number;
  height: number;
  tileSize: number;
  solvable: boolean;
  tilesPng: Uint8Array;
  levelPng: Uint8Array;
  collision: number[][];
  objects: { id: number; name: string; x: number; y: number; tileX: number; tileY: number }[];
  tiledTmj: Record<string, unknown>;
  levelJson: Record<string, unknown>;
}

export function generateLevel(opts: LevelGenerateOptions = {}): GeneratedLevelAsset {
  const modeMap: Record<string, number> = {
    platformer: 0,
    'bsp-dungeon': 1,
    'cellular-caves': 2,
    'random-walk': 3,
    'town-grid': 4
  };
  const modeIndex =
    typeof opts.mode === 'number'
      ? opts.mode
      : modeMap[(opts.mode ?? 'platformer').toLowerCase()] ?? 0;

  const modeSlug = ['platformer', 'bsp-dungeon', 'cellular-caves', 'random-walk', 'town-grid'][modeIndex] ?? 'platformer';
  const asset = resolveAsset(`opentile:level/${modeSlug}`)!;
  const tilesetAsset = resolveAsset(opts.tileset ? (opts.tileset.includes(':') ? opts.tileset : `opentile:terrain/${opts.tileset}`) : 'opentile:terrain/moss-cavern')!;
  const themeIndex = tilesetAsset.sourceIndex >= 100 ? 1 : tilesetAsset.sourceIndex;
  const style = resolveStyle(opts.style);

  const tileSize = opts.tileSize ?? 16;
  const w = Math.max(16, Math.min(100, opts.width ?? 36));
  const h = Math.max(12, Math.min(60, opts.height ?? 18));
  const isStrictOneBit = style.id === 'one-bit';
  const p = {
    ...buildTileParams(themeIndex, { tileSize, seed: opts.seed ?? 'AshenKeep-01' }, style, Boolean(opts.style)),
    mode: modeIndex,
    w,
    h,
    rooms: opts.rooms ?? 7,
    alpha: [0, isStrictOneBit ? 0 : 65, 100, 100, 0, 0, 0, 0]
  };

  const T = atlas(p, p.skin);
  const L = generateWorld(p);
  const solvable = Boolean(solve(p, L));

  const levelCanvas = new PortableCanvas(w * tileSize, h * tileSize);
  const lvCtx = levelCanvas.getContext('2d')!;
  lvCtx.fillStyle = style.palette.ink;
  lvCtx.fillRect(0, 0, levelCanvas.width, levelCanvas.height);
  renderWorldScene(lvCtx, p, L, T, T, [], 0, 0);

  const matrix = (arr: number[]) => Array.from({ length: h }, (_, y) => arr.slice(y * w, (y + 1) * w));
  const objects = L[6].flatMap((v: number, i: number) =>
    v
      ? [
          {
            id: i + 1,
            name: entities[v - 1],
            x: (i % w) * tileSize,
            y: Math.floor(i / w) * tileSize,
            tileX: i % w,
            tileY: Math.floor(i / w)
          }
        ]
      : []
  );

  const maps = [1, 2, 3].map((j) => ({
    id: j,
    name: worldLayers[j],
    type: 'tilelayer',
    width: w,
    height: h,
    x: 0,
    y: 0,
    visible: true,
    opacity: j === 1 ? 0.65 : 1,
    data: L[j].map((_: number, i: number) => pickTileIndex(p, L, i, j, T) + 1)
  }));

  const tilesCanvas = T.g.canvas as unknown as PortableCanvas;
  const tiledTmj = {
    type: 'map',
    version: '1.10',
    orientation: 'orthogonal',
    renderorder: 'right-down',
    width: w,
    height: h,
    tilewidth: tileSize,
    tileheight: tileSize,
    tilesets: [
      {
        firstgid: 1,
        image: 'tiles.png',
        name: tilesetAsset.name,
        tilewidth: tileSize,
        tileheight: tileSize,
        tilecount: T.count,
        columns: T.cols,
        imagewidth: tilesCanvas.width,
        imageheight: tilesCanvas.height
      }
    ],
    layers: [...maps, { id: 4, type: 'objectgroup', name: 'Markers', objects, visible: true, opacity: 1 }]
  };

  const collision = matrix(L[5]);
  const levelJson = {
    assetId: asset.id,
    tilesetId: tilesetAsset.id,
    style: style.id,
    seed: p.seed,
    mode: worldModes[modeIndex],
    solvable,
    width: w,
    height: h,
    tileSize,
    columns: T.cols,
    collision,
    objects,
    layers: maps.map((m) => ({ name: m.name, data: matrix(m.data) }))
  };

  return {
    kind: 'level',
    asset,
    styleId: style.id,
    seed: p.seed,
    modeName: worldModes[modeIndex],
    width: w,
    height: h,
    tileSize,
    solvable,
    tilesPng: tilesCanvas.toPngBytes(),
    levelPng: levelCanvas.toPngBytes(),
    collision,
    objects,
    tiledTmj,
    levelJson
  };
}
