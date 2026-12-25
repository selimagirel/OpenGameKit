import { library as openFxLibrary, render as renderOpenFx } from '/editors/openfx/effects.js';
import { phaseAt as openFxPhaseAt } from '/editors/openfx/motion.js';
import { scene as renderOnyxScene } from '/editors/openfx/performance.js';
import { scheme as openFxScheme } from '/editors/openfx/gui.js';
import { widgets as openFxWidgets } from '/editors/openfx/hud.js';
import { hud as openFxHud } from '/editors/openfx/ui.js';
import { firstGun as openFxFirstGun } from '/editors/openfx/guns.js';
import { zipSync, strToU8 } from '/editors/openfx/fflate.js';

const $ = (id) => document.getElementById(id);

const initialUrlTheme = new URLSearchParams(location.search).get('theme');
const state = {
  data: null,
  staticMode: false,
  category: 'all',
  query: '',
  style: 'original',
  showcaseFxIndex: 10, // Samurai Slash
  theme: initialUrlTheme === 'light' || initialUrlTheme === 'dark' ? initialUrlTheme : (localStorage.getItem('ogk-theme') || 'dark')
};

const defaultUiMaterials = openFxScheme('Gilded Navy');

let audioCtx = null;
const audioCache = new Map();

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('ogk-theme', theme);
  const btn = $('themeToggleBtn');
  if (btn) btn.textContent = theme === 'dark' ? '☀ Light' : '☾ Dark';
}
applyTheme(state.theme);

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

async function copyText(text, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(label);
}

function getPreviewUrl(asset, opts = {}) {
  if (state.staticMode) {
    if (opts.format === 'wav') return `/previews/${asset.slug}.wav`;
    if (opts.animation === 'walk') return `/previews/${asset.slug}-walk.png`;
    return `/previews/${asset.slug}.png`;
  }
  const params = new URLSearchParams({
    asset: asset.id,
    style: state.style
  });
  if (opts.format) params.set('format', opts.format);
  if (opts.animation) params.set('animation', opts.animation);
  return `/api/preview?${params.toString()}`;
}

function buildClientPromptInfo(asset, styleParam) {
  const st = state.data?.styles.find((s) => s.id === styleParam) || { id: 'duskward', name: 'Duskward', audioStyle: 'retro-soft' };
  const fxColors = getFxColorsForStyle(asset.sourceIndex, asset.subCategory, styleParam);
  const baseParams = new URLSearchParams({
    asset: asset.id,
    preset: String(asset.sourceIndex),
    slug: asset.slug,
    style: st.id,
    seed: '8421'
  });
  if (asset.source === 'openfx' && state.style !== 'original') {
    baseParams.set('colors', fxColors.join(','));
  }
  const customizeUrl = `/editors/${asset.source}/?${baseParams.toString()}`;
  const cliCommand = `ogk generate ${asset.id} --style ${st.id} --seed 8421 --engine godot --output ./assets/${asset.category}`;

  let headlinePrompt = asset.defaultPrompt;
  if (!headlinePrompt || styleParam !== 'duskward') {
    if (asset.source === 'openfx' && (asset.subCategory === 'attack' || asset.subCategory === 'astral')) {
      headlinePrompt = `Add this OpenFX ${asset.name} effect to my existing player attack. Match my character's pixel scale and current color palette (${st.name}). Attach the trail to the sword tip (\`weapon-tip\` socket), synchronize it with the attack animation, generate a matching OpenSFX swing sound, and preserve my existing combat logic. Test the result in-game.`;
    } else if (asset.source === 'openfx' && asset.category === 'armory') {
      headlinePrompt = `Equip this OpenFX ${asset.name} weapon (${asset.id}) onto my character's right-hand weapon socket. Adapt its pixel scale to my project's ${st.name} palette, wire up a matching OpenSFX weapon sound on trigger, and keep my existing combat logic intact.`;
    } else if (asset.source === 'openfx') {
      headlinePrompt = `Integrate this OpenFX ${asset.name} interface (${asset.id}) into my game's UI layer using the ${st.name} palette with crisp integer nearest-neighbor scaling and OpenSFX UI feedback, keeping existing gameplay state intact.`;
    } else if (asset.source === 'opensfx') {
      headlinePrompt = `Add this OpenSFX ${asset.name} sound effect (${asset.id}) to my game's ${asset.subCategory} audio events. Generate 4 subtle pitch/warmth variations matching the ${st.audioStyle} audio profile and synchronize playback with the contact frame.`;
    } else if (asset.source === 'opentile') {
      headlinePrompt = `Apply this OpenTile ${asset.name} (${asset.id}) in the ${st.name} palette to my game's world layer while preserving every tile coordinate, alpha silhouette, and collision shape.`;
    } else {
      headlinePrompt = `Integrate this OpenSprite ${asset.name} character rig (${asset.id}) into my actor scene with transparent idle, walk, and attack animations, animated weapon-tip sockets, and OpenSFX footsteps.`;
    }
  }
  return {
    customizeUrl,
    cliCommand,
    prompt: { headlinePrompt, cliCommand }
  };
}

