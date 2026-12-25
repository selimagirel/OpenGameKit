import { installDomCanvasShim, PortableCanvas } from '../../core/src/portable-canvas.ts';
import { hashSeed } from '../../core/src/prng.ts';
import { resolveStyle, styleToFxColors, type GameStyle } from '../../styles/src/index.ts';
import { resolveAsset, type AssetDefinition } from '../../registry/src/index.ts';

installDomCanvasShim();

import { library, render } from '../../../editors/OpenFX-main/effects.js';
import { phaseAt, hits, motion } from '../../../editors/OpenFX-main/motion.js';
import { firstPanel } from '../../../editors/OpenFX-main/panels.js';
import { firstScreen, screenState } from '../../../editors/OpenFX-main/screens.js';
import { firstGun } from '../../../editors/OpenFX-main/guns.js';
import { signature } from '../../../editors/OpenFX-main/finishes.js';
import { scheme } from '../../../editors/OpenFX-main/gui.js';
import { widgets } from '../../../editors/OpenFX-main/hud.js';
import { hud } from '../../../editors/OpenFX-main/ui.js';
import { drawLayout } from '../../../editors/OpenFX-main/layers.js';

export interface FxGenerateOptions {
  preset: string | number;
  style?: string | Partial<GameStyle>;
  useStylePalette?: boolean;
  colors?: string[];
  frames?: number;
  fps?: number;
  resolution?: number;
  scale?: number;
  timing?: number;
  glow?: number;
  density?: number;
  direction?: 'right' | 'left';
  seed?: string | number;
  title?: string;
}

export interface FxAtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  duration: number;
  phase: number;
  anchor: { x: number; y: number };
}

export interface GeneratedFxAsset {
  kind: 'fx';
  asset: AssetDefinition;
  styleId: string;
  seed: number;
  width: number;
  height: number;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  fps: number;
  columns: number;
  rows: number;
  contactFrame: number;
  colors: string[];
  sheetPng: Uint8Array;
  previewPng: Uint8Array;
  framePngs: Uint8Array[];
  atlas: {
    frames: Record<string, FxAtlasFrame>;
    meta: {
      app: string;
      version: string;
      assetId: string;
      image: string;
      size: { w: number; h: number };
      frameSize: { w: number; h: number };
      fps: number;
      contactFrame: number;
      pivot: { x: number; y: number };
      frameTags: { name: string; from: number; to: number; direction: string }[];
    };
  };
  layout?: unknown;
  recipe: Record<string, unknown>;
}

function buildOpenFxState(index: number, opts: FxGenerateOptions, colors: string[], numericSeed: number) {
  const isScreen = index >= firstScreen && index < firstGun;
  const isPanel = index >= firstPanel && index < firstGun;
  const isUiHud = index >= 20 && index < 63;
  return {
    ...(isScreen
      ? {
          game: screenState(),
          finish: signature[index - firstScreen],
          title: (opts.title ?? 'ASHEN KEEP').toUpperCase()
        }
      : {}),
    ...(isPanel
      ? {
          focus: 3,
          health: 80,
          charge: 60,
          xp: 54,
          level: 12,
          reflect: true
        }
      : {}),
    theme: isUiHud ? 'Gilded Navy' : undefined,
    materials: isUiHud ? scheme('Gilded Navy') : undefined,
    mode: index >= firstPanel || (index >= 42 && index < 63) ? 0 : undefined,
    amount: widgets[index - 42]?.[7],
    label: hud[index - 20]?.[4],
    tone: 'color',
    scale: opts.scale ?? 1,
    timing: opts.timing ?? 1,
    fps: opts.fps ?? (index >= firstGun ? 24 : index >= firstScreen ? 12 : index >= 63 ? 18 : 24),
    count: opts.frames ?? (index === 81 ? 1 : index >= firstScreen ? 8 : index >= firstPanel ? 8 : 16),
    seed: (numericSeed % 9973) + 1,
    glow: opts.glow ?? 0.55,
    density: opts.density ?? 0.65,
    colors,
    flip: opts.direction === 'left'
  };
}

function renderSingleFxFrame(
  target: PortableCanvas,
  index: number,
  t: number,
  state: ReturnType<typeof buildOpenFxState>
): unknown {
  if (index >= firstPanel && index < firstGun) {
    return drawLayout(target, index, t, state);
  }
  const src = new PortableCanvas(target.width, target.height);
  const phase = index >= 20 ? t : phaseAt(index, t, state);
  render(src, index, phase, state);
  const ctx = target.getContext('2d')!;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.save();
  if (state.flip) {
    ctx.translate(target.width, 0);
    ctx.scale(-1, 1);
  }
  const pad = index < 10 ? 0 : Math.round((target.width * (1 - state.scale)) / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, pad, pad, target.width - 2 * pad, target.height - 2 * pad);
  ctx.restore();
  return undefined;
}

