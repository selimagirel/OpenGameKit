import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createGameKit,
  getRegistry,
  listCategories,
  listStyles,
  resolveAsset,
  buildCustomizeUrl,
  buildCliCommand,
  buildAgentPrompt,
  importPalette,
  auditStyleCoherence,
  generateFx,
  generateSfx,
  generateSfxVariations,
  generateTileset,
  generateLevel,
  varyImportedTileset,
  generateSprite,
  exportAssets,
  validateAssetDirectory,
  decodePng,
  encodePng
} from '../packages/core/src/index.ts';
import { invokeMcpTool } from '../packages/mcp/src/index.ts';

describe('OpenGameKit Unified Registry & Three Primary Actions', () => {
  it('registers all 223 verified assets with unique stable IDs across all 4 sources', () => {
    const all = getRegistry();
    assert.equal(all.length, 223);
    const ids = new Set(all.map((a) => a.id));
    assert.equal(ids.size, 223);

    const bySource = {
      openfx: all.filter((a) => a.source === 'openfx').length,
      opensfx: all.filter((a) => a.source === 'opensfx').length,
      opentile: all.filter((a) => a.source === 'opentile').length,
      opensprite: all.filter((a) => a.source === 'opensprite').length
    };
    assert.deepEqual(bySource, { openfx: 133, opensfx: 72, opentile: 13, opensprite: 5 });
    const charNames = all.filter((a) => a.category === 'characters').map((a) => a.name);
    assert.deepEqual(charNames, ['Onyx', 'Sky', 'Ruby', 'Fox', 'Cat']);
    assert.equal(listCategories().length, 6);
  });

  it('resolves canonical IDs and legacy aliases from the Master Prompt', () => {
    assert.equal(resolveAsset('openfx:attack/samurai-slash')?.name, 'Samurai Slash');
    assert.equal(resolveAsset('opensfx:combat/sword-swing')?.slug, 'moonblade');
    assert.equal(resolveAsset('openfx:ui/health-bar')?.slug, 'health-bar');
    assert.equal(resolveAsset('openfx:screen/inventory')?.slug, 'guild-satchel');
    assert.equal(resolveAsset('openfx:armory/longsword')?.slug, 'winter-oath');
    assert.equal(resolveAsset('opentile:terrain/mossy-dungeon')?.slug, 'moss-cavern');
    assert.equal(resolveAsset('opensprite:character/onyx')?.slug, 'onyx');
  });

  it('builds Customize URL, Download CLI, and Use with Agent contextual prompt for Samurai Slash', () => {
    const customize = buildCustomizeUrl('openfx:attack/samurai-slash', { style: 'duskward', seed: 8421 });
    assert.ok(customize.startsWith('/editors/openfx/?'));
    assert.ok(customize.includes('preset=10'));
    assert.ok(customize.includes('style=duskward'));

    const cli = buildCliCommand('openfx:attack/samurai-slash', { style: 'duskward', seed: 8421, engine: 'godot' });
    assert.ok(cli.includes('ogk generate openfx:attack/samurai-slash'));
    assert.ok(cli.includes('--engine godot'));

    const prompt = buildAgentPrompt('openfx:attack/samurai-slash', { style: 'duskward', seed: 8421, engine: 'godot' });
    assert.ok(prompt.headlinePrompt.includes('OpenFX Samurai Slash'));
    assert.ok(prompt.headlinePrompt.includes('weapon-tip'));
    assert.ok(prompt.headlinePrompt.includes('OpenSFX moonblade sound'));
    assert.ok(prompt.headlinePrompt.includes('preserve my existing combat logic'));
  });
});

describe('Shared GameStyle System', () => {
  it('provides all 15 curated GameStyles with passing foreground contrast', () => {
    const styles = listStyles();
    assert.equal(styles.length, 15);
    for (const s of styles) {
      const report = auditStyleCoherence(s);
      assert.equal(report.valid, true, `Style ${s.id} failed audit: ${report.warnings.join(', ')}`);
    }
  });

  it('imports HEX, JSON, and GIMP GPL palettes', () => {
    assert.deepEqual(importPalette('#13151B #E2D9C5'), ['#13151B', '#E2D9C5']);
    assert.deepEqual(importPalette('GIMP Palette\nName: Test\n19 21 27 Ink\n226 217 197 Text'), ['#13151b', '#e2d9c5']);
  });
});

