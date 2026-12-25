import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installDomCanvasShim, PortableCanvas } from '../../core/src/portable-canvas.ts';
import { decodePng, type RgbaImage } from '../../core/src/png.ts';
import { resolveStyle, type GameStyle } from '../../styles/src/index.ts';
import { resolveAsset, type AssetDefinition } from '../../registry/src/index.ts';
import { animalPoints, animalPose, animalRest, paintAnimal } from './animal-engine.ts';

installDomCanvasShim();

const pkgDir = dirname(fileURLToPath(import.meta.url));
const onyxSheetPath = join(pkgDir, '../../../editors/OpenFX-main/onyx.png');
const cyclesSheetPath = join(pkgDir, '../../../editors/OpenSprite-main/public/cycles.png');

let cachedOnyx: RgbaImage | null = null;
let cachedCycles: RgbaImage | null = null;

function getOnyxSheet(): RgbaImage {
  if (!cachedOnyx) cachedOnyx = decodePng(new Uint8Array(readFileSync(onyxSheetPath)));
  return cachedOnyx;
}

function getCyclesSheet(): RgbaImage {
  if (!cachedCycles) cachedCycles = decodePng(new Uint8Array(readFileSync(cyclesSheetPath)));
  return cachedCycles;
}

export type SocketMap = Record<string, { x: number; y: number }>;

export interface SpriteGenerateOptions {
  character: string;
  animation?: string;
  clips?: string[];
  frames?: number;
  fps?: number;
  size?: number;
  style?: string | Partial<GameStyle>;
  direction?: 'right' | 'left';
  seed?: string | number;
}

export interface SpriteAtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  duration: number;
  clip: string;
  index: number;
  sockets: SocketMap;
}

export interface GeneratedSpriteAsset {
  kind: 'sprite';
  asset: AssetDefinition;
  styleId: string;
  width: number;
  height: number;
  frameSize: number;
  fps: number;
  clips: string[];
  sheetPng: Uint8Array;
  previewPng: Uint8Array;
  atlas: {
    frames: Record<string, SpriteAtlasFrame>;
    meta: {
      app: string;
      version: string;
      assetId: string;
      image: string;
      size: { w: number; h: number };
      frameSize: { w: number; h: number };
      fps: number;
      pivot: { x: number; y: number };
      sockets: string[];
      frameTags: { name: string; from: number; to: number; direction: string }[];
    };
  };
  recipe: Record<string, unknown>;
}

// Flood-fill exterior matte removal from OpenSprite cels.ts (cycles.png is 3200x1800 = 5x scale of 640x360)
function cutoutExteriorMatte(data: Uint8ClampedArray, w: number, h: number) {
  const n = w * h;
  const state = new Uint8Array(n);
  const queue = new Int32Array(n);
  let count = 0;

  const r0 = data[0];
  const g0 = data[1];
  const b0 = data[2];

  const visit = (i: number) => {
    if (i < 0 || i >= n || state[i]) return;
    const k = i * 4;
    if (
      Math.max(
        Math.abs(data[k] - r0),
        Math.abs(data[k + 1] - g0),
        Math.abs(data[k + 2] - b0)
      ) <= 10
    ) {
      state[i] = 1;
      queue[count++] = i;
    }
  };

  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + (w - 1));
  }
  for (let j = 0; j < count; j++) {
    const i = queue[j];
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
  }

  for (let i = 0; i < n; i++) {
    if (state[i] === 1) data[i * 4 + 3] = 0;
  }
}

function centerCropIntoSquare(src: PortableCanvas, dest: PortableCanvas, paddingRatio = 0.08) {
  const w = src.width;
  const h = src.height;
  const d = src.data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const targetSpan = dest.width * (1 - paddingRatio * 2);
  const scale = targetSpan / Math.max(bw, bh);
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  const dx = Math.round((dest.width - dw) / 2);
  const dy = Math.round((dest.height - dh) / 2);

  const ctx = dest.getContext('2d')!;
  ctx.clearRect(0, 0, dest.width, dest.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, minX, minY, bw, bh, dx, dy, dw, dh);
}

// Extract Sky (cell 0), Ruby (cell 1), or Onyx (cell 2) cel from cycles.png (3200x1800, 5 cols of 640x360 scaled 5x -> 640x360 per cell? Wait: 3200/5 = 640, 1800/5 = 360!)
const CEL_EDGES = [0, 212, 411, 640];

