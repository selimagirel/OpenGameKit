import type { GameKitRecipeFile } from '../../core/src/index.ts';

export interface StarterGameKitTemplate {
  id: string;
  name: string;
  style: string;
  genre: string;
  description: string;
  assets: GameKitRecipeFile['assets'];
}

export const GAME_KIT_TEMPLATES: Record<string, StarterGameKitTemplate> = {
  'dark-fantasy': {
    id: 'dark-fantasy',
    name: 'Dark Fantasy Dungeon',
    style: 'dark-fantasy',
    genre: 'Action RPG / Dungeon Crawler',
    description: 'Grim dungeon tileset, BSP dungeon map, Ashen Knight animations, Samurai Slash, Winter Oath blade, HUD, Guild Satchel inventory, and dark chip combat audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/stone-crypt', params: { tileSize: 32, skin: 'Original' } },
      { id: 'level', source: 'opentile:level/bsp-dungeon', params: { width: 40, height: 22, tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/onyx', params: { clips: ['idle', 'walk', 'jump', 'attack'], frames: 8 } },
      { id: 'enemy', source: 'opensprite:character/ruby', params: { clips: ['idle', 'walk', 'attack', 'hurt'], frames: 8 } },
      { id: 'weapon', source: 'openfx:armory/winter-oath', params: { frames: 8 } },
      { id: 'slash', source: 'openfx:attack/samurai-slash', params: { frames: 16, fps: 24 } },
      { id: 'hit', source: 'openfx:astral/solar-flare', params: { frames: 12, fps: 24 } },
      { id: 'health', source: 'openfx:hud/health-bar', params: { frames: 8 } },
      { id: 'inventory', source: 'openfx:screen/guild-satchel', params: { frames: 4 } },
      { id: 'swing', source: 'opensfx:combat/moonblade' },
      { id: 'impact', source: 'opensfx:combat/heavy-crit' },
      { id: 'footstep', source: 'opensfx:movement/stone-step' }
    ]
  },
  'mossy-platformer': {
    id: 'mossy-platformer',
    name: 'Mossy Cavern Platformer',
    style: 'mossy-dungeon',
    genre: '2D Precision Platformer',
    description: 'Overgrown cavern platformer level, Dusk Ranger rig, Fox companion, Sword Slash, Health & Mana HUD, and crisp retro movement cues.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/moss-cavern', params: { tileSize: 16, skin: 'Moss' } },
      { id: 'level', source: 'opentile:level/platformer', params: { width: 44, height: 19, tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/sky', params: { clips: ['idle', 'walk', 'run', 'jump', 'attack'], frames: 8 } },
      { id: 'companion', source: 'opensprite:character/fox', params: { clips: ['idle', 'run', 'pounce'], frames: 8 } },
      { id: 'slash', source: 'openfx:attack/sword-slash', params: { frames: 16 } },
      { id: 'coin-fx', source: 'openfx:ui/coin-collect', params: { frames: 12 } },
      { id: 'health', source: 'openfx:hud/health-bar', params: { frames: 8 } },
      { id: 'jump-sfx', source: 'opensfx:movement/cloud-hop' },
      { id: 'coin-sfx', source: 'opensfx:pickups/star-coin' },
      { id: 'swing-sfx', source: 'opensfx:combat/moonblade' }
    ]
  },
  'cozy-farming': {
    id: 'cozy-farming',
    name: 'Cozy Farming Village',
    style: 'autumn-village',
    genre: 'Cozy Town / Life Sim',
    description: 'Warm timber town grid, cat companion, satchel & dialogue screens, and soft retro UI audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/timber-town', params: { tileSize: 16 } },
      { id: 'level', source: 'opentile:level/town-grid', params: { width: 36, height: 22, tileSize: 16 } },
      { id: 'pet', source: 'opensprite:character/cat', params: { clips: ['idle', 'walk', 'jump'], frames: 8 } },
      { id: 'dialogue', source: 'openfx:screen/dialogue', params: { frames: 4 } },
      { id: 'inventory', source: 'openfx:screen/guild-satchel', params: { frames: 4 } },
      { id: 'confirm-sfx', source: 'opensfx:interface/confirm' },
      { id: 'pickup-sfx', source: 'opensfx:pickups/star-coin' }
    ]
  },
  'retro-platformer': {
    id: 'retro-platformer',
    name: 'Retro Platformer',
    style: 'retro-arcade',
    genre: '16-Bit Arcade Action',
    description: 'Punchy arcade platformer level, Dash Strike, Coin Collect, Score Multiplier HUD, and Extra Life jingles.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/forest', params: { tileSize: 16 } },
      { id: 'level', source: 'opentile:level/platformer', params: { width: 48, height: 18, tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/onyx', params: { clips: ['idle', 'run', 'jump', 'attack'], frames: 8 } },
      { id: 'dash', source: 'openfx:attack/dash-strike', params: { frames: 14 } },
      { id: 'score', source: 'openfx:ui/score-multiplier', params: { frames: 12 } },
      { id: 'hop', source: 'opensfx:movement/cloud-hop' },
      { id: 'coin', source: 'opensfx:pickups/star-coin' }
    ]
  },
  'sci-fi-station': {
    id: 'sci-fi-station',
    name: 'Sci-Fi Space Station',
    style: 'sci-fi-terminal',
    genre: 'Tactical Sci-Fi Shooter',
    description: 'Bulkhead bunker tileset, Vector plasma rifle, Radar HUD, Mod Rack screen, and Pulse Carbine audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/sci-fi-bunker', params: { tileSize: 32 } },
      { id: 'weapon', source: 'openfx:armory/vector', params: { frames: 14 } },
      { id: 'shot', source: 'openfx:attack/gunshot', params: { frames: 12 } },
      { id: 'mod-rack', source: 'openfx:screen/mod-rack', params: { frames: 4 } },
      { id: 'carbine-sfx', source: 'opensfx:weapons/pulse-carbine' },
      { id: 'dash-sfx', source: 'opensfx:sci-fi/phase-dash' }
    ]
  },
  'gothic-metroidvania': {
    id: 'gothic-metroidvania',
    name: 'Gothic Metroidvania',
    style: 'muted-gothic',
    genre: 'Side-Scrolling Exploration',
    description: 'Cathedral crypt tileset, cellular caves map, Ghostwing summon, Skill Tree screen, and atmospheric synth cues.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/stone-crypt', params: { tileSize: 32 } },
      { id: 'level', source: 'opentile:level/cellular-caves', params: { width: 42, height: 24, tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/onyx', params: { clips: ['idle', 'walk', 'jump', 'attack'], frames: 8 } },
      { id: 'summon', source: 'openfx:astral/ghostwing', params: { frames: 16 } },
      { id: 'skills', source: 'openfx:screen/skill-tree', params: { frames: 4 } },
      { id: 'blade-sfx', source: 'opensfx:combat/moonblade' }
    ]
  },
  'handheld-adventure': {
    id: 'handheld-adventure',
    name: 'Handheld Adventure',
    style: 'handheld-green',
    genre: '4-Tone Portable RPG',
    description: 'Strict 4-color olive phosphor tileset, hero rig, sword slash, HUD, and 25% pulse-wave audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/forest', params: { tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/sky', params: { clips: ['idle', 'walk', 'attack'], frames: 6 } },
      { id: 'slash', source: 'openfx:attack/sword-slash', params: { frames: 10 } },
      { id: 'health', source: 'openfx:hud/health-bar', params: { frames: 4 } },
      { id: 'confirm', source: 'opensfx:interface/confirm' }
    ]
  },
  'medieval-rpg': {
    id: 'medieval-rpg',
    name: 'Medieval RPG',
    style: 'royal-stone',
    genre: 'Party RPG / Tactics',
    description: 'Castle limestone palette, Hero Maker & Quest Log screens, Aegis barrier, and Heart Bloom audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/stone-crypt', params: { tileSize: 32 } },
      { id: 'hero', source: 'opensprite:character/onyx', params: { clips: ['idle', 'walk', 'attack'], frames: 8 } },
      { id: 'aegis', source: 'openfx:astral/aegis', params: { frames: 16 } },
      { id: 'quests', source: 'openfx:screen/quest-log', params: { frames: 4 } },
      { id: 'heal-sfx', source: 'opensfx:player/heart-bloom' }
    ]
  },
  'arcade-shooter': {
    id: 'arcade-shooter',
    name: 'Arcade Shooter',
    style: 'retro-arcade',
    genre: 'Top-Down Twin-Stick Shooter',
    description: 'Rook 16 burst firearm, Starfall projectile, High Scores screen, and Laser/Arcade Pistol sounds.',
    assets: [
      { id: 'weapon', source: 'openfx:armory/rook-16', params: { frames: 14 } },
      { id: 'starfall', source: 'openfx:astral/starfall', params: { frames: 14 } },
      { id: 'scores', source: 'openfx:screen/high-scores', params: { frames: 4 } },
      { id: 'pistol-sfx', source: 'opensfx:weapons/arcade-pistol' },
      { id: 'blast-sfx', source: 'opensfx:destruction/prism-break' }
    ]
  },
  'one-bit-roguelike': {
    id: 'one-bit-roguelike',
    name: 'One-Bit Roguelike',
    style: 'one-bit',
    genre: 'Stark 2-Color Dungeon Roguelike',
    description: 'High-contrast obsidian & bone dungeon tiles, wraith enemies, Samurai Slash, and minimal chip audio.',
    assets: [
      { id: 'tileset', source: 'opentile:terrain/stone-crypt', params: { tileSize: 16 } },
      { id: 'level', source: 'opentile:level/bsp-dungeon', params: { width: 32, height: 20, tileSize: 16 } },
      { id: 'hero', source: 'opensprite:character/onyx', params: { clips: ['idle', 'walk', 'attack'], frames: 6 } },
      { id: 'slash', source: 'openfx:attack/samurai-slash', params: { frames: 12 } },
      { id: 'swing', source: 'opensfx:combat/moonblade' }
    ]
  }
};

export function listGameKitTemplates(): StarterGameKitTemplate[] {
  return Object.values(GAME_KIT_TEMPLATES);
}
