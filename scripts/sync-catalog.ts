import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { installDomCanvasShim } from '../packages/core/src/portable-canvas.ts';

installDomCanvasShim();

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const fxMod = await import('../editors/OpenFX-main/effects.js');
  const { firstPanel } = await import('../editors/OpenFX-main/panels.js');
  const { firstScreen } = await import('../editors/OpenFX-main/screens.js');
  const { firstGun } = await import('../editors/OpenFX-main/guns.js');

  const scoresPath = join(rootDir, 'editors/OpenSFX-main/skills/opensfx/scripts/scores.json');
  const enginePath = join(rootDir, 'editors/OpenSFX-main/skills/opensfx/scripts/engine.js');
  const scores = JSON.parse(readFileSync(scoresPath, 'utf8')) as [string, string, unknown][];
  const engineCode = readFileSync(enginePath, 'utf8');
  const sfxEngine = vm.runInNewContext(
    `${engineCode}\n;({defaults, fields, render, score, arrange, SR})`,
    { TextEncoder }
  );

  const tileArt = await import('../editors/OpenTile-main/art.ts');
  const tileWorld = await import('../editors/OpenTile-main/world.ts');

  const fxEntries = fxMod.library.map((item: { name: string; type: string; colors: string[]; peak: number }, index: number) => {
    let subCategory = 'astral';
    let category = 'effects';
    let type = 'animation';
    let resolution: [number, number] = [128, 128];
    let frames = 24;
    let fps = 24;

    if (index >= 0 && index < 10) {
      subCategory = 'astral';
      category = 'effects';
      frames = 28;
      fps = 24;
    } else if (index >= 10 && index < 20) {
      subCategory = 'attack';
      category = 'effects';
      frames = 24;
      fps = 24;
    } else if (index >= 20 && index < 42) {
      subCategory = 'ui';
      category = 'interface';
      frames = 24;
      fps = 24;
    } else if (index >= 42 && index < 63) {
      subCategory = 'hud';
      category = 'interface';
      type = 'ui-component';
      frames = 16;
      fps = 18;
    } else if (index >= 63 && index < firstPanel) {
      subCategory = 'armory';
      category = 'armory';
      type = 'sprite';
      resolution = [64, 64];
      frames = 16;
      fps = 18;
    } else if (index >= firstPanel && index < firstScreen) {
      subCategory = 'panel';
      category = 'interface';
      type = 'ui-component';
      resolution = [320, 180];
      frames = index === 81 ? 1 : 12;
      fps = 12;
    } else if (index >= firstScreen && index < firstGun) {
      subCategory = 'screen';
      category = 'interface';
      type = 'screen';
      resolution = [320, 180];
      frames = 12;
      fps = 12;
    } else if (index >= firstGun) {
      subCategory = 'armory';
      category = 'armory';
      type = 'animation';
      resolution = [160, 64];
      frames = 18;
      fps = 24;
    }

    return {
      index,
      name: item.name,
      roleType: item.type,
      colors: item.colors,
      peak: item.peak,
      category,
      subCategory,
      type,
      resolution,
      frames,
      fps
    };
  });

  const sfxEntries = scores.map(([group, name, notes], index) => {
    const samples: Float32Array = sfxEngine.render(
      sfxEngine.score(sfxEngine.arrange(name, notes)),
      sfxEngine.defaults
    );
    const duration = Number((samples.length / sfxEngine.SR).toFixed(3));
    const peaks = Array(32).fill(0);
    for (let i = 0; i < samples.length; i++) {
      const bin = Math.min(31, Math.floor((i * 32) / samples.length));
      const amp = Math.round(Math.abs(samples[i]) * 100);
      if (amp > peaks[bin]) peaks[bin] = amp;
    }
    return {
      index,
      group,
      name,
      duration,
      peaks
    };
  });

  const tileThemes = tileArt.themes.map((name: string, index: number) => ({
    index,
    name,
    pattern: tileArt.patterns[index] ?? tileArt.patterns[0],
    paletteName: tileArt.palettes[index] ?? tileArt.palettes[0],
    colors: tileArt.ramps[index] ?? tileArt.ramps[0]
  }));

  const tileModes = tileWorld.modes as string[];
  const tileSkins = tileArt.skins as string[];

  const outPath = join(rootDir, 'packages/registry/src/catalog-data.ts');
  mkdirSync(dirname(outPath), { recursive: true });
  const content = `// Auto-generated from verified upstream OpenFX, OpenSFX, OpenTile, and OpenSprite sources.
// Run \`node scripts/sync-catalog.ts\` to refresh.

export interface RawFxEntry {
  index: number;
  name: string;
  roleType: string;
  colors: string[];
  peak: number;
  category: 'effects' | 'armory' | 'interface';
  subCategory: 'astral' | 'attack' | 'ui' | 'hud' | 'armory' | 'panel' | 'screen';
  type: 'animation' | 'sprite' | 'ui-component' | 'screen';
  resolution: [number, number];
  frames: number;
  fps: number;
}

export interface RawSfxEntry {
  index: number;
  group: string;
  name: string;
  duration: number;
  peaks: number[];
}

export interface RawTileTheme {
  index: number;
  name: string;
  pattern: string;
  paletteName: string;
  colors: string[];
}

export const RAW_FX_ENTRIES: RawFxEntry[] = ${JSON.stringify(fxEntries, null, 2)};

export const RAW_SFX_ENTRIES: RawSfxEntry[] = ${JSON.stringify(sfxEntries, null, 2)};

export const RAW_TILE_THEMES: RawTileTheme[] = ${JSON.stringify(tileThemes, null, 2)};

export const RAW_TILE_SKINS: string[] = ${JSON.stringify(tileSkins)};

export const RAW_TILE_MODES: string[] = ${JSON.stringify(tileModes)};
`;

  writeFileSync(outPath, content);
  console.log(`Synced ${fxEntries.length} OpenFX presets, ${sfxEntries.length} OpenSFX cues, ${tileThemes.length} OpenTile themes.`);
}

main();
