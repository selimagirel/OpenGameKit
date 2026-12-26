import { tilesetImageName } from '../packages/tiles/src/filenames.ts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import {
  getRegistry,
  listCategories,
  listStyles,
  resolveStyle,
  styleToFxColors,
  searchAssets,
  resolveAsset,
  getAssetSchema,
  buildCustomizeUrl,
  buildCliCommand,
  buildAgentPrompt,
  generateAnyAsset,
  listCompositions,
  getComposition,
  exportAssets,
  type EngineTarget
} from '../packages/core/src/index.ts';
import { listGameKitTemplates, GAME_KIT_TEMPLATES } from '../packages/cli/src/kits.ts';
import { zipSync, strToU8 } from '../editors/OpenFX-main/fflate.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, '..');
const PORT = Number(process.env.OGK_PORT || 4173);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.ts': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.md': 'text/markdown; charset=utf-8'
};

function stripTsCompat(raw: string): string {
  const normalized = raw.replace(
    /constructor\s*\(([\s\S]*?)\)\s*\{/g,
    (full, params: string) => {
      if (!/\b(private|public|protected|readonly)\s+/.test(params)) return full;
      const assigns: string[] = [];
      const cleanParams = params.replace(
        /\b(?:private|public|protected|readonly)\s+([A-Za-z_$][\w$]*)(\s*\??\s*:[^,)=]+)?/g,
        (_m, name: string, typePart = '') => {
          assigns.push(`this.${name} = ${name};`);
          return `${name}${typePart}`;
        }
      );
      return `constructor(${cleanParams}) { ${assigns.join(' ')}`;
    }
  );
  return stripTypeScriptTypes(normalized);
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function rewriteExtensionlessImports(code: string, dirPath: string): string {
  return code.replace(
    /(from\s+['"])(\.[^'"]+)(['"])/g,
    (full, pre, rel, post) => {
      if (/\.(js|mjs|ts|tsx|css|json)$/.test(rel)) return full;
      if (existsSync(join(dirPath, `${rel}.ts`))) return `${pre}${rel}.ts${post}`;
      if (existsSync(join(dirPath, `${rel}.js`))) return `${pre}${rel}.js${post}`;
      return full;
    }
  );
}

function serveStaticFile(res: ServerResponse, filePath: string, transformHtml?: (html: string) => string) {
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = extname(filePath).toLowerCase();
  if (ext === '.html' && transformHtml) {
    const raw = readFileSync(filePath, 'utf8');
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
    res.end(transformHtml(raw));
    return;
  }
  if (ext === '.ts') {
    const raw = readFileSync(filePath, 'utf8');
    const stripped = stripTsCompat(raw);
    const fixed = rewriteExtensionlessImports(stripped, dirname(filePath)).replace(/import\s+['"][^'"]+\.css['"];?/g, '');
    res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' });
    res.end(fixed);
    return;
  }
  const bytes = readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  res.end(bytes);
}

function safeJoin(base: string, subPath: string): string | null {
  const target = resolve(base, '.' + normalize('/' + subPath));
  if (!target.startsWith(resolve(base))) return null;
  return target;
}

// Non-invasive query-param selection bridges injected when serving original editors
const OPENFX_BRIDGE = `
<script type="module">
  const params = new URLSearchParams(location.search);
  const preset = params.get('preset');
  const styleColors = params.get('colors');
  const direction = params.get('direction');
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (preset !== null) {
        const idx = Number(preset);
        const cards = [...document.querySelectorAll('#cards button')];
        // OpenFX inserts guns (118..132) at the top of #cards (indices 0..14), followed by 0..117!
        let targetBtn = null;
        if (idx >= 118) {
          targetBtn = cards[idx - 118];
        } else {
          const gunCount = cards.filter(b => b.classList.contains('firearm')).length;
          targetBtn = cards[gunCount + idx];
        }
        if (targetBtn) {
          targetBtn.click();
          targetBtn.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }
      if (direction === 'left') {
        const flipBtn = document.getElementById('flip');
        if (flipBtn && !flipBtn.classList.contains('on')) flipBtn.click();
      }
      if (styleColors) {
        const hexes = styleColors.split(',');
        const pickers = document.querySelectorAll('#swatches input[type="color"]');
        hexes.forEach((h, i) => {
          if (pickers[i] && /^#[0-9a-fA-F]{6}$/.test(h)) {
            pickers[i].value = h;
            pickers[i].dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      }
    }, 80);
  });
</script>`;

const OPENSFX_BRIDGE = `
<script>
  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(location.search);
    const preset = params.get('preset');
    if (preset !== null) {
      setTimeout(() => {
        const btn = document.querySelector('.pad[data-i="' + preset + '"]');
        if (btn) {
          btn.click();
          btn.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }, 60);
    }
  });
</script>`;

const OPENSPRITE_IMPORTMAP = `
<link rel="stylesheet" href="./src/style.css" />
<script type="importmap">
{
  "imports": {
    "lucide": "/virtual/lucide-esm.js",
    "fflate": "/editors/openfx/fflate.js",
    "@mediapipe/tasks-vision": "/virtual/mediapipe-stub.js",
    "onnxruntime-web": "/virtual/onnx-stub.js"
  }
}
</script>
<script>
  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(location.search);
    const slug = (params.get('slug') || '').toLowerCase();
    const clip = (params.get('clip') || '').toLowerCase();
    const mapChar = { 'onyx': 'onyx', 'sky': 'sky', 'ruby': 'ruby', 'fox': 'fox', 'cat': 'cat' };
    const wantChar = mapChar[slug] || slug;
    if (!wantChar) return;
    setTimeout(() => {
      const buttons = [...document.querySelectorAll('button')];
      const charBtn = buttons.find(b => b.textContent && b.textContent.trim().toLowerCase() === wantChar);
      if (charBtn) charBtn.click();
      if (clip) {
        setTimeout(() => {
          const allBtns = [...document.querySelectorAll('button')];
          const clipBtn = allBtns.find(b => b.textContent && b.textContent.trim().toLowerCase() === clip);
          if (clipBtn) clipBtn.click();
        }, 120);
      }
    }, 280);
  });
</script>`;

function buildInMemoryZipForAsset(
  assetId: string,
  styleId: string,
  seed: string,
  engine: EngineTarget,
  extraParams: Record<string, unknown> = {}
): { filename: string; bytes: Uint8Array; contentType: string } {
  const generated = generateAnyAsset(assetId, extraParams, { style: styleId, seed });
  const slug = generated.asset.slug;
  const z: Record<string, Uint8Array> = {};

  if (generated.kind === 'fx') {
    z[`${slug}.png`] = generated.sheetPng;
    z[`${slug}.preview.png`] = generated.previewPng;
    z[`${slug}.atlas.json`] = strToU8(JSON.stringify(generated.atlas, null, 2));
    z[`${slug}.recipe.json`] = strToU8(JSON.stringify(generated.recipe, null, 2));
    if (generated.layout) z[`${slug}.layout.json`] = strToU8(JSON.stringify(generated.layout, null, 2));
  } else if (generated.kind === 'sfx') {
    z[`${slug}.wav`] = generated.wavBytes;
    z[`${slug}.opensfx.json`] = strToU8(JSON.stringify(generated.presetJson, null, 2));
  } else if (generated.kind === 'tileset') {
    z[tilesetImageName(slug)] = generated.tilesPng;
    z[`${slug}-emissive.png`] = generated.emissivePng;
    z[`${slug}-props.png`] = generated.propsPng;
    z[`${slug}.tres`] = strToU8(generated.godotTres);
    z[`${slug}.recipe.json`] = strToU8(JSON.stringify(generated.recipe, null, 2));
  } else if (generated.kind === 'level') {
    z[`${slug}-tiles.png`] = generated.tilesPng;
    z[`${slug}-preview.png`] = generated.levelPng;
    z[`${slug}.tmj`] = strToU8(JSON.stringify(generated.tiledTmj, null, 2));
    z[`${slug}.level.json`] = strToU8(JSON.stringify(generated.levelJson, null, 2));
  } else if (generated.kind === 'sprite') {
    z[`${slug}-sheet.png`] = generated.sheetPng;
    z[`${slug}-preview.png`] = generated.previewPng;
    z[`${slug}.atlas.json`] = strToU8(JSON.stringify(generated.atlas, null, 2));
    z[`${slug}.recipe.json`] = strToU8(JSON.stringify(generated.recipe, null, 2));
  }

  const prompt = buildAgentPrompt(generated.asset.id, {
    style: styleId,
    seed,
    engine: engine === 'generic' ? 'canvas' : engine
  });
  z['AGENT_PROMPT.md'] = strToU8(`# Use with AI Agent — ${generated.asset.name}\n\n${prompt.fullPrompt}\n`);

  return {
    filename: `${slug}-${styleId}-${engine}.zip`,
    bytes: zipSync(z, { level: 6 }),
    contentType: 'application/zip'
  };
}

// Cache preview PNGs/WAVs by key for ultra-fast instant gallery rendering
const previewCache = new Map<string, { bytes: Uint8Array; type: string }>();

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname;

  if (path === '/api/bootstrap') {
    const styles = listStyles();
    const categories = listCategories();
    const assets = getRegistry();
    const compositions = listCompositions();
    const kits = listGameKitTemplates();
    return sendJson(res, 200, {
      version: '0.1.0',
      tagline: 'OpenGameKit — Describe your game. Generate its assets.',
      subTagline: 'Open-source game development tools for humans and AI agents.',
      categories,
      styles,
      compositions,
      kits,
      assets
    });
  }

  if (path === '/api/search') {
    const q = url.searchParams.get('q') ?? '';
    const category = (url.searchParams.get('category') ?? undefined) as never;
    const source = (url.searchParams.get('source') ?? undefined) as never;
    const results = searchAssets({ query: q, category, source });
    return sendJson(res, 200, { count: results.length, results });
  }

  if (path === '/api/prompt') {
    const id = url.searchParams.get('asset') ?? 'openfx:attack/samurai-slash';
    const style = url.searchParams.get('style') ?? 'duskward';
    const seed = url.searchParams.get('seed') ?? '8421';
    const engine = (url.searchParams.get('engine') ?? 'godot') as 'godot' | 'phaser' | 'canvas' | 'unity';
    const direction = (url.searchParams.get('direction') ?? 'right') as 'right' | 'left';
    const frames = url.searchParams.get('frames') ? Number(url.searchParams.get('frames')) : undefined;
    const fps = url.searchParams.get('fps') ? Number(url.searchParams.get('fps')) : undefined;

    const asset = resolveAsset(id);
    if (!asset) return sendJson(res, 404, { error: `Unknown asset: ${id}` });
    const prompt = buildAgentPrompt(asset.id, { style, seed, engine, direction, frames, fps });
    const resolvedStyle = resolveStyle(style);
    const fxColors = styleToFxColors(resolvedStyle, asset.subCategory === 'attack' ? 'danger' : 'primary').join(',');
    const baseCustomize = buildCustomizeUrl(asset.id, { style, seed, direction });
    const customizeUrl = asset.source === 'openfx' && style !== 'original' ? `${baseCustomize}&colors=${encodeURIComponent(fxColors)}` : baseCustomize;

    return sendJson(res, 200, {
      asset,
      schema: getAssetSchema(asset.id),
      customizeUrl,
      cliCommand: buildCliCommand(asset.id, { style, seed, engine, direction, frames, fps }),
      prompt
    });
  }

  if (path === '/api/describe') {
    const text = (url.searchParams.get('q') ?? 'dark fantasy samurai sword attack with dungeon tiles and swing sound').trim();
    const lower = text.toLowerCase();

    // Pick best matching GameStyle from natural language description
    let styleId = 'duskward';
    if (/winter|snow|ice|frost|glacial/.test(lower)) styleId = 'winter-pine';
    else if (/moss|overgrown|forest|cavern|jungle/.test(lower)) styleId = 'mossy-dungeon';
    else if (/game\s*boy|handheld|4-color|lcd|portable/.test(lower)) styleId = 'handheld-green';
    else if (/1-bit|one-bit|stark|two-color/.test(lower)) styleId = 'one-bit';
    else if (/sci-fi|cyber|plasma|laser|space|terminal/.test(lower)) styleId = 'sci-fi-terminal';
    else if (/arcade|neon|retro|crt|shooter/.test(lower)) styleId = 'retro-arcade';
    else if (/gothic|vampire|crypt|cathedral/.test(lower)) styleId = 'muted-gothic';
    else if (/cozy|village|farm|autumn|town/.test(lower)) styleId = 'autumn-village';
    else if (/desert|sand|relic/.test(lower)) styleId = 'desert-relic';
    else if (/dark\s*fantasy|grim|souls|dungeon/.test(lower)) styleId = 'dark-fantasy';

    const worldPick = searchAssets({ query: text, category: 'world', limit: 1 })[0] ?? resolveAsset('opentile:terrain/moss-cavern')!;
    const charPick = searchAssets({ query: text, category: 'characters', limit: 1 })[0] ?? resolveAsset('opensprite:character/onyx')!;
    const fxPick = searchAssets({ query: text, category: 'effects', limit: 1 })[0] ?? resolveAsset('openfx:attack/samurai-slash')!;
    const armoryPick = searchAssets({ query: text, category: 'armory', limit: 1 })[0] ?? resolveAsset('openfx:armory/winter-oath')!;
    const uiPick = searchAssets({ query: text, category: 'interface', limit: 1 })[0] ?? resolveAsset('openfx:hud/health-bar')!;
    const sfxPick = searchAssets({ query: text, category: 'audio', limit: 1 })[0] ?? resolveAsset(fxPick.companionSound ?? 'opensfx:combat/moonblade')!;

    const bundle = [worldPick, charPick, armoryPick, fxPick, uiPick, sfxPick];
    const recipe = {
      name: 'Generated Kit',
      version: 1,
      seed: 8421,
      engine: 'godot',
      style: styleId,
      resolution: [320, 180],
      assets: bundle.map((a) => ({ id: a.slug, source: a.id }))
    };

    const masterAgentPrompt = [
      `Build and integrate this cohesive ${resolveStyle(styleId).name} asset bundle for "${text}":`,
      ...bundle.map((a) => `- ${a.name} (\`${a.id}\`) [${a.source}]`),
      ``,
      `Save the gamekit.json recipe below and run:`,
      `  ogk build ./gamekit.json`,
      `  ogk validate ./assets/generated`,
      `Preserve existing gameplay logic, attach weapon/effect trails to animated sockets, and verify visual & audio sync in-game.`
    ].join('\n');

    return sendJson(res, 200, {
      description: text,
      style: resolveStyle(styleId),
      assets: bundle,
      recipe,
      agentPrompt: masterAgentPrompt
    });
  }

  if (path === '/api/preview') {
    const id = url.searchParams.get('asset') ?? 'openfx:attack/samurai-slash';
    const style = url.searchParams.get('style') ?? '';
    const format = url.searchParams.get('format') ?? 'preview'; // 'preview' | 'sheet' | 'wav'
    const seed = url.searchParams.get('seed') ?? '8421';
    const direction = (url.searchParams.get('direction') ?? 'right') as 'right' | 'left';
    const animation = url.searchParams.get('animation') ?? undefined;
    const key = `${id}|${style}|${format}|${seed}|${direction}|${animation ?? ''}`;

    if (!previewCache.has(key)) {
      const asset = resolveAsset(id);
      if (!asset) {
        res.writeHead(404);
        res.end('Unknown asset');
        return;
      }
      const gen = generateAnyAsset(
        asset.id,
        {
          direction,
          ...(animation ? { animation } : {}),
          ...(asset.source === 'openfx' && format === 'preview' ? { frames: 1 } : {})
        },
        { style: style && style !== 'original' ? style : undefined, seed }
      );
      if (gen.kind === 'sfx') {
        previewCache.set(key, { bytes: gen.wavBytes, type: 'audio/wav' });
      } else if (gen.kind === 'fx') {
        previewCache.set(key, {
          bytes: format === 'sheet' ? gen.sheetPng : gen.previewPng,
          type: 'image/png'
        });
      } else if (gen.kind === 'sprite') {
        previewCache.set(key, {
          bytes: format === 'sheet' ? gen.sheetPng : gen.previewPng,
          type: 'image/png'
        });
      } else if (gen.kind === 'tileset') {
        previewCache.set(key, { bytes: format === 'sheet' ? gen.tilesPng : gen.previewPng, type: 'image/png' });
      } else {
        previewCache.set(key, { bytes: gen.levelPng, type: 'image/png' });
      }
    }

    const cached = previewCache.get(key)!;
    res.writeHead(200, {
      'Content-Type': cached.type,
      'Cache-Control': 'public, max-age=300'
    });
    res.end(cached.bytes);
    return;
  }

  if (path === '/api/download') {
    const kitId = url.searchParams.get('kit');
    const style = url.searchParams.get('style') ?? 'duskward';
    const seed = url.searchParams.get('seed') ?? '8421';
    const engine = (url.searchParams.get('engine') ?? 'godot') as EngineTarget;

    if (kitId && GAME_KIT_TEMPLATES[kitId]) {
      const tpl = GAME_KIT_TEMPLATES[kitId];
      const z: Record<string, Uint8Array> = {};
      for (const item of tpl.assets) {
        const sub = buildInMemoryZipForAsset(item.source, tpl.style, seed, engine, item.params ?? {});
        z[`assets/${sub.filename}`] = sub.bytes;
      }
      z['gamekit.json'] = strToU8(
        JSON.stringify(
          {
            name: tpl.name,
            version: 1,
            seed: Number(seed) || 42,
            engine,
            style: tpl.style,
            resolution: [320, 180],
            assets: tpl.assets
          },
          null,
          2
        )
      );
      const bytes = zipSync(z, { level: 6 });
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${tpl.id}-${engine}-kit.zip"`
      });
      res.end(bytes);
      return;
    }

    const id = url.searchParams.get('asset') ?? 'openfx:attack/samurai-slash';
    const asset = resolveAsset(id);
    if (!asset) return sendJson(res, 404, { error: 'Unknown asset' });

    if (asset.source === 'opensfx' && url.searchParams.get('raw') === 'wav') {
      const gen = generateAnyAsset(asset.id, {}, { style: style !== 'original' ? style : undefined, seed });
      if (gen.kind === 'sfx') {
        res.writeHead(200, {
          'Content-Type': 'audio/wav',
          'Content-Disposition': `attachment; filename="${asset.slug}.wav"`
        });
        res.end(gen.wavBytes);
        return;
      }
    }

    const extra: Record<string, unknown> = {};
    if (url.searchParams.get('frames')) extra.frames = Number(url.searchParams.get('frames'));
    if (url.searchParams.get('fps')) extra.fps = Number(url.searchParams.get('fps'));
    if (url.searchParams.get('direction')) extra.direction = url.searchParams.get('direction');
    if (url.searchParams.get('animation')) extra.animation = url.searchParams.get('animation');

    const bundle = buildInMemoryZipForAsset(
      asset.id,
      style !== 'original' ? style : 'duskward',
      seed,
      engine,
      extra
    );
    res.writeHead(200, {
      'Content-Type': bundle.contentType,
      'Content-Disposition': `attachment; filename="${bundle.filename}"`
    });
    res.end(bundle.bytes);
    return;
  }

  sendJson(res, 404, { error: `Unknown API endpoint: ${path}` });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host || `127.0.0.1:${PORT}`}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }

    // Virtual ESM shims for zero-install OpenSprite browser execution
    if (pathname === '/virtual/lucide-esm.js') {
      const umd = readFileSync(join(rootDir, 'editors/OpenFX-main/icons.js'), 'utf8');
      const iconsObj = (await import('../editors/OpenFX-main/icons.js')) as Record<string, unknown>;
      const exportsList = Object.keys(iconsObj.default ?? iconsObj)
        .filter((k) => /^[A-Z][A-Za-z0-9]*$/.test(k))
        .map((k) => `export const ${k} = __lucide.${k};`)
        .join('\n');
      const body = `const __mod = { exports: {} };\n(function(module, exports){\n${umd}\n})(__mod, __mod.exports);\nconst __lucide = __mod.exports;\n${exportsList}\nexport default __lucide;\n`;
      res.writeHead(200, { 'Content-Type': MIME['.js'] });
      res.end(body);
      return;
    }

    if (pathname === '/virtual/mediapipe-stub.js' || pathname === '/virtual/onnx-stub.js') {
      const stub = `export const FilesetResolver = { async forVisionTasks() { throw new Error('Offline mode: webcam AI pose weights are not loaded. Built-in character & animal rigs work offline.'); } };
export const PoseLandmarker = { async createFromOptions() { throw new Error('Offline mode'); } };
export default {};`;
      res.writeHead(200, { 'Content-Type': MIME['.js'] });
      res.end(stub);
      return;
    }

    // Shared font & icons
    if (pathname === '/vendor/inter.woff2') {
      return serveStaticFile(res, join(rootDir, 'editors/OpenFX-main/inter.woff2'));
    }
    if (pathname === '/vendor/icons.js') {
      return serveStaticFile(res, join(rootDir, 'editors/OpenFX-main/icons.js'));
    }

    // 1. Original OpenFX Editor (/editors/openfx/...)
    if (pathname === '/editors/openfx' || pathname.startsWith('/editors/openfx/')) {
      if (pathname === '/editors/openfx') {
        res.writeHead(302, { Location: `/editors/openfx/${url.search}` });
        res.end();
        return;
      }
      const sub = pathname.slice('/editors/openfx/'.length) || 'index.html';
      const file = safeJoin(join(rootDir, 'editors/OpenFX-main'), sub);
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, file, sub === 'index.html' ? (h) => h.replace('</body>', `${OPENFX_BRIDGE}</body>`) : undefined);
    }

    // 2. Original OpenSFX Editor (/editors/opensfx/...)
    if (pathname === '/editors/opensfx' || pathname.startsWith('/editors/opensfx/')) {
      if (pathname === '/editors/opensfx') {
        res.writeHead(302, { Location: `/editors/opensfx/${url.search}` });
        res.end();
        return;
      }
      const sub = pathname.slice('/editors/opensfx/'.length) || 'index.html';
      const file = safeJoin(join(rootDir, 'editors/OpenSFX-main'), sub);
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, file, sub === 'index.html' ? (h) => h.replace('</body>', `${OPENSFX_BRIDGE}</body>`) : undefined);
    }

    // 3. Original OpenSprite Editor (/editors/opensprite/...)
    if (pathname === '/editors/opensprite' || pathname.startsWith('/editors/opensprite/')) {
      if (pathname === '/editors/opensprite') {
        res.writeHead(302, { Location: `/editors/opensprite/${url.search}` });
        res.end();
        return;
      }
      const sub = pathname.slice('/editors/opensprite/'.length) || 'index.html';
      let file = safeJoin(join(rootDir, 'editors/OpenSprite-main'), sub);
      if (file && !existsSync(file)) {
        file = safeJoin(join(rootDir, 'editors/OpenSprite-main/public'), sub);
      }
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(
        res,
        file,
        sub === 'index.html' ? (h) => h.replace('</head>', `${OPENSPRITE_IMPORTMAP}</head>`) : undefined
      );
    }

    // 4. OpenTile Studio + Raw OpenTile TypeScript modules (/editors/opentile/...)
    if (pathname === '/editors/opentile' || pathname === '/editors/opentile/' || pathname === '/editors/opentile/index.html') {
      if (pathname === '/editors/opentile') {
        res.writeHead(302, { Location: `/editors/opentile/${url.search}` });
        res.end();
        return;
      }
      return serveStaticFile(res, join(rootDir, 'apps/web/opentile-editor.html'));
    }
    if (pathname.startsWith('/editors/opentile/')) {
      const sub = pathname.slice('/editors/opentile/'.length);
      let file = safeJoin(join(rootDir, 'editors/OpenTile-main'), sub);
      if (file && !existsSync(file)) {
        file = safeJoin(join(rootDir, 'editors/OpenTile-main/public'), sub);
      }
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, file);
    }

    // 5. Playable Examples (/examples/...)
    if (pathname.startsWith('/examples/')) {
      let sub = pathname.slice('/examples/'.length);
      if (!sub || sub.endsWith('/')) sub += 'index.html';
      const file = safeJoin(join(rootDir, 'examples'), sub);
      if (file && existsSync(file) && statSync(file).isDirectory()) {
        res.writeHead(302, { Location: `${pathname}/index.html${url.search}` });
        res.end();
        return;
      }
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, file);
    }

    // 6. Docs & Markdown files (/docs/...)
    if (pathname.startsWith('/docs/')) {
      const sub = pathname.slice('/docs/'.length);
      const file = safeJoin(join(rootDir, 'docs'), sub);
      if (!file) return sendJson(res, 403, { error: 'Forbidden' });
      return serveStaticFile(res, file);
    }

    // 7. Unified Discovery Website (apps/web) + SPA asset detail routes (/assets/...)
    const webRoot = join(rootDir, 'apps/web');
    const candidate = safeJoin(webRoot, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (candidate && existsSync(candidate) && !statSync(candidate).isDirectory()) {
      return serveStaticFile(res, candidate);
    }

    // SPA fallback for permanent routes like /assets/openfx/attack/samurai-slash
    return serveStaticFile(res, join(webRoot, 'index.html'));
  } catch (err) {
    sendJson(res, 500, { error: (err as Error).message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`OpenGameKit local platform running at http://127.0.0.1:${PORT}`);
  console.log(`  Unified Website:   http://127.0.0.1:${PORT}/`);
  console.log(`  Ashen Keep Demo:   http://127.0.0.1:${PORT}/examples/ashen-keep/`);
  console.log(`  OpenFX Editor:     http://127.0.0.1:${PORT}/editors/openfx/`);
  console.log(`  OpenSFX Editor:    http://127.0.0.1:${PORT}/editors/opensfx/`);
  console.log(`  OpenSprite Editor: http://127.0.0.1:${PORT}/editors/opensprite/`);
  console.log(`  OpenTile Editor:   http://127.0.0.1:${PORT}/editors/opentile/`);
});