async function fetchPromptInfo(asset) {
  const styleParam = state.style === 'original' ? 'duskward' : state.style;
  if (!state.staticMode) {
    try {
      const res = await fetch(`/api/prompt?asset=${encodeURIComponent(asset.id)}&style=${encodeURIComponent(styleParam)}`);
      if (res.ok) return await res.json();
    } catch {}
  }
  return buildClientPromptInfo(asset, styleParam);
}

async function playAudioCue(asset) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    const key = `${asset.id}|${state.style}`;
    let buf = audioCache.get(key);
    if (!buf) {
      const r = await fetch(getPreviewUrl(asset, { format: 'wav' }));
      buf = await audioCtx.decodeAudioData(await r.arrayBuffer());
      audioCache.set(key, buf);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start();
  } catch {}
}

function getFxColorsForStyle(fxIndex, subCategory, styleId) {
  const fallback = openFxLibrary[fxIndex]?.colors || ['#13151B', '#343845', '#B99A65', '#777C86', '#E2D9C5', '#ffffff'];
  if (!styleId || styleId === 'original' || !state.data) return fallback;
  const st = state.data.styles.find((s) => s.id === styleId);
  if (!st) return fallback;
  const p = st.palette;
  if (st.id === 'one-bit') return [p.ink, p.ink, p.primary, p.primary, p.text, p.text];
  const core = subCategory === 'attack' ? p.danger : subCategory === 'astral' ? p.magic : p.primary;
  return [p.ink, p.shadow, core, p.highlight, p.text, '#ffffff'];
}

function getFxColors(fxIndex, subCategory) {
  return getFxColorsForStyle(fxIndex, subCategory, state.style);
}

function buildOpenFxOpts(fxIndex, subCategory) {
  const isUiHud = fxIndex >= 20 && fxIndex < 63;
  return {
    colors: getFxColors(fxIndex, subCategory),
    seed: 1,
    density: 0.65,
    glow: 0.55,
    scale: 1,
    timing: 1,
    count: 24,
    flip: false,
    rehearsal: true,
    ...(isUiHud
      ? {
          theme: 'Gilded Navy',
          materials: defaultUiMaterials,
          mode: fxIndex >= 42 ? 0 : undefined,
          amount: openFxWidgets[fxIndex - 42]?.[7],
          label: openFxHud[fxIndex - 20]?.[4]
        }
      : {})
  };
}

// ============================================================================
// COMPACT CENTERED ONYX SHOWCASE (384×256 = 2x crisp integer scale of 192×128)
// ============================================================================
const onyxFxLayer = document.createElement('canvas');
onyxFxLayer.width = 128;
onyxFxLayer.height = 128;

