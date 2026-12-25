import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRng, hashSeed } from './prng.ts';
import { encodePng, decodePng } from './png.ts';
import { PortableCanvas, createPortableCanvas, installDomCanvasShim } from './portable-canvas.ts';
import {
  GAME_STYLES,
  listStyles,
  resolveStyle,
  styleToFxColors,
  styleToTileRamp,
  styleToAudioTweaks,
  importPalette,
  auditStyleCoherence,
  type GameStyle
} from '../../styles/src/index.ts';
import {
  getRegistry,
  resolveAsset,
  searchAssets,
  listCategories,
  getAssetSchema,
  buildCustomizeUrl,
  buildCliCommand,
  buildAgentPrompt,
  type SearchFilter
} from '../../registry/src/index.ts';
import { generateFx, type FxGenerateOptions } from '../../fx/src/index.ts';
import { generateSfx, generateSfxVariations, type SfxGenerateOptions, type SfxVariationOptions } from '../../sfx/src/index.ts';
import {
  generateTileset,
  generateLevel,
  varyImportedTileset,
  type TilesetGenerateOptions,
  type LevelGenerateOptions
} from '../../tiles/src/index.ts';
import { generateSprite, type SpriteGenerateOptions } from '../../sprites/src/index.ts';
import { listCompositions, getComposition } from '../../composer/src/index.ts';
import {
  exportAssets,
  validateAssetDirectory,
  type EngineTarget,
  type GeneratedAssetUnion
} from '../../exporters/src/index.ts';

export interface GameKitConfig {
  style?: string | Partial<GameStyle>;
  seed?: string | number;
  engine?: EngineTarget;
}

export interface GameKitRecipeAsset {
  id: string;
  source: string;
  params?: Record<string, unknown>;
}

export interface GameKitRecipeFile {
  name: string;
  version: number;
  seed?: string | number;
  engine?: EngineTarget;
  style?: string;
  resolution?: [number, number];
  output?: string;
  assets: GameKitRecipeAsset[];
}

export function generateAnyAsset(
  idOrAlias: string,
  params: Record<string, unknown> = {},
  defaults: { style?: string | Partial<GameStyle>; seed?: string | number } = {}
): GeneratedAssetUnion {
  const asset = resolveAsset(idOrAlias);
  if (!asset) throw new Error(`Unknown asset ID or alias: ${idOrAlias}`);
  const style = (params.style as string | undefined) ?? defaults.style;
  const seed = (params.seed as string | number | undefined) ?? defaults.seed ?? 8421;

  if (asset.source === 'openfx') {
    return generateFx({
      preset: asset.id,
      style,
      seed,
      frames: params.frames as number | undefined,
      fps: params.fps as number | undefined,
      resolution: params.resolution as number | undefined,
      scale: params.scale as number | undefined,
      glow: params.glow as number | undefined,
      density: params.density as number | undefined,
      direction: params.direction as 'right' | 'left' | undefined,
      title: params.title as string | undefined
    });
  }
  if (asset.source === 'opensfx') {
    const tweaks: Record<string, number> = {};
    for (const key of ['pitch', 'speed', 'bend', 'attack', 'tail', 'punch', 'width', 'pulse', 'bass', 'noise', 'grain', 'short', 'arp', 'vib', 'warmth', 'echo']) {
      if (typeof params[key] === 'number') tweaks[key] = params[key] as number;
    }
    return generateSfx({
      preset: asset.id,
      style,
      seed,
      tweaks
    });
  }
  if (asset.source === 'opentile') {
    if (asset.type === 'level') {
      return generateLevel({
        mode: asset.slug as LevelGenerateOptions['mode'],
        tileset: params.tileset as string | undefined,
        style,
        seed,
        width: params.width as number | undefined,
        height: params.height as number | undefined,
        tileSize: params.tileSize as 16 | 32 | undefined,
        rooms: params.rooms as number | undefined
      });
    }
    return generateTileset({
      preset: asset.id,
      style,
      seed,
      tileSize: params.tileSize as 16 | 32 | 64 | 128 | undefined,
      skin: params.skin as string | number | undefined,
      pass: params.pass as number | undefined
    });
  }
  return generateSprite({
    character: asset.id,
    style,
    seed,
    animation: params.animation as string | undefined,
    clips: params.clips as string[] | undefined,
    frames: params.frames as number | undefined,
    fps: params.fps as number | undefined,
    size: params.size as number | undefined,
    direction: params.direction as 'right' | 'left' | undefined
  });
}

