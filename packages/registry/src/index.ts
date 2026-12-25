import {
  RAW_FX_ENTRIES,
  RAW_SFX_ENTRIES,
  RAW_TILE_MODES,
  RAW_TILE_SKINS,
  RAW_TILE_THEMES
} from './catalog-data.ts';
import { resolveStyle, type GameStyle } from '../../styles/src/index.ts';

export type AssetSource = 'openfx' | 'opensfx' | 'opentile' | 'opensprite';
export type AssetCategory = 'world' | 'characters' | 'effects' | 'armory' | 'interface' | 'audio';
export type AssetKind = 'animation' | 'sprite' | 'tileset' | 'level' | 'screen' | 'ui-component' | 'sound';

export interface ParameterSpec {
  type: 'number' | 'integer' | 'boolean' | 'string' | 'enum';
  default: number | boolean | string;
  min?: number;
  max?: number;
  unit?: string;
  options?: string[];
  description: string;
}

export interface LicenseInfo {
  id: 'MIT' | 'Selim.py-Artwork';
  name: string;
  author: string;
  attributionRequired: boolean;
  redistributable: boolean;
  notice?: string;
}

export interface AssetDefinition {
  id: string;
  slug: string;
  aliases: string[];
  version: string;
  name: string;
  description: string;
  source: AssetSource;
  sourceIndex: number;
  category: AssetCategory;
  subCategory: string;
  type: AssetKind;
  tags: string[];
  resolution: [number, number] | null;
  frames?: number;
  fps?: number;
  duration?: number;
  peak?: number;
  peaks?: number[];
  colors: string[];
  procedural: boolean;
  animated: boolean;
  sockets?: string[];
  clips?: string[];
  companionSound?: string;
  companionEffect?: string;
  supports: {
    palette: boolean;
    seed: boolean;
    direction: boolean;
    transparent: boolean;
    layers: boolean;
    variations: boolean;
  };
  parameters: Record<string, ParameterSpec>;
  exports: string[];
  license: LicenseInfo;
  route: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const MIT_LICENSE: LicenseInfo = {
  id: 'MIT',
  name: 'MIT License',
  author: 'Selim.py',
  attributionRequired: false,
  redistributable: true
};

const AUTHORED_SPRITE_LICENSE: LicenseInfo = {
  id: 'Selim.py-Artwork',
  name: 'Selim.py Supplied Character Artwork',
  author: 'Selim.py',
  attributionRequired: true,
  redistributable: false,
  notice: 'Original character sheet © Selim.py. Authorized for OpenSprite/OpenFX editor previews; use procedural rigs or your own artwork for commercial redistribution.'
};

const COMPANION_SFX_MAP: Record<string, string> = {
  'samurai-slash': 'opensfx:combat/moonblade',
  'sword-slash': 'opensfx:combat/moonblade',
  'dash': 'opensfx:sci-fi/phase-dash',
  'dash-strike': 'opensfx:combat/heavy-crit',
  'gunshot': 'opensfx:weapons/arcade-pistol',
  'ground-pound': 'opensfx:combat/ground-slam',
  'arrow-shot': 'opensfx:weapons/bow-release',
  'fireball': 'opensfx:magic/cinder-orb',
  'fire-fist': 'opensfx:magic/cinder-orb',
  'boomerang': 'opensfx:combat/moonblade',
  'coin-collect': 'opensfx:pickups/star-coin',
  'heart-restore': 'opensfx:player/heart-bloom',
  'storm-caller': 'opensfx:magic/thunderbolt',
  'solar-flare': 'opensfx:destruction/bomb-blast',
  'rune-gate': 'opensfx:magic/portal'
};

function buildRegistry(): AssetDefinition[] {
  const list: AssetDefinition[] = [];

  // 1. OpenFX (133 verified presets)
  for (const fx of RAW_FX_ENTRIES) {
    const slug = slugify(fx.name);
    const id = `openfx:${fx.subCategory}/${slug}`;
    const aliases: string[] = [`openfx:${slug}`];
    if (fx.subCategory === 'hud') aliases.push(`openfx:ui/${slug}`);
    if (slug === 'guild-satchel') aliases.push('openfx:screen/inventory', 'openfx:ui/inventory');
    if (slug === 'night-market') aliases.push('openfx:screen/shop');
    if (slug === 'ember-forge') aliases.push('openfx:screen/crafting');
    if (slug === 'unit-record') aliases.push('openfx:screen/character-stats');
    if (slug === 'wayfinder') aliases.push('openfx:screen/map');
    if (slug === 'relic-draft') aliases.push('openfx:screen/reward-selection');
    if (slug === 'hero-maker') aliases.push('openfx:screen/character-creation');
    if (slug === 'formation') aliases.push('openfx:screen/party-formation');
    if (slug === 'fighter-select') aliases.push('openfx:screen/character-select');
    if (slug === 'daily-gifts') aliases.push('openfx:screen/daily-rewards');
    if (slug === 'affinity') aliases.push('openfx:screen/npc-affinity');
    if (slug === 'ready-room') aliases.push('openfx:screen/multiplayer-lobby');
    if (slug === 'winter-oath') aliases.push('openfx:armory/longsword', 'openfx:weapon/longsword');
    if (slug === 'solar-flare') aliases.push('openfx:fx/hit-spark', 'openfx:attack/hit-spark');

    const isScreenOrPanel = fx.subCategory === 'screen' || fx.subCategory === 'panel';
    const duration = Number(((fx.frames || 1) / (fx.fps || 12)).toFixed(2));
    const companionSound = COMPANION_SFX_MAP[slug] ?? (
      fx.category === 'armory'
        ? fx.index >= 118
          ? 'opensfx:weapons/pulse-carbine'
          : 'opensfx:combat/moonblade'
        : isScreenOrPanel
          ? 'opensfx:interface/confirm'
          : 'opensfx:magic/cinder-orb'
    );

    list.push({
      id,
      slug,
      aliases,
      version: '1.0.0',
      name: fx.name,
      description: `${fx.name} (${fx.roleType}) — procedural pixel-art ${fx.subCategory} preset from OpenFX.`,
      source: 'openfx',
      sourceIndex: fx.index,
      category: fx.category,
      subCategory: fx.subCategory,
      type: fx.type,
      tags: [
        fx.subCategory,
        slugify(fx.roleType),
        ...slug.split('-'),
        fx.category === 'effects' ? 'vfx' : fx.category === 'armory' ? 'weapon' : 'ui'
      ],
      resolution: fx.resolution,
      frames: fx.frames,
      fps: fx.fps,
      duration,
      peak: fx.peak,
      colors: fx.colors,
      procedural: true,
      animated: fx.frames > 1,
      companionSound,
      supports: {
        palette: true,
        seed: true,
        direction: !isScreenOrPanel,
        transparent: !isScreenOrPanel,
        layers: isScreenOrPanel,
        variations: true
      },
      parameters: {
        frames: { type: 'integer', default: fx.frames, min: 1, max: 48, unit: 'frames', description: 'Number of animation frames' },
        fps: { type: 'integer', default: fx.fps, min: 6, max: 60, unit: 'fps', description: 'Playback frame rate' },
        resolution: { type: 'integer', default: fx.resolution[0], min: 32, max: 320, unit: 'px', description: 'Square canvas size (or width for screens)' },
        scale: { type: 'number', default: 1, min: 0.4, max: 1.0, description: 'Effect scale multiplier within frame' },
        glow: { type: 'number', default: 0.55, min: 0, max: 2.0, description: 'Pixel radiance & bloom intensity' },
        density: { type: 'number', default: 0.65, min: 0, max: 2.0, description: 'Secondary particle & shard count' },
        direction: { type: 'enum', default: 'right', options: ['right', 'left'], description: 'Horizontal facing direction' },
        seed: { type: 'integer', default: 1, min: 1, max: 999999, description: 'Deterministic particle seed' }
      },
      exports: isScreenOrPanel
        ? ['png', 'layered-zip', 'layout-json', 'godot', 'phaser', 'canvas']
        : ['png', 'spritesheet', 'atlas-json', 'godot', 'phaser', 'canvas', 'unity'],
      license: MIT_LICENSE,
      route: `/assets/openfx/${fx.subCategory}/${slug}`
    });
  }

  // 2. OpenSFX (72 verified retro chip sound cues)
  for (const sfx of RAW_SFX_ENTRIES) {
    const groupSlug = slugify(sfx.group);
    const slug = slugify(sfx.name);
    const id = `opensfx:${groupSlug}/${slug}`;
    const aliases: string[] = [`opensfx:${slug}`];
    if (slug === 'moonblade') aliases.push('opensfx:combat/sword-swing', 'opensfx:sword-swing');
    if (slug === 'stone-step') aliases.push('opensfx:movement/footstep', 'opensfx:footstep');
    if (slug === 'confirm') aliases.push('opensfx:interface/ui-confirm', 'opensfx:ui-confirm');
    if (slug === 'heavy-crit') aliases.push('opensfx:combat/hit-impact', 'opensfx:hit-impact');

    list.push({
      id,
      slug,
      aliases,
      version: '1.0.0',
      name: sfx.name,
      description: `${sfx.name} — 4-voice 48 kHz procedural retro sound cue in ${sfx.group} (${sfx.duration}s).`,
      source: 'opensfx',
      sourceIndex: sfx.index,
      category: 'audio',
      subCategory: groupSlug,
      type: 'sound',
      tags: ['audio', 'sfx', 'retro', 'chip', 'wav', groupSlug, ...slug.split('-')],
      resolution: null,
      duration: sfx.duration,
      peaks: sfx.peaks,
      colors: ['#67f7cb', '#65dfff', '#bc97ff'],
      procedural: true,
      animated: true,
      supports: {
        palette: false,
        seed: true,
        direction: false,
        transparent: false,
        layers: false,
        variations: true
      },
      parameters: {
        pitch: { type: 'integer', default: 0, min: -12, max: 12, unit: 'st', description: 'Transpose in semitones' },
        speed: { type: 'integer', default: 100, min: 55, max: 170, unit: '%', description: 'Playback tempo percentage' },
        bend: { type: 'integer', default: 0, min: -24, max: 24, unit: 'st', description: 'Pitch slide across duration' },
        attack: { type: 'integer', default: 0, min: 0, max: 32, unit: 'ms', description: 'Attack fade-in duration' },
        tail: { type: 'integer', default: 100, min: 20, max: 150, unit: '%', description: 'Envelope decay multiplier' },
        punch: { type: 'integer', default: 0, min: 0, max: 100, unit: '%', description: 'Initial transient boost' },
        warmth: { type: 'integer', default: 38, min: 0, max: 100, unit: '%', description: '2-pole low-pass warmth filter' },
        echo: { type: 'integer', default: 0, min: 0, max: 100, unit: '%', description: '3-tap retro echo tail' }
      },
      exports: ['wav', 'opensfx-json', 'variations-zip', 'godot', 'phaser', 'canvas'],
      license: MIT_LICENSE,
      route: `/assets/opensfx/${groupSlug}/${slug}`
    });
  }

  // 3. OpenTile (7 procedural 47-mask tilesets + 5 variation packs + 5 procedural level generators)
  for (const theme of RAW_TILE_THEMES) {
    const slug = slugify(theme.name);
    const id = `opentile:terrain/${slug}`;
    const aliases = [`opentile:${slug}`];
    if (slug === 'moss-cavern') aliases.push('opentile:terrain/mossy-dungeon', 'opentile:mossy-dungeon');
    if (slug === 'stone-crypt') aliases.push('opentile:terrain/dungeon', 'opentile:dungeon');

    list.push({
      id,
      slug,
      aliases,
      version: '1.0.0',
      name: `${theme.name} Tileset`,
      description: `47-mask auto-tiling ${theme.pattern.toLowerCase()} atlas with hazards, props, emissive mask, and 5-pass geometry-preserving variations.`,
      source: 'opentile',
      sourceIndex: theme.index,
      category: 'world',
      subCategory: 'terrain',
      type: 'tileset',
      tags: ['tileset', 'autotile', 'terrain', 'world', slugify(theme.pattern), ...slug.split('-')],
      resolution: [256, 320],
      frames: 1,
      fps: 1,
      colors: theme.colors,
      procedural: true,
      animated: false,
      supports: {
        palette: true,
        seed: true,
        direction: false,
        transparent: true,
        layers: true,
        variations: true
      },
      parameters: {
        tileSize: { type: 'integer', default: 32, min: 16, max: 128, unit: 'px', description: 'Square tile size (16, 32, 64, 128)' },
        skin: { type: 'enum', default: 'Original', options: RAW_TILE_SKINS, description: 'Five-pass surface variation theme' },
        pass: { type: 'integer', default: 5, min: 0, max: 5, description: 'Variation pipeline stage (0..5)' },
        texture: { type: 'integer', default: 32, min: 0, max: 100, description: 'Surface detail density' },
        dither: { type: 'boolean', default: false, description: 'Ordered 4x4 Bayer dithering' },
        seed: { type: 'string', default: `Foundry 0${theme.index + 1}`, description: 'Deterministic terrain seed' }
      },
      exports: ['png', 'emissive-png', 'normal-png', 'godot-tres', 'tiled-tmj', 'recipe-json'],
      license: MIT_LICENSE,
      route: `/assets/opentile/terrain/${slug}`
    });
  }

  // Dedicated 1-Bit World Tileset preset
  list.push({
    id: 'opentile:terrain/one-bit-crypt',
    slug: 'one-bit-crypt',
    aliases: ['opentile:one-bit', 'opentile:terrain/one-bit'],
    version: '1.0.0',
    name: 'One-Bit Crypt Tileset',
    description: 'Stark two-color obsidian & bone 47-mask auto-tiling dungeon world with crisp 1 px bevels, spikes, platforms, and pillars.',
    source: 'opentile',
    sourceIndex: 2,
    category: 'world',
    subCategory: 'terrain',
    type: 'tileset',
    tags: ['tileset', '1-bit', 'one-bit', 'monochrome', 'dungeon', 'world'],
    resolution: [288, 176],
    frames: 1,
    fps: 1,
    colors: ['#0B0B0E', '#F0EAD6'],
    procedural: true,
    animated: false,
    supports: {
      palette: true,
      seed: true,
      direction: false,
      transparent: true,
      layers: true,
      variations: true
    },
    parameters: {
      tileSize: { type: 'integer', default: 16, min: 16, max: 64, unit: 'px', description: 'Square tile size' },
      pass: { type: 'integer', default: 5, min: 0, max: 5, description: 'Variation pipeline stage (0..5)' },
      seed: { type: 'string', default: 'OneBit-01', description: 'Deterministic terrain seed' }
    },
    exports: ['png', 'emissive-png', 'godot-tres', 'tiled-tmj', 'recipe-json'],
    license: MIT_LICENSE,
    route: '/assets/opentile/terrain/one-bit-crypt'
  });

  RAW_TILE_MODES.forEach((modeName, modeIdx) => {
    const slug = slugify(modeName);
    const theme = RAW_TILE_THEMES[modeIdx % RAW_TILE_THEMES.length];
    list.push({
      id: `opentile:level/${slug}`,
      slug,
      aliases: [`opentile:map/${slug}`],
      version: '1.0.0',
      name: `${modeName} Generator`,
      description: `Procedural ${modeName.toLowerCase()} level generator with automatic Start-to-Exit reachability verification (solve()), collision matrix, and decorative props.`,
      source: 'opentile',
      sourceIndex: 100 + modeIdx,
      category: 'world',
      subCategory: 'level',
      type: 'level',
      tags: ['level', 'map', 'procedural', 'collision', ...slug.split('-')],
      resolution: [44 * 16, 19 * 16],
      frames: 1,
      fps: 1,
      colors: theme.colors,
      procedural: true,
      animated: false,
      supports: {
        palette: true,
        seed: true,
        direction: false,
        transparent: false,
        layers: true,
        variations: true
      },
      parameters: {
        width: { type: 'integer', default: 44, min: 16, max: 120, unit: 'tiles', description: 'Map width in tiles' },
        height: { type: 'integer', default: 19, min: 12, max: 80, unit: 'tiles', description: 'Map height in tiles' },
        tileSize: { type: 'integer', default: 16, min: 16, max: 64, unit: 'px', description: 'Tile size in pixels' },
        rooms: { type: 'integer', default: 8, min: 3, max: 24, description: 'Target room or platform segment count' },
        seed: { type: 'string', default: `AshenKeep-${modeIdx + 1}`, description: 'Deterministic map seed' }
      },
      exports: ['level-png', 'tiled-tmj', 'godot-json', 'ldtk-json', 'collision-csv'],
      license: MIT_LICENSE,
      route: `/assets/opentile/level/${slug}`
    });
  });

  // 4. OpenSprite (Procedural & Starter Characters with Sockets and Standard Animation Clips)
  const STANDARD_SOCKETS = [
    'root',
    'head',
    'chest',
    'hand-left',
    'hand-right',
    'weapon-grip',
    'weapon-tip',
    'foot-left',
    'foot-right'
  ];
  const HUMANOID_CLIPS = ['idle', 'walk', 'run', 'jump', 'attack', 'hurt'];
  const ANIMAL_CLIPS = ['idle', 'walk', 'run', 'jump', 'pounce'];

  const spriteCharacters: {
    slug: string;
    name: string;
    subCategory: string;
    procedural: boolean;
    colors: string[];
    clips: string[];
    description: string;
    sourceIndex: number;
    aliases: string[];
  }[] = [
    {
      slug: 'onyx',
      name: 'Onyx',
      subCategory: 'humanoid',
      procedural: false,
      colors: ['#14121d', '#2b2640', '#6523dc', '#aa5bff', '#ffd46a', '#f6f5fa'],
      clips: HUMANOID_CLIPS,
      description: 'OpenSprite & OpenFX signature hero rigged on a 19-joint skeleton with Idle, Walk, Run, Jump, and Attack clips.',
      sourceIndex: 2,
      aliases: ['opensprite:onyx', 'opensprite:character/hero', 'opensprite:hero']
    },
    {
      slug: 'sky',
      name: 'Sky',
      subCategory: 'humanoid',
      procedural: false,
      colors: ['#141b29', '#27476e', '#3f8efc', '#87bfff', '#ffd166', '#f8f9fa'],
      clips: HUMANOID_CLIPS,
      description: 'OpenSprite starter hero rigged for 19-joint motion retargeting, 10-frame Idle, and 13-frame Walk cycles.',
      sourceIndex: 0,
      aliases: ['opensprite:sky']
    },
    {
      slug: 'ruby',
      name: 'Ruby',
      subCategory: 'humanoid',
      procedural: false,
      colors: ['#210f1a', '#591535', '#c9184a', '#ff758f', '#ffd6a5', '#fff0f3'],
      clips: HUMANOID_CLIPS,
      description: 'OpenSprite starter heroine featuring 10-frame Idle, 13-frame reference Walk cycle, and 19-joint retargeting.',
      sourceIndex: 1,
      aliases: ['opensprite:ruby']
    },
    {
      slug: 'fox',
      name: 'Fox',
      subCategory: 'animal',
      procedural: true,
      colors: ['#271b32', '#8d392d', '#e36229', '#ff993c', '#ffcc64', '#ffe2af'],
      clips: ANIMAL_CLIPS,
      description: 'OpenSprite procedural 23-joint quadruped rig with 4-link articulated tail, planted paw contacts, Run and Pounce clips.',
      sourceIndex: 4,
      aliases: ['opensprite:animal/fox']
    },
    {
      slug: 'cat',
      name: 'Cat',
      subCategory: 'animal',
      procedural: true,
      colors: ['#100e22', '#231d3e', '#352d55', '#4c517f', '#7196b3', '#61ffdb'],
      clips: ANIMAL_CLIPS,
      description: 'OpenSprite procedural 23-joint feline rig with luminous cyan eyes, four-beat walk, gallop run, and pounce.',
      sourceIndex: 3,
      aliases: ['opensprite:animal/cat']
    }
  ];

  for (const ch of spriteCharacters) {
    list.push({
      id: `opensprite:character/${ch.slug}`,
      slug: ch.slug,
      aliases: ch.aliases,
      version: '1.0.0',
      name: ch.name,
      description: ch.description,
      source: 'opensprite',
      sourceIndex: ch.sourceIndex,
      category: 'characters',
      subCategory: ch.subCategory,
      type: 'animation',
      tags: ['character', 'sprite', 'rigged', ch.subCategory, ...ch.clips, ...ch.slug.split('-')],
      resolution: [64, 64],
      frames: 8,
      fps: 12,
      duration: Number((8 / 12).toFixed(2)),
      colors: ch.colors,
      procedural: ch.procedural,
      animated: true,
      sockets: STANDARD_SOCKETS,
      clips: ch.clips,
      companionEffect: 'openfx:attack/samurai-slash',
      companionSound: 'opensfx:movement/stone-step',
      supports: {
        palette: ch.procedural,
        seed: true,
        direction: true,
        transparent: true,
        layers: false,
        variations: ch.procedural
      },
      parameters: {
        animation: { type: 'enum', default: 'walk', options: ch.clips, description: 'Animation clip to render' },
        frames: { type: 'integer', default: 8, min: 4, max: 24, unit: 'frames', description: 'Frames in exported loop' },
        fps: { type: 'integer', default: 12, min: 6, max: 30, unit: 'fps', description: 'Clip playback speed' },
        size: { type: 'integer', default: 64, min: 32, max: 128, unit: 'px', description: 'Frame bounding square' },
        direction: { type: 'enum', default: 'right', options: ['right', 'left'], description: 'Facing direction' }
      },
      exports: ['spritesheet', 'frames-zip', 'atlas-json', 'godot', 'phaser', 'canvas', 'unity'],
      license: ch.procedural ? MIT_LICENSE : AUTHORED_SPRITE_LICENSE,
      route: `/assets/opensprite/character/${ch.slug}`
    });
  }

  return list;
}

const REGISTRY: AssetDefinition[] = buildRegistry();
const BY_ID = new Map<string, AssetDefinition>();
for (const item of REGISTRY) {
  BY_ID.set(item.id.toLowerCase(), item);
  for (const alias of item.aliases) {
    if (!BY_ID.has(alias.toLowerCase())) {
      BY_ID.set(alias.toLowerCase(), item);
    }
  }
}

export function getRegistry(): AssetDefinition[] {
  return REGISTRY;
}

export function resolveAsset(idOrQuery: string): AssetDefinition | undefined {
  const clean = idOrQuery.trim().toLowerCase();
  if (BY_ID.has(clean)) return BY_ID.get(clean);
  return REGISTRY.find(
    (a) =>
      a.slug === clean ||
      a.name.toLowerCase() === clean ||
      a.id.toLowerCase().endsWith(`/${clean}`)
  );
}

export interface SearchFilter {
  query?: string;
  category?: AssetCategory | 'all';
  source?: AssetSource | 'all';
  subCategory?: string;
  tags?: string[];
  animated?: boolean;
  procedural?: boolean;
  redistributableOnly?: boolean;
  limit?: number;
}

export function searchAssets(filter: string | SearchFilter = {}): AssetDefinition[] {
  const f: SearchFilter = typeof filter === 'string' ? { query: filter } : filter;
  const q = (f.query ?? '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const scored: { asset: AssetDefinition; score: number }[] = [];

  for (const asset of REGISTRY) {
    if (f.category && f.category !== 'all' && asset.category !== f.category) continue;
    if (f.source && f.source !== 'all' && asset.source !== f.source) continue;
    if (f.subCategory && asset.subCategory !== f.subCategory) continue;
    if (typeof f.animated === 'boolean' && asset.animated !== f.animated) continue;
    if (typeof f.procedural === 'boolean' && asset.procedural !== f.procedural) continue;
    if (f.redistributableOnly && !asset.license.redistributable) continue;
    if (f.tags?.length && !f.tags.every((t) => asset.tags.includes(t.toLowerCase()))) continue;

    if (!tokens.length) {
      scored.push({ asset, score: 1 });
      continue;
    }

    const hayName = asset.name.toLowerCase();
    const hayId = `${asset.id} ${asset.aliases.join(' ')}`.toLowerCase();
    const hayTags = asset.tags.join(' ').toLowerCase();
    const hayDesc = asset.description.toLowerCase();

    let score = 0;
    let matchedAll = true;
    for (const tok of tokens) {
      let tokScore = 0;
      if (hayName === tok || asset.slug === tok) tokScore += 20;
      else if (hayName.includes(tok)) tokScore += 10;
      if (hayId.includes(tok)) tokScore += 8;
      if (hayTags.includes(tok)) tokScore += 6;
      if (hayDesc.includes(tok)) tokScore += 3;
      if (tokScore === 0) {
        matchedAll = false;
      }
      score += tokScore;
    }
    if (matchedAll || (tokens.length > 2 && score >= 10)) {
      scored.push({ asset, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const results = scored.map((s) => s.asset);
  return f.limit ? results.slice(0, f.limit) : results;
}

export function listCategories(): { id: AssetCategory; label: string; count: number; sources: AssetSource[] }[] {
  const order: { id: AssetCategory; label: string }[] = [
    { id: 'world', label: 'World' },
    { id: 'characters', label: 'Characters' },
    { id: 'effects', label: 'Effects' },
    { id: 'armory', label: 'Armory' },
    { id: 'interface', label: 'Interface' },
    { id: 'audio', label: 'Audio' }
  ];
  return order.map(({ id, label }) => {
    const items = REGISTRY.filter((a) => a.category === id);
    const sources = [...new Set(items.map((a) => a.source))];
    return { id, label, count: items.length, sources };
  });
}

export function getAssetSchema(idOrAlias: string): Record<string, unknown> {
  const asset = resolveAsset(idOrAlias);
  if (!asset) throw new Error(`Unknown asset: ${idOrAlias}`);
  const properties: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(asset.parameters)) {
    properties[key] = {
      type: spec.type === 'enum' ? 'string' : spec.type,
      default: spec.default,
      description: spec.description,
      ...(spec.min !== undefined ? { minimum: spec.min } : {}),
      ...(spec.max !== undefined ? { maximum: spec.max } : {}),
      ...(spec.options ? { enum: spec.options } : {})
    };
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `https://opengamekit.dev/schemas/${asset.id.replace(':', '/')}.json`,
    title: `${asset.name} (${asset.id}) Parameters`,
    type: 'object',
    properties,
    additionalProperties: false
  };
}

export interface ActionContextOptions {
  style?: string | Partial<GameStyle>;
  seed?: string | number;
  engine?: 'godot' | 'phaser' | 'canvas' | 'unity';
  frames?: number;
  fps?: number;
  direction?: 'right' | 'left';
  animation?: string;
  outputDir?: string;
}

export function buildCustomizeUrl(idOrAlias: string, opts: ActionContextOptions = {}): string {
  const asset = resolveAsset(idOrAlias);
  if (!asset) throw new Error(`Unknown asset: ${idOrAlias}`);
  const style = resolveStyle(opts.style);
  const params = new URLSearchParams();
  params.set('asset', asset.id);
  params.set('preset', String(asset.sourceIndex));
  params.set('slug', asset.slug);
  params.set('style', style.id);
  if (opts.seed !== undefined) params.set('seed', String(opts.seed));
  if (opts.direction) params.set('direction', opts.direction);
  if (opts.animation) params.set('clip', opts.animation);

  switch (asset.source) {
    case 'openfx':
      return `/editors/openfx/?${params.toString()}`;
    case 'opensfx':
      return `/editors/opensfx/?${params.toString()}`;
    case 'opensprite':
      return `/editors/opensprite/?${params.toString()}`;
    case 'opentile':
      return `/editors/opentile/?${params.toString()}`;
  }
}

export function buildCliCommand(idOrAlias: string, opts: ActionContextOptions = {}): string {
  const asset = resolveAsset(idOrAlias);
  if (!asset) throw new Error(`Unknown asset: ${idOrAlias}`);
  const style = resolveStyle(opts.style);
  const seed = opts.seed ?? 8421;
  const engine = opts.engine ?? 'canvas';
  const out = opts.outputDir ?? `./assets/${asset.category}`;
  const extra: string[] = [];
  if (opts.frames) extra.push(`--frames ${opts.frames}`);
  if (opts.fps) extra.push(`--fps ${opts.fps}`);
  if (opts.direction && asset.supports.direction) extra.push(`--direction ${opts.direction}`);
  if (opts.animation && asset.source === 'opensprite') extra.push(`--animation ${opts.animation}`);
  return `ogk generate ${asset.id} --style ${style.id} --seed ${seed} --engine ${engine} --output ${out}${extra.length ? ' ' + extra.join(' ') : ''}`;
}

export interface AgentPromptPayload {
  headlinePrompt: string;
  fullPrompt: string;
  cliCommand: string;
  companionCliCommand?: string;
  assetId: string;
  styleId: string;
  expectedFiles: string[];
}

export function buildAgentPrompt(idOrAlias: string, opts: ActionContextOptions = {}): AgentPromptPayload {
  const asset = resolveAsset(idOrAlias);
  if (!asset) throw new Error(`Unknown asset: ${idOrAlias}`);
  const style = resolveStyle(opts.style);
  const engine = opts.engine ?? 'godot';
  const seed = opts.seed ?? 8421;
  const outDir = opts.outputDir ?? `./assets/${asset.category}`;
  const cliCommand = buildCliCommand(asset.id, { ...opts, style, seed, engine, outputDir: outDir });
  const companion = asset.companionSound ? resolveAsset(asset.companionSound) : undefined;
  const companionCliCommand = companion
    ? `ogk generate ${companion.id} --style ${style.id} --seed ${seed} --engine ${engine} --output ./assets/audio`
    : undefined;

  let headlinePrompt = '';
  let expectedFiles: string[] = [];

  if (asset.source === 'openfx' && (asset.subCategory === 'attack' || asset.subCategory === 'astral')) {
    const soundLabel = companion ? `OpenSFX ${companion.name.toLowerCase()} sound (${companion.id})` : 'OpenSFX swing sound';
    const anchor = asset.subCategory === 'attack' ? 'sword tip (`weapon-tip` socket)' : 'cast origin (`hand-right` socket)';
    headlinePrompt =
      `Add this OpenFX ${asset.name} effect to my existing player attack. ` +
      `Match my character's pixel scale and current color palette (${style.name}). ` +
      `Attach the trail to the ${anchor}, synchronize it with the attack animation, ` +
      `generate a matching ${soundLabel}, and preserve my existing combat logic. Test the result in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}.png`,
      `${outDir}/${asset.slug}.atlas.json`,
      `${outDir}/${asset.slug}.recipe.json`,
      ...(companion ? [`./assets/audio/${companion.slug}.wav`] : [])
    ];
  } else if (asset.source === 'openfx' && asset.category === 'armory') {
    const soundLabel = companion ? `${companion.name} (${companion.id})` : 'weapon fire sound';
    headlinePrompt =
      `Equip this OpenFX ${asset.name} weapon (${asset.id}) onto my character's right-hand weapon socket. ` +
      `Adapt its pixel scale and metallic ramp to my project's ${style.name} palette, wire up a matching OpenSFX ${soundLabel} cue on trigger, ` +
      `and keep my existing inventory and damage logic intact. Verify alignment across walk and attack frames in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}.png`,
      `${outDir}/${asset.slug}.atlas.json`,
      ...(companion ? [`./assets/audio/${companion.slug}.wav`] : [])
    ];
  } else if (asset.source === 'openfx' && asset.category === 'interface') {
    headlinePrompt =
      `Integrate this OpenFX ${asset.name} ${asset.subCategory === 'screen' ? 'game screen' : 'HUD component'} (${asset.id}) into my ${engine} UI layer. ` +
      `Apply the ${style.name} palette with crisp integer nearest-neighbor scaling, wire hover/focus/pressed states and OpenSFX UI feedback (${companion?.id ?? 'opensfx:interface/confirm'}), ` +
      `and connect it to my existing game state without replacing gameplay logic. Test opening and interacting with it in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}.png`,
      `${outDir}/${asset.slug}.layout.json`,
      `${outDir}/${asset.slug}.recipe.json`
    ];
  } else if (asset.source === 'opensfx') {
    headlinePrompt =
      `Add this OpenSFX ${asset.name} sound effect (${asset.id}) to my game's ${asset.subCategory} audio events. ` +
      `Generate 4 subtle pitch/warmth variations matching the ${style.audioStyle} audio profile so repeated triggers never sound robotic, ` +
      `synchronize playback with the exact animation contact frame, and verify clean non-clipping playback in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}.wav`,
      `${outDir}/${asset.slug}.opensfx.json`
    ];
  } else if (asset.source === 'opentile') {
    headlinePrompt =
      asset.type === 'level'
        ? `Generate a playable ${asset.name} map (${asset.id}) styled in ${style.name} with verified Start-to-Exit reachability. ` +
          `Export the auto-tiled terrain atlas, collision layer, and entity spawn markers for ${engine}, preserve my player controller physics, and test spawning and traversing the level.`
        : `Apply this OpenTile ${asset.name} (${asset.id}) in the ${style.name} palette to my game's world layer while preserving every tile coordinate, alpha silhouette, and collision shape. ` +
          `Export the 47-mask auto-tile sheet, props strip, and ${engine} tileset metadata, then verify seamless transitions in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}-tiles.png`,
      `${outDir}/${asset.slug}-level.json`,
      `${outDir}/${asset.slug}.tmj`
    ];
  } else {
    headlinePrompt =
      `Integrate this OpenSprite ${asset.name} character rig (${asset.id}) into my player/actor scene. ` +
      `Export transparent idle, walk, jump, and attack animations matched to the ${style.name} style, expose the animated weapon-grip and weapon-tip sockets for OpenFX attachments, ` +
      `pair footsteps with OpenSFX (${asset.companionSound ?? 'opensfx:movement/stone-step'}), and test movement and combat transitions in-game.`;
    expectedFiles = [
      `${outDir}/${asset.slug}-sheet.png`,
      `${outDir}/${asset.slug}.atlas.json`,
      `${outDir}/${asset.slug}.recipe.json`
    ];
  }

  const fullPrompt = [
    headlinePrompt,
    '',
    '---',
    `Asset ID: ${asset.id} (v${asset.version})`,
    `Style: ${style.name} (${style.id}) · Seed: ${seed} · Target Engine: ${engine}`,
    `Generate CLI:`,
    `  ${cliCommand}`,
    ...(companionCliCommand ? [`  ${companionCliCommand}`] : []),
    `Expected Outputs: ${expectedFiles.join(', ')}`
  ].join('\n');

  return {
    headlinePrompt,
    fullPrompt,
    cliCommand,
    companionCliCommand,
    assetId: asset.id,
    styleId: style.id,
    expectedFiles
  };
}
