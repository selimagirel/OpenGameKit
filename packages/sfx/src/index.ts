import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRng, hashSeed } from '../../core/src/prng.ts';
import { resolveStyle, styleToAudioTweaks, type GameStyle } from '../../styles/src/index.ts';
import { resolveAsset, slugify, type AssetDefinition } from '../../registry/src/index.ts';

const pkgDir = dirname(fileURLToPath(import.meta.url));
const scriptsDir = join(pkgDir, '../../../editors/OpenSFX-main/skills/opensfx/scripts');
const scoresData = JSON.parse(readFileSync(join(scriptsDir, 'scores.json'), 'utf8')) as [string, string, unknown][];
const engineSource = readFileSync(join(scriptsDir, 'engine.js'), 'utf8');

const engineApi = vm.runInNewContext(
  `${engineSource}\n;({defaults, fields, render, score, arrange, wav, SR})`,
  { TextEncoder }
) as {
  defaults: Record<string, number>;
  fields: Record<string, [string, number, number, unknown]>;
  render: (rows: unknown, p: Record<string, number>) => Float32Array;
  score: (events: unknown) => unknown;
  arrange: (name: string, original: unknown) => unknown;
  wav: (samples: Float32Array) => Uint8Array;
  SR: number;
};

export interface SfxGenerateOptions {
  preset: string;
  style?: string | Partial<GameStyle>;
  tweaks?: Record<string, number>;
  seed?: string | number;
}

export interface GeneratedSfxAsset {
  kind: 'sfx';
  asset: AssetDefinition;
  styleId: string;
  seed: number;
  sampleRate: number;
  duration: number;
  peaks: number[];
  parameters: Record<string, number>;
  samples: Float32Array;
  wavBytes: Uint8Array;
  presetJson: {
    version: 1;
    sound: string;
    assetId: string;
    style: string;
    seed: number;
    p: Record<string, number>;
    locks: string[];
  };
}

function clampParam(key: string, val: number): number {
  const spec = engineApi.fields[key];
  if (!spec) throw new Error(`Unknown OpenSFX parameter: ${key}`);
  return Math.max(spec[1], Math.min(spec[2], Math.round(val)));
}

export function generateSfx(opts: SfxGenerateOptions): GeneratedSfxAsset {
  const asset = resolveAsset(`opensfx:${opts.preset}`) ?? resolveAsset(opts.preset);
  if (!asset || asset.source !== 'opensfx') {
    throw new Error(`Unknown OpenSFX sound preset: ${opts.preset}`);
  }
  const entry = scoresData[asset.sourceIndex] ?? scoresData.find(([, n]) => slugify(n) === asset.slug);
  if (!entry) throw new Error(`Score entry missing for ${asset.id}`);

  const style = resolveStyle(opts.style);
  const numericSeed = hashSeed(opts.seed ?? 42);
  const styleTweaks = opts.style ? styleToAudioTweaks(style) : {};
  const merged: Record<string, number> = { ...engineApi.defaults };

  for (const [k, v] of Object.entries({ ...styleTweaks, ...(opts.tweaks ?? {}) })) {
    if (Object.hasOwn(engineApi.fields, k)) {
      merged[k] = clampParam(k, v);
    }
  }

  const [, soundName, rawNotes] = entry;
  const rows = engineApi.score(engineApi.arrange(soundName, rawNotes));
  const samples = engineApi.render(rows, merged);
  const wavBytes = new Uint8Array(engineApi.wav(samples));

  const peaks = Array(32).fill(0);
  for (let i = 0; i < samples.length; i++) {
    const bin = Math.min(31, Math.floor((i * 32) / samples.length));
    const amp = Math.round(Math.abs(samples[i]) * 100);
    if (amp > peaks[bin]) peaks[bin] = amp;
  }

  return {
    kind: 'sfx',
    asset,
    styleId: style.id,
    seed: numericSeed,
    sampleRate: engineApi.SR,
    duration: Number((samples.length / engineApi.SR).toFixed(3)),
    peaks,
    parameters: merged,
    samples,
    wavBytes,
    presetJson: {
      version: 1,
      sound: soundName,
      assetId: asset.id,
      style: style.id,
      seed: numericSeed,
      p: merged,
      locks: []
    }
  };
}

export interface SfxVariationOptions {
  preset: string;
  count?: number;
  amount?: number;
  pitchRange?: number;
  locks?: string[];
  style?: string | Partial<GameStyle>;
  seed?: string | number;
}

export function generateSfxVariations(opts: SfxVariationOptions): GeneratedSfxAsset[] {
  const count = Math.max(1, Math.min(24, opts.count ?? 6));
  const amount = Math.max(0.05, Math.min(1, opts.amount ?? 0.35));
  const pitchSemitones = opts.pitchRange !== undefined ? Math.max(1, Math.round(opts.pitchRange * 24)) : Math.max(1, Math.round(4 * amount));
  const locks = new Set(opts.locks ?? ['arp', 'short']);
  const base = generateSfx({ preset: opts.preset, style: opts.style, seed: opts.seed });
  const rng = createRng(opts.seed ?? 42);

  const results: GeneratedSfxAsset[] = [];
  for (let i = 0; i < count; i++) {
    const vrng = rng.fork(`take-${i}`);
    const tweaks: Record<string, number> = { ...base.parameters };
    if (!locks.has('pitch')) tweaks.pitch = clampParam('pitch', base.parameters.pitch + vrng.int(-pitchSemitones, pitchSemitones));
    if (!locks.has('speed')) tweaks.speed = clampParam('speed', base.parameters.speed + vrng.int(-Math.round(18 * amount), Math.round(18 * amount)));
    if (!locks.has('warmth')) tweaks.warmth = clampParam('warmth', base.parameters.warmth + vrng.int(-Math.round(20 * amount), Math.round(20 * amount)));
    if (!locks.has('tail')) tweaks.tail = clampParam('tail', base.parameters.tail + vrng.int(-Math.round(16 * amount), Math.round(16 * amount)));
    if (!locks.has('punch')) tweaks.punch = clampParam('punch', base.parameters.punch + vrng.int(0, Math.round(22 * amount)));

    results.push(
      generateSfx({
        preset: base.asset.id,
        style: opts.style,
        tweaks,
        seed: `${opts.seed ?? 42}:${i}`
      })
    );
  }
  return results;
}
