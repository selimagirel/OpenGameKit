import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import {
  getRegistry,
  listCategories,
  listStyles,
  buildAgentPrompt,
  generateAnyAsset
} from '../packages/core/src/index.ts';
import { zipSync } from '../editors/OpenFX-main/fflate.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, '..');
const outDir = join(rootDir, 'dist-vercel');
const zipPath = join(rootDir, 'opengamekit-vercel.zip');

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

function rewriteTsImportsToJs(code: string, dirPath: string): string {
  return code
    .replace(/import\s+['"][^'"]+\.css['"];?/g, '')
    .replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (full, pre, rel, post) => {
      if (rel.endsWith('.ts')) return `${pre}${rel.slice(0, -3)}.js${post}`;
      if (/\.(js|mjs|css|json)$/.test(rel)) return full;
      if (existsSync(join(dirPath, `${rel}.ts`))) return `${pre}${rel}.js${post}`;
      if (existsSync(join(dirPath, `${rel}.js`))) return `${pre}${rel}.js${post}`;
      return full;
    });
}

const OPENFX_BRIDGE = `
<script type="module">
  const params = new URLSearchParams(location.search);
  const preset = params.get('preset');
  const styleColors = params.get('colors');
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (preset !== null) {
        const idx = Number(preset);
        const cards = [...document.querySelectorAll('#cards button')];
        let targetBtn = null;
        if (idx >= 118) targetBtn = cards[idx - 118];
        else {
          const gunCount = cards.filter(b => b.classList.contains('firearm')).length;
          targetBtn = cards[gunCount + idx];
        }
        if (targetBtn) { targetBtn.click(); targetBtn.scrollIntoView({ block: 'center' }); }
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
    const preset = new URLSearchParams(location.search).get('preset');
    if (preset !== null) {
      setTimeout(() => {
        const btn = document.querySelector('.pad[data-i="' + preset + '"]');
        if (btn) { btn.click(); btn.scrollIntoView({ block: 'center' }); }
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
    if (!slug) return;
    setTimeout(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent && b.textContent.trim().toLowerCase() === slug);
      if (btn) btn.click();
    }, 280);
  });
</script>`;