function startOnyxShowcase() {
  const canvas = $('onyxCanvas');
  function loop(now) {
    const id = state.showcaseFxIndex;
    const t = (now * 0.00085) % 1;
    const fxState = buildOpenFxOpts(id, 'attack');
    fxState.count = 28;
    const phase = openFxPhaseAt(id, t, fxState);
    renderOpenFx(onyxFxLayer, id, phase, fxState);
    renderOnyxScene(canvas, onyxFxLayer, id, t, fxState);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

async function selectShowcasePreset(fxIndex) {
  state.showcaseFxIndex = fxIndex;
  document.querySelectorAll('#onyxPresetBar .btn').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.fx) === fxIndex);
  });
  if (!state.data) return;
  const asset = state.data.assets.find((a) => a.source === 'openfx' && a.sourceIndex === fxIndex);
  if (!asset) return;
  const info = await fetchPromptInfo(asset);

  $('showcaseName').textContent = asset.name;
  $('showcasePrompt').textContent = info.prompt.headlinePrompt;

  $('showcaseCustomize').onclick = () => openStudio(info.customizeUrl, `${asset.name} — OpenFX`);
  $('showcaseDownload').onclick = () => downloadAsset(asset);
  $('showcaseAgent').onclick = () => openAgentModal(asset, true);
}

// ============================================================================
// ASSET PREVIEWS & CLIENT/SERVER DOWNLOADS
// ============================================================================
const hoveredCanvases = new Set();
const onyxSpriteSheet = new Image();
onyxSpriteSheet.src = '/editors/openfx/onyx.png';

function drawOnyxCharacterCanvas(canvas, t, walking = false) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!onyxSpriteSheet.complete || !onyxSpriteSheet.naturalWidth) return;
  ctx.imageSmoothingEnabled = false;
  const action = walking ? 1 : 2;
  const frame = Math.min(59, Math.floor(t * 60));
  const n = action * 60 + frame;
  ctx.drawImage(onyxSpriteSheet, (n % 20) * 80, Math.floor(n / 20) * 80, 80, 80, 0, 0, 80, 80);
}

function drawLiveOpenFxCanvas(canvas, fxIndex, subCategory, t) {
  const fxState = buildOpenFxOpts(fxIndex, subCategory);
  if (fxIndex >= 10 && fxIndex < 20) {
    const scratch = canvas._scratch || (canvas._scratch = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }));
    const ph = openFxPhaseAt(fxIndex, t, fxState);
    renderOpenFx(scratch, fxIndex, ph, fxState);
    renderOnyxScene(canvas, scratch, fxIndex, t, fxState);
  } else {
    const ph = fxIndex < 20 ? openFxPhaseAt(fxIndex, t, fxState) : t;
    renderOpenFx(canvas, fxIndex, ph, fxState);
  }
}

function tickHoveredCards(now) {
  const t = (now * 0.001) % 1;
  for (const item of hoveredCanvases) {
    if (item.isOnyxChar) drawOnyxCharacterCanvas(item.canvas, t, true);
    else drawLiveOpenFxCanvas(item.canvas, item.fxIndex, item.subCategory, t);
  }
  requestAnimationFrame(tickHoveredCards);
}
requestAnimationFrame(tickHoveredCards);

function drawMinimalWave(canvas, peaks) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#67f7cb';
  const n = peaks.length || 32;
  const bw = 3;
  const gap = Math.floor(w / n);
  peaks.forEach((v, i) => {
    const bh = Math.max(3, Math.round((v / 100) * (h * 0.78)));
    ctx.fillRect(i * gap + 2, Math.round((h - bh) / 2), bw, bh);
  });
}

function openStudio(url, title) {
  $('studioTitle').textContent = title;
  $('studioFrame').src = url;
  $('studioExternal').href = url;
  $('studioBackdrop').classList.add('open');
}