function drawOpenSpriteHeroFrame(
  canvas: PortableCanvas,
  slug: string,
  clip: string,
  phase: number
): SocketMap {
  const size = canvas.width;

  if (slug === 'onyx') {
    const onyx = getOnyxSheet();
    const sheetCanvas = new PortableCanvas(onyx.width, onyx.height);
    sheetCanvas.data.set(onyx.data);
    const rowAction = clip === 'attack' ? 0 : clip === 'run' || clip === 'walk' ? 1 : clip === 'jump' ? 4 : 2;
    const f = Math.min(59, Math.floor(phase * 60));
    const idx = rowAction * 60 + f;
    const sx = (idx % 20) * 80;
    const sy = Math.floor(idx / 20) * 80;

    const raw = new PortableCanvas(80, 80);
    raw.getContext('2d')!.drawImage(sheetCanvas, sx, sy, 80, 80, 0, 0, 80, 80);
    centerCropIntoSquare(raw, canvas, 0.08);
  } else {
    // Sky (cell 0) and Ruby (cell 1) from OpenSprite cycles.png (5x5 grid of 640x360 frames)
    const cycles = getCyclesSheet();
    const cell = slug === 'ruby' ? 1 : 0;
    const isWalk = clip === 'walk' || clip === 'run' || clip === 'attack';
    const celId = isWalk ? 12 + (Math.floor(phase * 13) % 13) : Math.floor(phase * 10) % 10;

    const col = celId % 5;
    const row = Math.floor(celId / 5);
    const x0 = col * 640 + CEL_EDGES[cell];
    const cw = CEL_EDGES[cell + 1] - CEL_EDGES[cell];
    const y0 = row * 360;

    const raw = new PortableCanvas(cw, 360);
    for (let y = 0; y < 360; y++) {
      const srcOff = ((y0 + y) * cycles.width + x0) * 4;
      const dstOff = y * cw * 4;
      raw.data.set(cycles.data.subarray(srcOff, srcOff + cw * 4), dstOff);
    }
    cutoutExteriorMatte(raw.data, cw, 360);
    centerCropIntoSquare(raw, canvas, 0.07);
  }

  const mid = Math.round(size / 2);
  return {
    root: { x: mid, y: Math.round(size * 0.9) },
    head: { x: mid, y: Math.round(size * 0.22) },
    chest: { x: mid, y: Math.round(size * 0.48) },
    'hand-left': { x: Math.round(size * 0.34), y: Math.round(size * 0.52) },
    'hand-right': { x: Math.round(size * 0.68), y: Math.round(size * 0.5) },
    'weapon-grip': { x: Math.round(size * 0.7), y: Math.round(size * 0.5) },
    'weapon-tip': { x: Math.round(size * 0.88), y: Math.round(size * 0.36) },
    'foot-left': { x: Math.round(size * 0.42), y: Math.round(size * 0.9) },
    'foot-right': { x: Math.round(size * 0.58), y: Math.round(size * 0.9) }
  };
}

function drawAnimalFrame(
  canvas: PortableCanvas,
  species: 'fox' | 'cat',
  clip: string,
  phase: number,
  style?: GameStyle
): SocketMap {
  const size = canvas.width;
  const clipTitle =
    clip === 'run'
      ? 'Run'
      : clip === 'walk'
        ? 'Walk'
        : clip === 'jump'
          ? 'Jump'
          : clip === 'pounce' || clip === 'attack'
            ? 'Pounce'
            : 'Idle';
  const pose = animalPose(clipTitle, phase);
  const pts = animalPoints(animalRest, pose);

  let paletteOverride: string[] | undefined;
  if (style && style.id === 'one-bit') {
    const p = style.palette;
    paletteOverride = [p.ink, p.ink, p.text, p.text, p.text, p.text, p.ink];
  } else if (style && style.id === 'handheld-green') {
    const p = style.palette;
    paletteOverride = [p.ink, p.shadow, p.surface, p.highlight, p.text, p.text, p.ink];
  }

  const raw = new PortableCanvas(160, 160);
  paintAnimal(
    raw.getContext('2d')! as unknown as CanvasRenderingContext2D,
    species,
    pts,
    phase * Math.PI * 2,
    1,
    0,
    10,
    paletteOverride
  );
  centerCropIntoSquare(raw, canvas, 0.1);

  const scale = size / 128;
  const sc = (p: { x: number; y: number }) => ({
    x: Math.round(p.x * scale),
    y: Math.round(p.y * scale)
  });
  return {
    root: sc(pts[0]),
    head: sc(pts[2]),
    chest: sc(pts[1]),
    'hand-left': sc(pts[10]),
    'hand-right': sc(pts[6]),
    'weapon-grip': sc(pts[2]),
    'weapon-tip': sc({ x: pts[2].x + 12, y: pts[2].y }),
    'foot-left': sc(pts[18]),
    'foot-right': sc(pts[14])
  };
}