export function buildFromRecipeFile(recipePath: string, overrideOutput?: string) {
  const absPath = resolve(recipePath);
  const baseDir = dirname(absPath);
  const recipe = JSON.parse(readFileSync(absPath, 'utf8')) as GameKitRecipeFile;
  const style = resolveStyle(recipe.style ?? 'duskward');
  const seed = recipe.seed ?? 8421;
  const engine: EngineTarget = recipe.engine ?? 'canvas';
  const outDir = resolve(baseDir, overrideOutput ?? recipe.output ?? './assets/generated');

  const generated: GeneratedAssetUnion[] = [];
  const lockEntries: Record<string, unknown>[] = [];

  for (const decl of recipe.assets) {
    const itemSeed = (decl.params?.seed as string | number | undefined) ?? `${seed}:${decl.id}`;
    const built = generateAnyAsset(decl.source, decl.params ?? {}, { style, seed: itemSeed });
    generated.push(built);
    lockEntries.push({
      id: decl.id,
      assetId: built.asset.id,
      kind: built.kind,
      style: style.id,
      seed: itemSeed,
      version: built.asset.version
    });
  }

  const exported = exportAssets({
    assets: generated,
    engine,
    output: outDir,
    overwrite: true
  });

  const lockPath = join(outDir, 'gamekit.lock.json');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    lockPath,
    JSON.stringify(
      {
        name: recipe.name,
        recipeVersion: recipe.version,
        opengamekitVersion: '0.1.0',
        engine,
        style: style.id,
        seed,
        assets: lockEntries
      },
      null,
      2
    )
  );

  return {
    recipe: recipe.name,
    style: style.id,
    engine,
    outputDir: outDir,
    assetCount: generated.length,
    files: [...exported.files, lockPath]
  };
}

export function analyzeProjectDirectory(projectDir: string) {
  const abs = resolve(projectDir);
  let detectedEngine: EngineTarget = 'generic';
  const indicators: string[] = [];

  if (existsSync(join(abs, 'project.godot'))) {
    detectedEngine = 'godot';
    indicators.push('project.godot');
  } else if (existsSync(join(abs, 'ProjectSettings/ProjectVersion.txt'))) {
    detectedEngine = 'unity';
    indicators.push('ProjectSettings/ProjectVersion.txt');
  } else if (existsSync(join(abs, 'package.json'))) {
    try {
      const pkg = JSON.parse(readFileSync(join(abs, 'package.json'), 'utf8'));
      const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
      if (deps.phaser) {
        detectedEngine = 'phaser';
        indicators.push('package.json (phaser)');
      } else {
        detectedEngine = 'canvas';
        indicators.push('package.json (web/canvas)');
      }
    } catch {
      detectedEngine = 'canvas';
    }
  } else if (existsSync(join(abs, 'index.html'))) {
    detectedEngine = 'canvas';
    indicators.push('index.html');
  }

  const candidateDirs = ['assets', 'public/assets', 'res', 'Assets/Sprites', 'src/assets'];
  const assetDirs = candidateDirs.filter((d) => existsSync(join(abs, d)));

  return {
    projectDir: abs,
    engine: detectedEngine,
    indicators,
    assetFolders: assetDirs.length ? assetDirs : ['assets/generated'],
    recommendedStyle: 'duskward'
  };
}