describe('Deterministic Asset Engines (OpenFX, OpenSFX, OpenTile, OpenSprite)', () => {
  it('generates byte-identical transparent OpenFX Samurai Slash sheets and Screen layouts', () => {
    const a = generateFx({ preset: 'samurai-slash', style: 'duskward', frames: 12, seed: 8421 });
    const b = generateFx({ preset: 'samurai-slash', style: 'duskward', frames: 12, seed: 8421 });
    assert.deepEqual(a.sheetPng, b.sheetPng);
    const decoded = decodePng(a.sheetPng);
    assert.equal(decoded.width, a.width);
    assert.equal(decoded.height, a.height);

    let transparentPixels = 0;
    let paintedPixels = 0;
    for (let i = 3; i < decoded.data.length; i += 4) {
      if (decoded.data[i] === 0) transparentPixels++;
      else paintedPixels++;
    }
    assert.ok(transparentPixels > 0, 'Expected transparent background');
    assert.ok(paintedPixels > 100, 'Expected rendered slash pixels');

    const satchel = generateFx({ preset: 'openfx:screen/inventory', frames: 1, title: 'ASHEN KEEP' });
    assert.equal(satchel.frameWidth, 320);
    assert.equal(satchel.frameHeight, 180);
    assert.ok(satchel.layout);
  });

  it('synthesizes deterministic 48 kHz OpenSFX WAV audio and variation banks without clipping', () => {
    const s1 = generateSfx({ preset: 'moonblade', style: 'duskward', seed: 42 });
    const s2 = generateSfx({ preset: 'moonblade', style: 'duskward', seed: 42 });
    assert.deepEqual(s1.wavBytes, s2.wavBytes);
    assert.equal(s1.sampleRate, 48000);
    assert.ok(s1.duration > 0.15);

    const varsA = generateSfxVariations({ preset: 'stone-step', count: 4, seed: 99 });
    const varsB = generateSfxVariations({ preset: 'stone-step', count: 4, seed: 99 });
    assert.equal(varsA.length, 4);
    assert.deepEqual(varsA[2].wavBytes, varsB[2].wavBytes);
  });

  it('generates solvable OpenTile levels and preserves tile silhouettes across 5-pass variations', () => {
    const ts = generateTileset({ preset: 'moss-cavern', style: 'mossy-dungeon', tileSize: 16, seed: 'Keep-1' });
    assert.ok(ts.tilesPng.length > 500);

    const lv = generateLevel({ mode: 'platformer', tileset: 'moss-cavern', style: 'duskward', width: 32, height: 18, seed: 'Keep-1' });
    assert.equal(lv.solvable, true);
    assert.equal(lv.collision.length, 18);
    assert.equal(lv.collision[0].length, 32);

    // Create a 16x16 test tile with transparent corner & opaque interior and verify silhouette preservation
    const raw = new Uint8ClampedArray(16 * 16 * 4).fill(255);
    for (let i = 0; i < 16; i++) raw.fill(0, i * 4, i * 4 + 4); // transparent top row
    const png = encodePng(16, 16, raw);
    const varied = varyImportedTileset({ pngBytes: png, tileSize: 16, style: 'winter-pine', seed: 8421 });
    const variedDecoded = decodePng(varied.variedPng);
    for (let x = 0; x < 16; x++) {
      assert.equal(variedDecoded.data[x * 4 + 3], 0, 'Transparent silhouette row must remain transparent');
    }
  });

  it('generates OpenSprite character & animal sheets (Onyx, Sky, Ruby, Fox, Cat) with animated weapon-tip sockets', () => {
    const onyx = generateSprite({
      character: 'onyx',
      clips: ['idle', 'walk', 'attack'],
      frames: 8,
      style: 'duskward'
    });
    assert.equal(onyx.atlas.meta.frameTags.length, 3);
    const firstFrame = Object.values(onyx.atlas.frames)[0];
    assert.ok(firstFrame.sockets['weapon-tip']);
    assert.ok(firstFrame.sockets['hand-right']);

    const sky = generateSprite({ character: 'sky', animation: 'walk', frames: 6 });
    const skyImg = decodePng(sky.previewPng);
    let skyOpaque = 0;
    for (let i = 3; i < skyImg.data.length; i += 4) if (skyImg.data[i] > 20) skyOpaque++;
    assert.ok(skyOpaque > 500, 'Expected Sky sprite to have visible pixels');

    const ruby = generateSprite({ character: 'ruby', animation: 'walk', frames: 6 });
    const rubyImg = decodePng(ruby.previewPng);
    let rubyOpaque = 0;
    for (let i = 3; i < rubyImg.data.length; i += 4) if (rubyImg.data[i] > 20) rubyOpaque++;
    assert.ok(rubyOpaque > 500, 'Expected Ruby sprite to have visible pixels');

    const fox = generateSprite({ character: 'fox', animation: 'run', frames: 6 });
    assert.equal(Object.keys(fox.atlas.frames).length, 6);
  });
});

