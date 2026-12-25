import { mkdirSync, writeFileSync, cpSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  listStyles,
  resolveStyle,
  auditStyleCoherence,
  listCategories,
  searchAssets,
  resolveAsset,
  getAssetSchema,
  buildCustomizeUrl,
  buildCliCommand,
  buildAgentPrompt,
  generateAnyAsset,
  generateSfxVariations,
  varyImportedTileset,
  listCompositions,
  getComposition,
  exportAssets,
  validateAssetDirectory,
  buildFromRecipeFile,
  analyzeProjectDirectory,
  type EngineTarget,
  type AssetCategory,
  type AssetSource,
  type GeneratedAssetUnion
} from '../../core/src/index.ts';
import { GAME_KIT_TEMPLATES, listGameKitTemplates } from './kits.ts';

const cliDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(cliDir, '../../..');

interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq > 0) {
        flags[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (token === '-h') {
      flags.help = true;
    } else if (token === '-v') {
      flags.version = true;
    } else if (token === '-q') {
      flags.quiet = true;
    } else {
      positionals.push(token);
    }
  }
  return { positionals, flags };
}

function printHelp() {
  console.log(`OpenGameKit CLI (ogk) v0.1.0
Describe your game. Generate its assets.
Open-source game development tools for humans and AI agents.

Usage:
  ogk <command> [options]

Core Commands:
  list                          List verified assets across OpenTile, OpenSprite, OpenFX, and OpenSFX
  search <query>                Search registry by natural language keywords, tags, or category
  inspect <asset-id>            Inspect parameters, JSON Schema, Customize URL, and Use with Agent prompt
  prompt <asset-id>             Print the contextual "Use with Agent" prompt & CLI commands
  styles                        List all 15 GameStyle definitions (or --inspect <style-id>)
  generate <asset-id>           Deterministically generate & export an asset (PNG, atlas JSON, WAV, TMJ, TRES)
  variations <asset-id>         Generate seeded variations (OpenSFX sound bank or OpenFX/OpenTile variants)
  compose [event-id]            Build a multi-asset gameplay event (e.g. player-sword-attack)
  kit [list|create <kit-id>]    Create a complete starter Game Kit (e.g. dark-fantasy, mossy-platformer)
  build [gamekit.json]          Regenerate all assets declared in a reproducible gamekit.json recipe
  validate <directory>          Validate PNG buffers, WAV headers/clipping, and JSON manifests
  integrate [--project <dir>]   Detect engine (Godot, Phaser, Canvas, Unity) and plan/apply integration
  skills [list|install]         List or install OpenGameKit SKILL.md skills into your AI agent folder
  init                          Create a starter gamekit.json in the current directory
  doctor                        Verify Node runtime, engines, asset counts, and offline readiness
  serve [--port 4173]           Launch the unified OpenGameKit web platform, original editors, and playable demo

Domain Shorthands:
  ogk fx generate <preset>      Generate an OpenFX effect, weapon, HUD, or screen
  ogk sfx generate <preset>     Generate an OpenSFX 48 kHz retro WAV sound
  ogk sfx variations <preset>   Generate seeded OpenSFX take variations
  ogk tiles vary <png>          Apply 5-pass geometry-preserving variation to a PNG tileset
  ogk level generate            Generate a verified solvable platformer or dungeon map
  ogk sprite animate <char>     Render rigged character sprite sheet with animated sockets
  ogk ui create <screen>        Export an OpenFX UI component or full 320x180 game screen

Global Flags:
  --style <id>       GameStyle ID (duskward, dark-fantasy, mossy-dungeon, winter-pine, handheld-green, ...)
  --seed <val>       Deterministic seed (default: 8421)
  --engine <target>  Target engine adapter (godot, phaser, canvas, unity, generic)
  --output <dir>     Output folder path
  --json             Emit structured machine-readable JSON for AI agents
  --dry-run          Report planned actions without writing files
`);
}