function triggerBlobDownload(filename, bytes, mime = 'application/zip') {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

async function canvasToPngBytes(canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

async function downloadAsset(asset) {
  const styleParam = state.style === 'original' ? 'duskward' : state.style;
  if (!state.staticMode) {
    window.location.href = `/api/download?asset=${encodeURIComponent(asset.id)}&style=${encodeURIComponent(styleParam)}&engine=godot`;
    toast(`Downloading ${asset.name}...`);
    return;
  }

  toast(`Packaging ${asset.name}...`);
  const info = buildClientPromptInfo(asset, styleParam);
  const files = {
    'AGENT_PROMPT.md': strToU8(`# ${asset.name} (${asset.id})\n\n${info.prompt.headlinePrompt}\n\n\`\`\`sh\n${info.cliCommand}\n\`\`\`\n`)
  };

  if (asset.source === 'opensfx') {
    const r = await fetch(getPreviewUrl(asset, { format: 'wav' }));
    files[`${asset.slug}.wav`] = new Uint8Array(await r.arrayBuffer());
  } else if (asset.source === 'openfx' && (asset.sourceIndex < 75 || asset.sourceIndex >= openFxFirstGun)) {
    const idx = asset.sourceIndex;
    const fw = idx >= openFxFirstGun ? 160 : idx >= 63 ? 64 : 128;
    const fh = idx >= openFxFirstGun ? 64 : idx >= 63 ? 64 : 128;
    const frames = 12;
    const cols = 4;
    const rows = 3;
    const sheet = Object.assign(document.createElement('canvas'), { width: cols * fw, height: rows * fh });
    const sctx = sheet.getContext('2d');
    const frameC = Object.assign(document.createElement('canvas'), { width: fw, height: fh });
    const fxState = buildOpenFxOpts(idx, asset.subCategory);
    fxState.rehearsal = false;
    const atlasFrames = {};
    for (let f = 0; f < frames; f++) {
      const t = (f + 0.5) / frames;
      const ph = idx < 20 ? openFxPhaseAt(idx, t, fxState) : t;
      renderOpenFx(frameC, idx, ph, fxState);
      const col = f % cols;
      const row = Math.floor(f / cols);
      sctx.drawImage(frameC, col * fw, row * fh);
      atlasFrames[`${asset.slug}_${f}.png`] = { frame: { x: col * fw, y: row * fh, w: fw, h: fh }, duration: 42 };
    }
    files[`${asset.slug}.png`] = await canvasToPngBytes(sheet);
    files[`${asset.slug}.atlas.json`] = strToU8(JSON.stringify({ frames: atlasFrames, meta: { assetId: asset.id, frameSize: [fw, fh], frames } }, null, 2));
  } else {
    const r = await fetch(getPreviewUrl(asset));
    files[`${asset.slug}.png`] = new Uint8Array(await r.arrayBuffer());
  }

  triggerBlobDownload(`${asset.slug}-${styleParam}.zip`, zipSync(files, { level: 6 }));
}

async function openAgentModal(asset, copyImmediately = false) {
  const info = await fetchPromptInfo(asset);

  $('modalAssetName').textContent = asset.name;
  $('modalAssetId').textContent = asset.id;
  $('modalPromptText').textContent = info.prompt.headlinePrompt;
  $('modalCliText').textContent = info.prompt.cliCommand;

  $('modalCustomizeBtn').onclick = () => {
    $('agentModal').classList.remove('open');
    openStudio(info.customizeUrl, `${asset.name} — ${asset.source.toUpperCase()}`);
  };
  $('modalDownloadBtn').onclick = () => downloadAsset(asset);
  $('modalCopyBtn').onclick = () => copyText(info.prompt.headlinePrompt, `Copied "${asset.name}" prompt`);

  if (copyImmediately) {
    copyText(info.prompt.headlinePrompt, `Copied "${asset.name}" Agent Prompt`);
  }
  $('agentModal').classList.add('open');
}

function buildCard(asset) {
  const card = document.createElement('article');
  card.className = 'magic-card';

  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });

  const preview = document.createElement('div');
  preview.className = 'preview-box';

  if (asset.source === 'opensfx') {
    const box = document.createElement('div');
    box.className = 'wave-box';
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 54;
    drawMinimalWave(c, asset.peaks || []);
    const hint = document.createElement('span');
    hint.className = 'wave-hint';
    hint.textContent = `▶ Audition (${asset.duration}s)`;
    box.append(c, hint);
    preview.append(box);
    preview.onclick = () => playAudioCue(asset);
  } else if (asset.source === 'openfx' && (asset.sourceIndex < 75 || asset.sourceIndex >= openFxFirstGun)) {
    const idx = asset.sourceIndex;
    const isAttack = idx >= 10 && idx < 20;
    const isRelic = idx >= 63 && idx < 75;
    const isGun = idx >= openFxFirstGun;

    const c = document.createElement('canvas');
    if (isAttack) {
      c.width = 192;
      c.height = 128;
      c.style.width = '234px';
      c.style.height = '156px';
    } else if (isRelic) {
      c.width = 64;
      c.height = 64;
      c.style.width = '128px';
      c.style.height = '128px';
    } else if (isGun) {
      c.width = 160;
      c.height = 64;
      c.style.width = '240px';
      c.style.height = '96px';
    } else {
      c.width = 128;
      c.height = 128;
      c.style.width = '144px';
      c.style.height = '144px';
    }

    const peak = openFxLibrary[idx]?.peak ?? 0.45;
    drawLiveOpenFxCanvas(c, idx, asset.subCategory, peak);
    const entry = { canvas: c, fxIndex: idx, subCategory: asset.subCategory, peak };
    preview.addEventListener('mouseenter', () => hoveredCanvases.add(entry));
    preview.addEventListener('mouseleave', () => {
      hoveredCanvases.delete(entry);
      drawLiveOpenFxCanvas(c, idx, asset.subCategory, peak);
    });
    preview.append(c);
    preview.onclick = () => openAgentModal(asset, false);
  } else {
    const img = document.createElement('img');
    img.className = `pixel ${asset.category === 'characters' ? 'char-asset' : 'wide-asset'}`;
    img.loading = 'lazy';
    img.alt = asset.name;
    img.src = getPreviewUrl(asset);
    if (asset.category === 'characters') {
      preview.addEventListener('mouseenter', () => {
        img.src = getPreviewUrl(asset, { animation: 'walk' });
      });
      preview.addEventListener('mouseleave', () => {
        img.src = getPreviewUrl(asset);
      });
    }
    preview.append(img);
    preview.onclick = () => openAgentModal(asset, false);
  }

  const meta = document.createElement('div');
  meta.className = 'card-meta';

  const head = document.createElement('div');
  head.className = 'card-header';
  const name = document.createElement('div');
  name.className = 'card-name';
  name.textContent = asset.name;
  name.onclick = () => openAgentModal(asset, false);
  const src = document.createElement('span');
  src.className = 'card-source';
  src.textContent = asset.source;
  head.append(name, src);

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const bCustom = document.createElement('button');
  bCustom.className = 'btn btn-sm';
  bCustom.textContent = 'Customize';
  bCustom.onclick = async () => {
    const info = await fetchPromptInfo(asset);
    openStudio(info.customizeUrl, `${asset.name} — ${asset.source.toUpperCase()}`);
  };

  const bDown = document.createElement('button');
  bDown.className = 'btn btn-sm';
  bDown.textContent = 'Download';
  bDown.onclick = () => downloadAsset(asset);

  const bAgent = document.createElement('button');
  bAgent.className = 'btn btn-sm btn-accent btn-full';
  bAgent.textContent = 'Use with Agent';
  bAgent.onclick = () => openAgentModal(asset, true);

  actions.append(bCustom, bDown, bAgent);
  meta.append(head, actions);
  card.append(preview, meta);
  return card;
}