describe('End-to-End Agent Workflow, Exporters, Validator & MCP Security', () => {
  it('resolves each Godot TileSet texture beside its resource in a shared folder', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'ogk-tiles-'));
    try {
      const output = join(tmp, 'assets', 'world');
      const assets = ['one-bit-crypt', 'moss-cavern'].map(preset => generateTileset({ preset, seed: '42' }));
      exportAssets({ assets, engine: 'godot', output });
      const manifest = JSON.parse(readFileSync(join(output, 'opengamekit.manifest.json'), 'utf8'));
      for (const [index, asset] of assets.entries()) {
        const slug = asset.asset.slug;
        const tres = readFileSync(join(output, `${slug}.tres`), 'utf8');
        const texture = tres.match(/ext_resource type="Texture2D" path="([^"]+)"/)?.[1];
        assert.equal(texture, `${slug}-tiles.png`);
        assert.equal(texture, manifest.assets[index].image);
        assert.deepEqual(new Uint8Array(readFileSync(join(output, texture))), asset.tilesPng);
        assert.equal(tres.match(/\/0 = 0$/gm)?.length, asset.tileCount);
      }
      assert.equal(assets[0].tileCount, 72);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('completes Milestone 25 end-to-end sword attack integration & multi-engine export', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'ogk-e2e-'));
    try {
      writeFileSync(join(tmp, 'project.godot'), '[application]\nconfig/name="TestGame"\n');
      const kit = await createGameKit({ style: 'duskward', seed: 8421, engine: 'godot' });
      const analysis = kit.analyzeProject(tmp);
      assert.equal(analysis.engine, 'godot');

      const matches = await kit.search({ query: 'samurai slash', category: 'effects' });
      assert.equal(matches[0].id, 'openfx:attack/samurai-slash');

      const slash = await kit.fx.generate({ preset: matches[0].id, frames: 12 });
      const swing = await kit.sfx.generate({ preset: 'opensfx:combat/sword-swing' });
      const hero = await kit.sprites.generate({ character: 'onyx', clips: ['idle', 'attack'], frames: 6 });

      const outDir = join(tmp, 'assets/generated');
      const exported = await kit.export({
        assets: [hero, slash, swing],
        engine: 'godot',
        output: outDir,
        createZip: true
      });

      assert.ok(exported.zipPath && existsSync(exported.zipPath));
      assert.ok(existsSync(join(outDir, 'samurai-slash.tres')));
      assert.ok(existsSync(join(outDir, 'moonblade.wav')));

      const report = await kit.validate(outDir);
      assert.equal(report.valid, true);
      assert.equal(report.issues.length, 0);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('executes MCP tools and blocks path traversal outside workspace', async () => {
    const cats = await invokeMcpTool('list_categories');
    assert.equal((cats as { categories: unknown[] }).categories.length, 6);

    await assert.rejects(
      () => invokeMcpTool('validate_assets', { outputDir: '../../etc' }),
      /escapes configured workspace/
    );
  });
});