export async function createGameKit(config: GameKitConfig = {}) {
  const defaultStyle = resolveStyle(config.style ?? 'duskward');
  const defaultSeed = config.seed ?? 8421;
  const defaultEngine: EngineTarget = config.engine ?? 'canvas';

  return {
    style: defaultStyle,
    seed: defaultSeed,
    engine: defaultEngine,
    async search(filter: string | SearchFilter) {
      return searchAssets(filter);
    },
    async inspect(idOrAlias: string) {
      const asset = resolveAsset(idOrAlias);
      if (!asset) throw new Error(`Unknown asset: ${idOrAlias}`);
      return {
        ...asset,
        schema: getAssetSchema(asset.id),
        customizeUrl: buildCustomizeUrl(asset.id, { style: defaultStyle, seed: defaultSeed }),
        cliCommand: buildCliCommand(asset.id, { style: defaultStyle, seed: defaultSeed, engine: defaultEngine }),
        agentPrompt: buildAgentPrompt(asset.id, { style: defaultStyle, seed: defaultSeed, engine: defaultEngine })
      };
    },
    styles: {
      list: listStyles,
      resolve: resolveStyle,
      audit: auditStyleCoherence,
      importPalette
    },
    fx: {
      async generate(opts: FxGenerateOptions) {
        return generateFx({ style: defaultStyle, seed: defaultSeed, ...opts });
      }
    },
    sfx: {
      async generate(opts: SfxGenerateOptions) {
        return generateSfx({ style: defaultStyle, seed: defaultSeed, ...opts });
      },
      async variations(opts: SfxVariationOptions) {
        return generateSfxVariations({ style: defaultStyle, seed: defaultSeed, ...opts });
      }
    },
    tiles: {
      async generate(opts: TilesetGenerateOptions = {}) {
        return generateTileset({ style: defaultStyle, seed: defaultSeed, ...opts });
      },
      async generateLevel(opts: LevelGenerateOptions = {}) {
        return generateLevel({ style: defaultStyle, seed: defaultSeed, ...opts });
      },
      varyImported: varyImportedTileset
    },
    sprites: {
      async generate(opts: SpriteGenerateOptions) {
        return generateSprite({ style: defaultStyle, seed: defaultSeed, ...opts });
      }
    },
    composer: {
      list: listCompositions,
      get: getComposition
    },
    async export(opts: { assets: GeneratedAssetUnion[]; engine?: EngineTarget; output: string; createZip?: boolean }) {
      return exportAssets({
        assets: opts.assets,
        engine: opts.engine ?? defaultEngine,
        output: opts.output,
        createZip: opts.createZip
      });
    },
    async build(recipePath: string, outputDir?: string) {
      return buildFromRecipeFile(recipePath, outputDir);
    },
    async validate(dir: string) {
      return validateAssetDirectory(dir);
    },
    analyzeProject: analyzeProjectDirectory
  };
}

export {
  createRng,
  hashSeed,
  encodePng,
  decodePng,
  PortableCanvas,
  createPortableCanvas,
  installDomCanvasShim,
  GAME_STYLES,
  listStyles,
  resolveStyle,
  styleToFxColors,
  styleToTileRamp,
  styleToAudioTweaks,
  importPalette,
  auditStyleCoherence,
  getRegistry,
  resolveAsset,
  searchAssets,
  listCategories,
  getAssetSchema,
  buildCustomizeUrl,
  buildCliCommand,
  buildAgentPrompt,
  generateFx,
  generateSfx,
  generateSfxVariations,
  generateTileset,
  generateLevel,
  varyImportedTileset,
  generateSprite,
  listCompositions,
  getComposition,
  exportAssets,
  validateAssetDirectory
};

export type {
  GameStyle,
  EngineTarget,
  GeneratedAssetUnion,
  SearchFilter
};
export type { AssetCategory, AssetSource, AssetDefinition } from '../../registry/src/index.ts';