async function buildStaticVercel() {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  // 1. Copy apps/web static files
  for (const f of ['index.html', 'styles.css', 'app.js']) {
    cpSync(join(rootDir, 'apps/web', f), join(outDir, f));
  }

  // 2. Copy shared vendor font & icons + virtual ESM shims
  mkdirSync(join(outDir, 'vendor'), { recursive: true });
  cpSync(join(rootDir, 'editors/OpenFX-main/inter.woff2'), join(outDir, 'vendor/inter.woff2'));
  cpSync(join(rootDir, 'editors/OpenFX-main/icons.js'), join(outDir, 'vendor/icons.js'));

  mkdirSync(join(outDir, 'virtual'), { recursive: true });
  const umd = readFileSync(join(rootDir, 'editors/OpenFX-main/icons.js'), 'utf8');
  const iconsObj = (await import('../editors/OpenFX-main/icons.js')) as Record<string, unknown>;
  const exportsList = Object.keys(iconsObj.default ?? iconsObj)
    .filter((k) => /^[A-Z][A-Za-z0-9]*$/.test(k))
    .map((k) => `export const ${k} = __lucide.${k};`)
    .join('\n');
  writeFileSync(
    join(outDir, 'virtual/lucide-esm.js'),
    `const __mod = { exports: {} };\n(function(module, exports){\n${umd}\n})(__mod, __mod.exports);\nconst __lucide = __mod.exports;\n${exportsList}\nexport default __lucide;\n`
  );
  const stub = `export const FilesetResolver = { async forVisionTasks() { throw new Error('Offline mode'); } };
export const PoseLandmarker = { async createFromOptions() { throw new Error('Offline mode'); } };
export default {};`;
  writeFileSync(join(outDir, 'virtual/mediapipe-stub.js'), stub);
  writeFileSync(join(outDir, 'virtual/onnx-stub.js'), stub);

  // 3. Bundle OpenFX editor (excluding heavy .mp4/.gif docs videos to keep Vercel ZIP crisp & fast!)
  const fxOut = join(outDir, 'editors/openfx');
  mkdirSync(fxOut, { recursive: true });
  for (const entry of readdirSync(join(rootDir, 'editors/OpenFX-main'))) {
    if (['docs', 'tests', '.git'].includes(entry)) continue;
    cpSync(join(rootDir, 'editors/OpenFX-main', entry), join(fxOut, entry), { recursive: true });
  }
  const fxHtml = readFileSync(join(fxOut, 'index.html'), 'utf8').replace('</body>', `${OPENFX_BRIDGE}</body>`);
  writeFileSync(join(fxOut, 'index.html'), fxHtml);

  // 4. Bundle OpenSFX single-file editor
  const sfxOut = join(outDir, 'editors/opensfx');
  mkdirSync(sfxOut, { recursive: true });
  const sfxHtml = readFileSync(join(rootDir, 'editors/OpenSFX-main/index.html'), 'utf8').replace('</body>', `${OPENSFX_BRIDGE}</body>`);
  writeFileSync(join(sfxOut, 'index.html'), sfxHtml);

  // 5. Bundle OpenSprite editor (transpiling src/*.ts -> src/*.js)
  const spSrcRoot = join(rootDir, 'editors/OpenSprite-main');
  const spOut = join(outDir, 'editors/opensprite');
  mkdirSync(join(spOut, 'src'), { recursive: true });
  cpSync(join(spSrcRoot, 'public'), spOut, { recursive: true });
  for (const f of readdirSync(join(spSrcRoot, 'src'))) {
    const full = join(spSrcRoot, 'src', f);
    if (f.endsWith('.ts')) {
      const stripped = stripTsCompat(readFileSync(full, 'utf8'));
      const js = rewriteTsImportsToJs(stripped, join(spSrcRoot, 'src'));
      writeFileSync(join(spOut, 'src', f.replace(/\.ts$/, '.js')), js);
    } else if (f.endsWith('.css')) {
      cpSync(full, join(spOut, 'src', f));
    }
  }
  const spHtml = readFileSync(join(spSrcRoot, 'index.html'), 'utf8')
    .replace('./src/main.ts', './src/main.js')
    .replace('</head>', `${OPENSPRITE_IMPORTMAP}</head>`);
  writeFileSync(join(spOut, 'index.html'), spHtml);

  // 6. Bundle OpenTile Studio (transpiling art.ts, variation.ts, world.ts, render.ts, mapping.ts, camera.ts -> .js)
  const otSrcRoot = join(rootDir, 'editors/OpenTile-main');
  const otOut = join(outDir, 'editors/opentile');
  mkdirSync(otOut, { recursive: true });
  for (const f of ['art.ts', 'variation.ts', 'world.ts', 'render.ts', 'mapping.ts', 'camera.ts']) {
    const full = join(otSrcRoot, f);
    const stripped = stripTsCompat(readFileSync(full, 'utf8'));
    const js = rewriteTsImportsToJs(stripped, otSrcRoot);
    writeFileSync(join(otOut, f.replace(/\.ts$/, '.js')), js);
  }
  const otEditorHtml = readFileSync(join(rootDir, 'apps/web/opentile-editor.html'), 'utf8')
    .replaceAll('.ts\'', '.js\'');
  writeFileSync(join(otOut, 'index.html'), otEditorHtml);

  // 7. Precompute data/bootstrap.json and static PNG/WAV previews!
  mkdirSync(join(outDir, 'data'), { recursive: true });
  mkdirSync(join(outDir, 'previews'), { recursive: true });

  const assets = getRegistry().map((a) => ({
    ...a,
    defaultPrompt: buildAgentPrompt(a.id, { style: 'duskward', engine: 'godot' }).headlinePrompt
  }));

  for (const asset of assets) {
    if (asset.source === 'opensfx') {
      const gen = generateAnyAsset(asset.id, {}, {});
      if (gen.kind === 'sfx') {
        writeFileSync(join(outDir, 'previews', `${asset.slug}.wav`), gen.wavBytes);
      }
    } else if (asset.source === 'opentile') {
      const gen = generateAnyAsset(asset.id, {}, {});
      if (gen.kind === 'tileset') writeFileSync(join(outDir, 'previews', `${asset.slug}.png`), gen.previewPng);
      else if (gen.kind === 'level') writeFileSync(join(outDir, 'previews', `${asset.slug}.png`), gen.levelPng);
    } else if (asset.source === 'opensprite') {
      const idle = generateAnyAsset(asset.id, { animation: 'idle', frames: 4 }, {});
      const walk = generateAnyAsset(asset.id, { animation: 'walk', frames: 6 }, {});
      if (idle.kind === 'sprite') writeFileSync(join(outDir, 'previews', `${asset.slug}.png`), idle.previewPng);
      if (walk.kind === 'sprite') writeFileSync(join(outDir, 'previews', `${asset.slug}-walk.png`), walk.previewPng);
    } else if (asset.source === 'openfx' && asset.sourceIndex >= 75 && asset.sourceIndex < 118) {
      const gen = generateAnyAsset(asset.id, { frames: 1 }, {});
      if (gen.kind === 'fx') writeFileSync(join(outDir, 'previews', `${asset.slug}.png`), gen.previewPng);
    }
  }

  writeFileSync(
    join(outDir, 'data/bootstrap.json'),
    JSON.stringify(
      {
        version: '0.1.0',
        categories: listCategories(),
        styles: listStyles(),
        assets
      },
      null,
      2
    )
  );

  // 8. Write clean static vercel.json inside dist-vercel
  writeFileSync(
    join(outDir, 'vercel.json'),
    JSON.stringify(
      {
        cleanUrls: false,
        trailingSlash: true
      },
      null,
      2
    )
  );

  // 9. Package dist-vercel into opengamekit-vercel.zip
  const zipEntries: Record<string, Uint8Array> = {};
  function walk(curr: string) {
    for (const name of readdirSync(curr)) {
      const full = join(curr, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else {
        const rel = relative(outDir, full).replace(/\\/g, '/');
        zipEntries[rel] = new Uint8Array(readFileSync(full));
      }
    }
  }
  walk(outDir);

  const zipped = zipSync(zipEntries, { level: 6 });
  writeFileSync(zipPath, zipped);
  console.log(`Built dist-vercel (${Object.keys(zipEntries).length} files) -> ${zipPath} (${(zipped.length / (1024 * 1024)).toFixed(2)} MB)`);
}

buildStaticVercel();