function renderGrid() {
  if (!state.data) return;
  const q = state.query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/) : [];

  const ordered = [...state.data.assets].sort((a, b) => {
    const rank = (x) =>
      x.category === 'characters' ? 0 :
      x.subCategory === 'attack' ? 1 :
      x.category === 'armory' ? 2 :
      x.subCategory === 'astral' ? 3 :
      x.category === 'world' ? 4 :
      x.subCategory === 'screen' ? 5 :
      x.category === 'interface' ? 6 : 7;
    return rank(a) - rank(b);
  });

  const filtered = ordered.filter((a) => {
    if (state.category !== 'all' && a.category !== state.category) return false;
    if (!tokens.length) return true;
    const hay = `${a.name} ${a.id} ${a.tags.join(' ')}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });

  const grid = $('assetGrid');
  grid.innerHTML = '';
  filtered.forEach((a) => grid.append(buildCard(a)));
}

function switchView(view) {
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  ['assets', 'skills', 'cli'].forEach((v) => {
    $(`view-${v}`).style.display = v === view ? 'block' : 'none';
  });
}

async function loadBootstrap() {
  try {
    const r = await fetch('/api/bootstrap');
    if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) {
      return await r.json();
    }
  } catch {}
  state.staticMode = true;
  const r2 = await fetch('/data/bootstrap.json');
  return await r2.json();
}

async function init() {
  $('themeToggleBtn').onclick = () => applyTheme(state.theme === 'dark' ? 'light' : 'dark');

  state.data = await loadBootstrap();

  for (const st of state.data.styles) {
    $('styleSelect').add(new Option(st.name, st.id));
  }

  const catBar = $('categoryBar');
  const cats = [
    { id: 'all', label: 'All' },
    { id: 'characters', label: 'Characters' },
    { id: 'effects', label: 'Effects' },
    { id: 'armory', label: 'Armory' },
    { id: 'world', label: 'World' },
    { id: 'interface', label: 'Interface' },
    { id: 'audio', label: 'Audio' }
  ];
  cats.forEach((c) => {
    const b = document.createElement('button');
    b.className = `btn btn-sm ${c.id === 'all' ? 'is-active' : ''}`;
    b.textContent = c.label;
    b.onclick = () => {
      state.category = c.id;
      document.querySelectorAll('#categoryBar .btn').forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      renderGrid();
    };
    catBar.append(b);
  });

  document.querySelectorAll('.nav-item').forEach((b) => {
    b.onclick = () => switchView(b.dataset.view);
  });
  $('brandHome').onclick = () => switchView('assets');

  document.querySelectorAll('#onyxPresetBar .btn').forEach((b) => {
    b.onclick = () => selectShowcasePreset(Number(b.dataset.fx));
  });

  $('searchInput').oninput = (e) => {
    state.query = e.target.value;
    renderGrid();
  };

  $('styleSelect').onchange = (e) => {
    state.style = e.target.value;
    selectShowcasePreset(state.showcaseFxIndex);
    renderGrid();
  };

  $('modalCloseBtn').onclick = () => $('agentModal').classList.remove('open');
  $('agentModal').onclick = (e) => {
    if (e.target === $('agentModal')) $('agentModal').classList.remove('open');
  };
  $('studioClose').onclick = () => {
    $('studioBackdrop').classList.remove('open');
    $('studioFrame').src = 'about:blank';
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('agentModal').classList.remove('open');
      $('studioBackdrop').classList.remove('open');
      $('studioFrame').src = 'about:blank';
    }
  });

  startOnyxShowcase();
  await selectShowcasePreset(10);

  const urlParams = new URLSearchParams(location.search);
  const qTheme = urlParams.get('theme');
  if (qTheme === 'light' || qTheme === 'dark') applyTheme(qTheme);
  const qCat = urlParams.get('cat');
  if (qCat) {
    state.category = qCat;
    document.querySelectorAll('#categoryBar .btn').forEach((x) => {
      x.classList.toggle('is-active', x.textContent.toLowerCase() === qCat);
    });
  }

  renderGrid();
}

init();