function out(data: unknown, asJson: boolean, humanFormatter?: () => string) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2));
  } else if (humanFormatter) {
    console.log(humanFormatter());
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

export async function runCli(rawArgv = process.argv.slice(2)) {
  const { positionals, flags } = parseArgs(rawArgv);
  const asJson = Boolean(flags.json);
  const dryRun = Boolean(flags['dry-run']);

  if (flags.version) {
    out({ name: 'ogk', version: '0.1.0' }, asJson, () => 'ogk 0.1.0');
    return;
  }
  if (!positionals.length || flags.help) {
    printHelp();
    return;
  }

  let [cmd, sub1, sub2] = positionals;

  // Map domain shorthands (fx, weapon, ui, sfx, level, sprite, tiles) to core commands
  if (cmd === 'fx' && sub1 === 'generate' && sub2) {
    cmd = 'generate';
    sub1 = sub2.includes(':') ? sub2 : `openfx:${sub2}`;
  } else if (cmd === 'weapon' && sub1 === 'generate' && sub2) {
    cmd = 'generate';
    sub1 = sub2.includes(':') ? sub2 : `openfx:armory/${sub2}`;
  } else if (cmd === 'ui' && sub1 === 'create' && sub2) {
    cmd = 'generate';
    sub1 = sub2.includes(':') ? sub2 : `openfx:${sub2}`;
  } else if (cmd === 'sfx' && sub1 === 'generate' && sub2) {
    cmd = 'generate';
    sub1 = sub2.includes(':') ? sub2 : `opensfx:${sub2}`;
  } else if (cmd === 'sfx' && sub1 === 'variations' && sub2) {
    cmd = 'variations';
    sub1 = sub2.includes(':') ? sub2 : `opensfx:${sub2}`;
  } else if (cmd === 'level' && sub1 === 'generate') {
    cmd = 'generate';
    const type = typeof flags.type === 'string' ? flags.type : 'platformer';
    sub1 = `opentile:level/${type}`;
  } else if (cmd === 'sprite' && sub1 === 'animate' && sub2) {
    cmd = 'generate';
    sub1 = sub2.includes(':') ? sub2 : `opensprite:character/${sub2}`;
  } else if (cmd === 'tiles' && sub1 === 'vary' && sub2) {
    const inputPath = resolve(sub2);
    const pngBytes = new Uint8Array(readFileSync(inputPath));
    const tileSize = Number(flags['tile-size'] ?? 16) as 16 | 32 | 64 | 128;
    const style = typeof flags.style === 'string' ? flags.style : 'winter-pine';
    const seed = flags.seed !== undefined ? String(flags.seed) : '8421';
    const varied = varyImportedTileset({ pngBytes, tileSize, style, seed });
    const outDir = resolve(typeof flags.output === 'string' ? flags.output : './assets/tiles');
    const outFile = join(outDir, 'tiles-varied.png');
    if (!dryRun) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(outFile, varied.variedPng);
    }
    out(
      {
        success: true,
        input: inputPath,
        style,
        tileSize: varied.tileSize,
        tileCount: varied.tileCount,
        preservedSilhouettes: varied.preservedSilhouettes,
        files: dryRun ? [] : [outFile]
      },
      asJson,
      () => `Varied ${varied.tileCount} tiles (${varied.preservedSilhouettes} outline/empty pixels locked) -> ${outFile}`
    );
    return;
  }

  switch (cmd) {
    case 'doctor': {
      const cats = listCategories();
      const total = cats.reduce((s, c) => s + c.count, 0);
      const skillsDir = join(repoRoot, 'skills');
      const skills = existsSync(skillsDir) ? readdirSync(skillsDir).filter((d) => !d.startsWith('.')) : [];
      const report = {
        ok: true,
        node: process.version,
        offlineReady: true,
        telemetry: false,
        totalAssets: total,
        categories: cats,
        stylesCount: listStyles().length,
        compositionsCount: listCompositions().length,
        starterKitsCount: listGameKitTemplates().length,
        skillsAvailable: skills,
        editorsPresent: {
          openfx: existsSync(join(repoRoot, 'editors/OpenFX-main/index.html')),
          opensfx: existsSync(join(repoRoot, 'editors/OpenSFX-main/index.html')),
          opensprite: existsSync(join(repoRoot, 'editors/OpenSprite-main/index.html')),
          opentile: existsSync(join(repoRoot, 'editors/OpenTile-main/index.html'))
        }
      };
      out(report, asJson, () =>
        [
          `OpenGameKit Doctor — OK`,
          `  Runtime:         Node ${report.node} (offline-first, telemetry disabled)`,
          `  Verified Assets: ${report.totalAssets} across ${cats.map((c) => `${c.label} (${c.count})`).join(', ')}`,
          `  GameStyles:      ${report.stylesCount} curated palettes`,
          `  Event Recipes:   ${report.compositionsCount} compositions · ${report.starterKitsCount} starter Game Kits`,
          `  Agent Skills:    ${skills.length} (${skills.join(', ')})`,
          `  Upstream Editors: OpenFX=${report.editorsPresent.openfx} OpenSFX=${report.editorsPresent.opensfx} OpenSprite=${report.editorsPresent.opensprite} OpenTile=${report.editorsPresent.opentile}`
        ].join('\n')
      );
      return;
    }

    case 'list': {
      const category = typeof flags.category === 'string' ? (flags.category as AssetCategory) : undefined;
      const source = typeof flags.source === 'string' ? (flags.source as AssetSource) : undefined;
      const limit = flags.limit ? Number(flags.limit) : undefined;
      const results = searchAssets({ category, source, limit });
      const slim = results.map((a) => ({
        id: a.id,
        name: a.name,
        source: a.source,
        category: a.category,
        type: a.type,
        resolution: a.resolution,
        frames: a.frames,
        duration: a.duration,
        license: a.license.id
      }));
      out({ count: slim.length, assets: slim }, asJson, () =>
        [
          `Found ${slim.length} assets:`,
          ...slim.slice(0, 40).map((a) => `  ${a.id.padEnd(36)} ${a.name.padEnd(22)} [${a.source} · ${a.category}]`),
          ...(slim.length > 40 ? [`  ...and ${slim.length - 40} more (pass --json or --category to filter)`] : [])
        ].join('\n')
      );
      return;
    }

    case 'search': {
      const query = positionals.slice(1).join(' ');
      const category = typeof flags.category === 'string' ? (flags.category as AssetCategory) : undefined;
      const source = typeof flags.source === 'string' ? (flags.source as AssetSource) : undefined;
      const limit = flags.limit ? Number(flags.limit) : 20;
      const results = searchAssets({ query, category, source, limit });
      out(
        {
          query,
          count: results.length,
          results: results.map((a) => ({
            id: a.id,
            name: a.name,
            source: a.source,
            category: a.category,
            description: a.description,
            cli: buildCliCommand(a.id, { style: typeof flags.style === 'string' ? flags.style : undefined })
          }))
        },
        asJson,
        () =>
          results.length
            ? [
                `Matches for "${query}" (${results.length}):`,
                ...results.map((a) => `  ${a.id.padEnd(36)} ${a.name.padEnd(20)} — ${a.description}`)
              ].join('\n')
            : `No assets matched "${query}".`
      );
      return;
    }

    case 'inspect':
    case 'prompt': {
      if (!sub1) throw new Error(`Usage: ogk ${cmd} <asset-id>`);
      const asset = resolveAsset(sub1);
      if (!asset) throw new Error(`Unknown asset "${sub1}". Try: ogk search "${sub1}"`);
      const style = typeof flags.style === 'string' ? flags.style : 'duskward';
      const engine = (typeof flags.engine === 'string' ? flags.engine : 'godot') as EngineTarget;
      const seed = flags.seed !== undefined ? String(flags.seed) : 8421;
      const agentPrompt = buildAgentPrompt(asset.id, {
        style,
        seed,
        engine: engine === 'generic' ? 'canvas' : engine
      });
      const customizeUrl = buildCustomizeUrl(asset.id, { style, seed });
      if (cmd === 'prompt') {
        out(agentPrompt, asJson, () => agentPrompt.fullPrompt);
        return;
      }
      const payload = {
        ...asset,
        schema: getAssetSchema(asset.id),
        actions: {
          customizeUrl,
          downloadCli: agentPrompt.cliCommand,
          useWithAgent: agentPrompt
        }
      };
      out(payload, asJson, () =>
        [
          `${asset.name} (${asset.id})`,
          `  Source:     ${asset.source} (#${asset.sourceIndex}) · Category: ${asset.category}/${asset.subCategory}`,
          `  Resolution: ${asset.resolution ? asset.resolution.join('×') + ' px' : '48 kHz WAV'} · Duration: ${asset.duration ?? 0}s`,
          `  License:    ${asset.license.name} (Redistributable: ${asset.license.redistributable})`,
          `  Customize:  ${customizeUrl}`,
          `  Download:   ${agentPrompt.cliCommand}`,
          ``,
          `Use with Agent:`,
          `  "${agentPrompt.headlinePrompt}"`
        ].join('\n')
      );
      return;
    }

    case 'styles': {
      if (typeof flags.inspect === 'string' || sub1) {
        const target = (typeof flags.inspect === 'string' ? flags.inspect : sub1)!;
        const st = resolveStyle(target);
        const audit = auditStyleCoherence(st);
        out({ style: st, audit }, asJson, () =>
          `${st.name} (${st.id}) — ${st.description}\n  Tile: ${st.tileSize}px · Res: ${st.nativeResolution.join('x')} · Contrast: ${audit.contrastRatio}:1 · Audio: ${st.audioStyle}`
        );
        return;
      }
      const all = listStyles();
      out({ count: all.length, styles: all }, asJson, () =>
        all.map((s) => `  ${s.id.padEnd(18)} ${s.name.padEnd(18)} ${s.description}`).join('\n')
      );
      return;
    }

    case 'generate': {
      if (!sub1) throw new Error('Usage: ogk generate <asset-id> [--style duskward] [--output ./assets/generated]');
      const asset = resolveAsset(sub1);
      if (!asset) throw new Error(`Unknown asset "${sub1}". Run \`ogk search ${sub1}\` to discover IDs.`);

      const style = typeof flags.style === 'string' ? flags.style : undefined;
      const seed = flags.seed !== undefined ? String(flags.seed) : 8421;
      const engine = (typeof flags.engine === 'string' ? flags.engine : 'canvas') as EngineTarget;
      const outDir = resolve(typeof flags.output === 'string' ? flags.output : `./assets/${asset.category}`);

      const params: Record<string, unknown> = {};
      if (flags.frames) params.frames = Number(flags.frames);
      if (flags.fps) params.fps = Number(flags.fps);
      if (flags.size || flags.resolution) params.resolution = Number(flags.size ?? flags.resolution);
      if (flags.size) params.size = Number(flags.size);
      if (flags['tile-size']) params.tileSize = Number(flags['tile-size']);
      if (flags.width) params.width = Number(flags.width);
      if (flags.height) params.height = Number(flags.height);
      if (typeof flags.direction === 'string') params.direction = flags.direction;
      if (typeof flags.animation === 'string') params.animation = flags.animation;
      if (typeof flags.clips === 'string') params.clips = flags.clips.split(',');
      if (typeof flags.title === 'string') params.title = flags.title;
      if (typeof flags.tileset === 'string') params.tileset = flags.tileset;

      const generated = generateAnyAsset(asset.id, params, { style, seed });
      if (dryRun) {
        out({ success: true, dryRun: true, assetId: asset.id, outputDir: outDir, engine }, asJson);
        return;
      }

      const exported = exportAssets({
        assets: [generated],
        engine,
        output: outDir,
        createZip: Boolean(flags.zip)
      });

      const response = {
        success: true,
        assetId: asset.id,
        name: asset.name,
        kind: generated.kind,
        style: generated.styleId,
        engine,
        outputDir: outDir,
        files: exported.files,
        zipPath: exported.zipPath
      };
      out(response, asJson, () =>
        [
          `Generated ${asset.name} (${asset.id}) [${generated.styleId} -> ${engine}]`,
          ...exported.files.map((f) => `  + ${f}`)
        ].join('\n')
      );
      return;
    }

    case 'variations': {
      if (!sub1) throw new Error('Usage: ogk variations <asset-id> [--count 6] [--seed 42] [--output ./assets/variations]');
      const asset = resolveAsset(sub1);
      if (!asset) throw new Error(`Unknown asset "${sub1}"`);
      const count = Number(flags.count ?? 6);
      const seed = flags.seed !== undefined ? String(flags.seed) : 42;
      const style = typeof flags.style === 'string' ? flags.style : 'duskward';
      const outDir = resolve(typeof flags.output === 'string' ? flags.output : `./assets/variations/${asset.slug}`);

      const files: string[] = [];
      if (!dryRun) mkdirSync(outDir, { recursive: true });

      if (asset.source === 'opensfx') {
        const pitchRange = flags['pitch-range'] ? Number(flags['pitch-range']) : undefined;
        const amount = flags.amount ? Number(flags.amount) : 0.4;
        const takes = generateSfxVariations({ preset: asset.id, count, amount, pitchRange, style, seed });
        takes.forEach((take, idx) => {
          const wavFile = join(outDir, `${asset.slug}-${idx + 1}.wav`);
          const jsonFile = join(outDir, `${asset.slug}-${idx + 1}.opensfx.json`);
          if (!dryRun) {
            writeFileSync(wavFile, take.wavBytes);
            writeFileSync(jsonFile, JSON.stringify(take.presetJson, null, 2));
          }
          files.push(wavFile, jsonFile);
        });
      } else {
        const batch: GeneratedAssetUnion[] = [];
        for (let i = 0; i < count; i++) {
          const built = generateAnyAsset(asset.id, {}, { style, seed: `${seed}:var:${i + 1}` });
          const varDir = join(outDir, `take-${i + 1}`);
          if (!dryRun) {
            const res = exportAssets({ assets: [built], output: varDir });
            files.push(...res.files);
          }
          batch.push(built);
        }
      }

      out({ success: true, assetId: asset.id, count, seed, outputDir: outDir, files }, asJson, () =>
        `Generated ${count} deterministic variations of ${asset.id} in ${outDir} (${files.length} files).`
      );
      return;
    }

    case 'compose': {
      if (!sub1 || sub1 === 'list') {
        const list = listCompositions();
        out({ count: list.length, compositions: list }, asJson, () =>
          list.map((c) => `  ${c.id.padEnd(24)} ${c.name} (${c.duration}s) — ${c.description}`).join('\n')
        );
        return;
      }
      const comp = getComposition(sub1);
      const style = typeof flags.style === 'string' ? flags.style : 'duskward';
      const seed = flags.seed !== undefined ? String(flags.seed) : 8421;
      const engine = (typeof flags.engine === 'string' ? flags.engine : 'canvas') as EngineTarget;
      const outDir = resolve(typeof flags.output === 'string' ? flags.output : `./assets/events/${comp.id}`);

      const toGenerate = new Set<string>([comp.character]);
      if (comp.weapon) toGenerate.add(comp.weapon);
      for (const ev of comp.timeline) {
        if (ev.asset) toGenerate.add(ev.asset);
      }

      const assets: GeneratedAssetUnion[] = [];
      for (const id of toGenerate) {
        const a = resolveAsset(id);
        if (!a) continue;
        const params = a.source === 'opensprite' ? { clips: ['idle', comp.animation], frames: 8 } : {};
        assets.push(generateAnyAsset(a.id, params, { style, seed }));
      }

      let files: string[] = [];
      if (!dryRun) {
        const res = exportAssets({ assets, engine, output: outDir });
        const eventFile = join(outDir, `${comp.id}.event.json`);
        writeFileSync(eventFile, JSON.stringify({ ...comp, style, seed, engine }, null, 2));
        files = [...res.files, eventFile];
      }

      out({ success: true, event: comp.id, style, engine, assetCount: assets.length, outputDir: outDir, files }, asJson, () =>
        `Composed event "${comp.name}" (${assets.length} synchronized assets) -> ${outDir}`
      );
      return;
    }

    case 'kit': {
      if (!sub1 || sub1 === 'list') {
        const templates = listGameKitTemplates();
        out({ count: templates.length, kits: templates }, asJson, () =>
          templates.map((t) => `  ${t.id.padEnd(22)} ${t.name.padEnd(26)} [${t.style}] — ${t.genre}`).join('\n')
        );
        return;
      }
      const kitId = sub1 === 'create' ? sub2 : sub1;
      if (!kitId || !GAME_KIT_TEMPLATES[kitId]) {
        throw new Error(`Unknown Game Kit "${kitId}". Available: ${Object.keys(GAME_KIT_TEMPLATES).join(', ')}`);
      }
      const tpl = GAME_KIT_TEMPLATES[kitId];
      const engine = (typeof flags.engine === 'string' ? flags.engine : 'canvas') as EngineTarget;
      const seed = flags.seed !== undefined ? String(flags.seed) : 42;
      const outDir = resolve(typeof flags.output === 'string' ? flags.output : `./game-kits/${tpl.id}`);

      const recipePath = join(outDir, 'gamekit.json');
      if (!dryRun) {
        mkdirSync(outDir, { recursive: true });
        writeFileSync(
          recipePath,
          JSON.stringify(
            {
              name: tpl.name,
              version: 1,
              seed,
              engine,
              style: tpl.style,
              resolution: [320, 180],
              output: './assets',
              assets: tpl.assets
            },
            null,
            2
          )
        );
      }
      const result = dryRun
        ? { recipe: tpl.name, style: tpl.style, engine, outputDir: outDir, assetCount: tpl.assets.length, files: [] }
        : buildFromRecipeFile(recipePath);

      out({ success: true, kit: tpl.id, ...result }, asJson, () =>
        `Created Game Kit "${tpl.name}" (${result.assetCount} assets, style=${tpl.style}, engine=${engine}) in ${outDir}`
      );
      return;
    }

    case 'init': {
      const targetFile = resolve(sub1 ?? './gamekit.json');
      const style = typeof flags.style === 'string' ? flags.style : 'duskward';
      const engine = (typeof flags.engine === 'string' ? flags.engine : 'godot') as EngineTarget;
      const name = typeof flags.name === 'string' ? flags.name : 'Ashen Keep';
      const starter = {
        name,
        version: 1,
        seed: 8421,
        engine,
        style,
        resolution: [320, 180],
        output: './assets/generated',
        assets: [
          { id: 'world', source: 'opentile:level/platformer', params: { tileset: 'moss-cavern', width: 36, height: 18 } },
          { id: 'hero', source: 'opensprite:character/ashen-knight', params: { clips: ['idle', 'walk', 'jump', 'attack'] } },
          { id: 'weapon', source: 'openfx:armory/winter-oath' },
          { id: 'attack', source: 'openfx:attack/samurai-slash', params: { frames: 16, fps: 24 } },
          { id: 'health', source: 'openfx:ui/health-bar' },
          { id: 'swing', source: 'opensfx:combat/sword-swing' }
        ]
      };
      if (!dryRun) {
        mkdirSync(dirname(targetFile), { recursive: true });
        writeFileSync(targetFile, JSON.stringify(starter, null, 2));
      }
      out({ success: true, file: targetFile, recipe: starter }, asJson, () => `Initialized ${targetFile}`);
      return;
    }

    case 'build': {
      const recipeFile = resolve(sub1 ?? './gamekit.json');
      const overrideOut = typeof flags.output === 'string' ? flags.output : undefined;
      const result = buildFromRecipeFile(recipeFile, overrideOut);
      out({ success: true, ...result }, asJson, () =>
        `Built "${result.recipe}" (${result.assetCount} assets -> ${result.outputDir}, ${result.files.length} files written).`
      );
      return;
    }

    case 'validate': {
      const dir = resolve(sub1 ?? './assets/generated');
      const report = validateAssetDirectory(dir);
      out(report, asJson, () =>
        [
          `Validation ${report.valid ? 'PASSED' : 'FAILED'} for ${dir}`,
          `  Checked ${report.checkedFiles} files (${report.pngCount} PNG, ${report.wavCount} WAV, ${report.jsonCount} JSON)`,
          ...report.issues.map((i) => `  [${i.severity.toUpperCase()}] ${i.file}: ${i.message}`)
        ].join('\n')
      );
      if (!report.valid) process.exitCode = 1;
      return;
    }

    case 'integrate': {
      const projectDir = resolve(typeof flags.project === 'string' ? flags.project : sub1 ?? '.');
      const analysis = analyzeProjectDirectory(projectDir);
      const engine = (typeof flags.engine === 'string' ? flags.engine : analysis.engine) as EngineTarget;
      const assetId = typeof flags.asset === 'string' ? flags.asset : 'openfx:attack/samurai-slash';
      const style = typeof flags.style === 'string' ? flags.style : analysis.recommendedStyle;
      const targetOut = join(projectDir, analysis.assetFolders[0]);

      if (dryRun) {
        const plan = {
          success: true,
          dryRun: true,
          analysis,
          selectedEngine: engine,
          targetOutput: targetOut,
          plannedAssets: [assetId],
          prompt: buildAgentPrompt(assetId, { style, engine: engine === 'generic' ? 'canvas' : engine, outputDir: targetOut })
        };
        out(plan, asJson, () =>
          [
            `Integration Dry-Run for ${analysis.projectDir}`,
            `  Detected Engine: ${analysis.engine} (${analysis.indicators.join(', ') || 'fallback'})`,
            `  Target Folder:   ${targetOut}`,
            `  Planned Asset:   ${assetId} (${style})`
          ].join('\n')
        );
        return;
      }

      const generated = generateAnyAsset(assetId, {}, { style, seed: 8421 });
      const exported = exportAssets({ assets: [generated], engine, output: targetOut });
      out({ success: true, analysis, engine, targetOutput: targetOut, files: exported.files }, asJson, () =>
        `Integrated ${assetId} into ${targetOut} (${exported.files.length} files for ${engine}).`
      );
      return;
    }

    case 'skills': {
      const srcSkills = join(repoRoot, 'skills');
      const skillNames = existsSync(srcSkills)
        ? readdirSync(srcSkills).filter((name) => existsSync(join(srcSkills, name, 'SKILL.md')))
        : [];

      if (!sub1 || sub1 === 'list') {
        out({ count: skillNames.length, skillsDir: srcSkills, skills: skillNames }, asJson, () =>
          [`Available AI Agent Skills (${skillNames.length}):`, ...skillNames.map((s) => `  - ${s} (${join(srcSkills, s, 'SKILL.md')})`)].join('\n')
        );
        return;
      }

      if (sub1 === 'install') {
        const target = typeof flags.target === 'string' ? flags.target : 'agents';
        const home = process.env.HOME || '.';
        const defaultDest =
          target === 'codex'
            ? join(home, '.codex/skills')
            : target === 'claude'
              ? join(home, '.claude/skills')
              : target === 'cursor'
                ? resolve('.cursor/skills')
                : resolve('.agents/skills');
        const destRoot = resolve(typeof flags.dest === 'string' ? flags.dest : defaultDest);
        const installed: string[] = [];
        for (const name of skillNames) {
          const dest = join(destRoot, name);
          if (!dryRun) {
            mkdirSync(dest, { recursive: true });
            cpSync(join(srcSkills, name), dest, { recursive: true });
          }
          installed.push(dest);
        }
        out({ success: true, target, destRoot, dryRun, installed }, asJson, () =>
          `${dryRun ? '[Dry-run] Would install' : 'Installed'} ${installed.length} skills to ${destRoot}`
        );
        return;
      }
      throw new Error('Usage: ogk skills [list | install --dest ./.agents/skills]');
    }

    case 'serve': {
      const port = flags.port ? Number(flags.port) : 4173;
      process.env.OGK_PORT = String(port);
      await import('../../../scripts/serve.ts');
      return;
    }

    default:
      throw new Error(`Unknown command "${cmd}". Run \`ogk --help\` for usage.`);
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('ogk.mjs')) {
  runCli().catch((err) => {
    const asJson = process.argv.includes('--json');
    if (asJson) {
      console.error(JSON.stringify({ success: false, error: (err as Error).message }));
    } else {
      console.error(`Error: ${(err as Error).message}`);
    }
    process.exitCode = 1;
  });
}