export function generateSprite(opts: SpriteGenerateOptions): GeneratedSpriteAsset {
  const asset = resolveAsset(opts.character.includes(':') ? opts.character : `opensprite:character/${opts.character}`);
  if (!asset || asset.source !== 'opensprite') {
    throw new Error(`Unknown OpenSprite character: ${opts.character}`);
  }

  const style = resolveStyle(opts.style);
  const frameSize = opts.size ?? 96;
  const framesPerClip = Math.max(4, Math.min(24, opts.frames ?? 10));
  const fps = opts.fps ?? 12;
  const requestedClips = opts.clips?.length ? opts.clips : [opts.animation ?? 'idle'];
  const flip = opts.direction === 'left';

  const sheet = new PortableCanvas(framesPerClip * frameSize, requestedClips.length * frameSize);
  const sheetCtx = sheet.getContext('2d')!;
  const atlasFrames: Record<string, SpriteAtlasFrame> = {};
  const frameTags: { name: string; from: number; to: number; direction: string }[] = [];
  const durationMs = Math.round(1000 / fps);

  let previewPng: Uint8Array | null = null;
  let globalIndex = 0;

  requestedClips.forEach((clipName, row) => {
    const cleanClip = clipName.toLowerCase();
    const fromIdx = globalIndex;

    for (let f = 0; f < framesPerClip; f++) {
      const phase = f / framesPerClip;
      const rawFrame = new PortableCanvas(frameSize, frameSize);
      let sockets: SocketMap;

      if (asset.slug === 'fox' || asset.slug === 'cat') {
        sockets = drawAnimalFrame(rawFrame, asset.slug, cleanClip, phase, opts.style ? style : undefined);
      } else {
        sockets = drawOpenSpriteHeroFrame(rawFrame, asset.slug, cleanClip, phase);
      }

      const finalFrame = new PortableCanvas(frameSize, frameSize);
      const fCtx = finalFrame.getContext('2d')!;
      if (flip) {
        fCtx.save();
        fCtx.translate(frameSize, 0);
        fCtx.scale(-1, 1);
        fCtx.drawImage(rawFrame, 0, 0);
        fCtx.restore();
        const flipped: SocketMap = {};
        for (const [k, pt] of Object.entries(sockets)) {
          flipped[k] = { x: frameSize - pt.x, y: pt.y };
        }
        sockets = flipped;
      } else {
        fCtx.drawImage(rawFrame, 0, 0);
      }

      if (!previewPng && f === 0) {
        previewPng = finalFrame.toPngBytes();
      }

      sheetCtx.drawImage(finalFrame, f * frameSize, row * frameSize);
      atlasFrames[`${asset.slug}_${cleanClip}_${String(f).padStart(2, '0')}.png`] = {
        frame: { x: f * frameSize, y: row * frameSize, w: frameSize, h: frameSize },
        duration: durationMs,
        clip: cleanClip,
        index: f,
        sockets
      };
      globalIndex++;
    }

    frameTags.push({
      name: cleanClip,
      from: fromIdx,
      to: globalIndex - 1,
      direction: 'forward'
    });
  });

  return {
    kind: 'sprite',
    asset,
    styleId: style.id,
    width: sheet.width,
    height: sheet.height,
    frameSize,
    fps,
    clips: requestedClips,
    sheetPng: sheet.toPngBytes(),
    previewPng: previewPng ?? sheet.toPngBytes(),
    atlas: {
      frames: atlasFrames,
      meta: {
        app: 'OpenGameKit (@opengamekit/sprites)',
        version: '0.1.0',
        assetId: asset.id,
        image: `${asset.slug}-sheet.png`,
        size: { w: sheet.width, h: sheet.height },
        frameSize: { w: frameSize, h: frameSize },
        fps,
        pivot: { x: 0.5, y: 0.9 },
        sockets: asset.sockets ?? [],
        frameTags
      }
    },
    recipe: {
      generator: '@opengamekit/sprites',
      version: '0.1.0',
      assetId: asset.id,
      style: style.id,
      clips: requestedClips,
      framesPerClip,
      fps,
      frameSize,
      direction: opts.direction ?? 'right'
    }
  };
}