export function generateFx(opts: FxGenerateOptions): GeneratedFxAsset {
  const asset =
    typeof opts.preset === 'number'
      ? resolveAsset(library[opts.preset]?.name ?? '')
      : resolveAsset(`openfx:${opts.preset}`) ?? resolveAsset(opts.preset);
  if (!asset || asset.source !== 'openfx') {
    throw new Error(`Unknown OpenFX preset: ${opts.preset}`);
  }

  const index = asset.sourceIndex;
  const style = resolveStyle(opts.style);
  const numericSeed = hashSeed(opts.seed ?? 8421);
  const role =
    asset.subCategory === 'attack'
      ? 'danger'
      : asset.subCategory === 'astral'
        ? 'magic'
        : 'primary';

  const colors =
    opts.colors ??
    (opts.useStylePalette
      ? styleToFxColors(style, role)
      : opts.style
        ? styleToFxColors(style, role)
        : [...library[index].colors]);

  const isWide = index >= firstPanel && index < firstGun;
  const isGun = index >= firstGun;
  const frameWidth = isWide ? 320 : isGun ? 160 : opts.resolution ?? asset.resolution?.[0] ?? 128;
  const frameHeight = isWide ? 180 : isGun ? 64 : opts.resolution ?? asset.resolution?.[1] ?? 128;
  const state = buildOpenFxState(index, opts, colors, numericSeed);
  const frameCount = Math.max(1, Math.min(48, state.count));
  const fps = state.fps;

  const columns = isWide ? Math.min(4, frameCount) : Math.min(8, Math.ceil(Math.sqrt(frameCount)));
  const rows = Math.ceil(frameCount / columns);
  const sheet = new PortableCanvas(columns * frameWidth, rows * frameHeight);
  const sheetCtx = sheet.getContext('2d')!;

  const framePngs: Uint8Array[] = [];
  const atlasFrames: Record<string, FxAtlasFrame> = {};
  const durationMs = Math.round(1000 / fps);
  let capturedLayout: unknown = undefined;

  for (let f = 0; f < frameCount; f++) {
    const t = frameCount === 1 ? library[index].peak : (f + 0.5) / frameCount;
    const frameCanvas = new PortableCanvas(frameWidth, frameHeight);
    const layout = renderSingleFxFrame(frameCanvas, index, t, state);
    if (layout && !capturedLayout) capturedLayout = layout;
    framePngs.push(frameCanvas.toPngBytes());

    const col = f % columns;
    const row = Math.floor(f / columns);
    sheetCtx.drawImage(frameCanvas, col * frameWidth, row * frameHeight);

    let anchorX = Math.round(frameWidth / 2);
    let anchorY = Math.round(frameHeight / 2);
    if (index >= 10 && index < 20) {
      const ph = phaseAt(index, t, state);
      const pose = motion(index - 10, ph);
      const s = frameWidth / 128;
      anchorX = Math.round((64 + (state.flip ? -pose.gx : pose.gx)) * s);
      anchorY = Math.round((64 + pose.gy) * s);
    }

    atlasFrames[`${asset.slug}_${String(f).padStart(2, '0')}.png`] = {
      frame: { x: col * frameWidth, y: row * frameHeight, w: frameWidth, h: frameHeight },
      duration: durationMs,
      phase: Number(t.toFixed(4)),
      anchor: { x: anchorX, y: anchorY }
    };
  }

  const peakT = library[index].peak ** (1 / state.timing);
  const previewCanvas = new PortableCanvas(frameWidth, frameHeight);
  renderSingleFxFrame(previewCanvas, index, peakT, state);

  const contactFrame =
    index >= 10 && index < 20
      ? Math.min(frameCount - 1, Math.max(0, Math.round((frameCount - 1) * hits[index - 10] ** (1 / state.timing))))
      : Math.floor(frameCount * library[index].peak);

  return {
    kind: 'fx',
    asset,
    styleId: style.id,
    seed: numericSeed,
    width: sheet.width,
    height: sheet.height,
    frameWidth,
    frameHeight,
    frames: frameCount,
    fps,
    columns,
    rows,
    contactFrame,
    colors,
    sheetPng: sheet.toPngBytes(),
    previewPng: previewCanvas.toPngBytes(),
    framePngs,
    atlas: {
      frames: atlasFrames,
      meta: {
        app: 'OpenGameKit (@opengamekit/fx)',
        version: '0.1.0',
        assetId: asset.id,
        image: `${asset.slug}.png`,
        size: { w: sheet.width, h: sheet.height },
        frameSize: { w: frameWidth, h: frameHeight },
        fps,
        contactFrame,
        pivot: { x: 0.5, y: 0.5 },
        frameTags: [{ name: asset.slug, from: 0, to: frameCount - 1, direction: 'forward' }]
      }
    },
    layout: capturedLayout,
    recipe: {
      generator: '@opengamekit/fx',
      version: '0.1.0',
      assetId: asset.id,
      sourceIndex: index,
      style: style.id,
      seed: numericSeed,
      frames: frameCount,
      fps,
      frameSize: [frameWidth, frameHeight],
      direction: opts.direction ?? 'right',
      scale: state.scale,
      glow: state.glow,
      density: state.density,
      colors
    }
  };
}
