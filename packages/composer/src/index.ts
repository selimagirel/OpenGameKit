export interface TimelineEvent {
  time: number;
  type: 'sound' | 'effect' | 'marker' | 'camera-shake';
  asset?: string;
  anchor?: string;
  name?: string;
  conditionalOnHit?: boolean;
  intensity?: number;
}

export interface GameplayEventComposition {
  id: string;
  name: string;
  description: string;
  duration: number;
  character: string;
  animation: string;
  weapon?: string;
  timeline: TimelineEvent[];
}

export const EVENT_COMPOSITIONS: Record<string, GameplayEventComposition> = {
  'player-sword-attack': {
    id: 'player-sword-attack',
    name: 'Player Sword Attack',
    description: 'Synchronized melee combo slash attaching Samurai Slash to weapon-tip with Moonblade swing audio and conditional hit-spark feedback.',
    duration: 0.52,
    character: 'opensprite:character/onyx',
    animation: 'attack',
    weapon: 'openfx:armory/winter-oath',
    timeline: [
      { time: 0.08, type: 'sound', asset: 'opensfx:combat/moonblade' },
      { time: 0.14, type: 'effect', asset: 'openfx:attack/samurai-slash', anchor: 'weapon-tip' },
      { time: 0.2, type: 'marker', name: 'damage-window-open' },
      { time: 0.24, type: 'effect', asset: 'openfx:astral/solar-flare', anchor: 'target', conditionalOnHit: true },
      { time: 0.24, type: 'sound', asset: 'opensfx:combat/heavy-crit', conditionalOnHit: true },
      { time: 0.25, type: 'camera-shake', intensity: 3.5, conditionalOnHit: true },
      { time: 0.33, type: 'marker', name: 'damage-window-close' }
    ]
  },
  'fireball-cast': {
    id: 'fireball-cast',
    name: 'Fireball Cast',
    description: 'Arcane projectile cast from right hand with Cinder Orb audio and explosive detonation on impact.',
    duration: 0.65,
    character: 'opensprite:character/ruby',
    animation: 'attack',
    timeline: [
      { time: 0.1, type: 'sound', asset: 'opensfx:magic/cinder-orb' },
      { time: 0.18, type: 'effect', asset: 'openfx:attack/fireball', anchor: 'hand-right' },
      { time: 0.42, type: 'effect', asset: 'openfx:astral/solar-flare', anchor: 'target', conditionalOnHit: true },
      { time: 0.42, type: 'sound', asset: 'opensfx:destruction/bomb-blast', conditionalOnHit: true }
    ]
  },
  'arrow-shot': {
    id: 'arrow-shot',
    name: 'Arrow Shot',
    description: 'Ranged bow draw and release with emerald fletching trail.',
    duration: 0.48,
    character: 'opensprite:character/sky',
    animation: 'attack',
    weapon: 'openfx:armory/briar-song',
    timeline: [
      { time: 0.15, type: 'sound', asset: 'opensfx:combat/moonblade' },
      { time: 0.16, type: 'effect', asset: 'openfx:attack/arrow-shot', anchor: 'hand-right' },
      { time: 0.32, type: 'marker', name: 'projectile-spawn' }
    ]
  },
  'dash-strike': {
    id: 'dash-strike',
    name: 'Dash Strike',
    description: 'High-speed piercing lunge with afterimage trail and phase-dash synth burst.',
    duration: 0.42,
    character: 'opensprite:character/onyx',
    animation: 'run',
    weapon: 'openfx:armory/orchid-edge',
    timeline: [
      { time: 0.04, type: 'sound', asset: 'opensfx:sci-fi/phase-dash' },
      { time: 0.06, type: 'effect', asset: 'openfx:attack/dash-strike', anchor: 'chest' },
      { time: 0.12, type: 'marker', name: 'invulnerability-start' },
      { time: 0.3, type: 'marker', name: 'invulnerability-end' }
    ]
  },
  'ground-impact': {
    id: 'ground-impact',
    name: 'Ground Impact',
    description: 'Heavy aerial slam shattering the floor with shockwave debris and camera shake.',
    duration: 0.6,
    character: 'opensprite:character/onyx',
    animation: 'jump',
    timeline: [
      { time: 0.22, type: 'effect', asset: 'openfx:attack/ground-pound', anchor: 'root' },
      { time: 0.22, type: 'sound', asset: 'opensfx:combat/ground-slam' },
      { time: 0.22, type: 'camera-shake', intensity: 6.0 }
    ]
  },
  'coin-pickup': {
    id: 'coin-pickup',
    name: 'Coin Pickup',
    description: 'Crisp collectible sparkle paired with OpenSFX Star Coin arpeggio.',
    duration: 0.38,
    character: 'opensprite:character/onyx',
    animation: 'idle',
    timeline: [
      { time: 0.0, type: 'sound', asset: 'opensfx:pickups/star-coin' },
      { time: 0.0, type: 'effect', asset: 'openfx:ui/coin-collect', anchor: 'chest' }
    ]
  },
  'inventory-open': {
    id: 'inventory-open',
    name: 'Inventory Toggle',
    description: 'Opens Guild Satchel screen with crisp Menu Open audio cue.',
    duration: 0.3,
    character: 'opensprite:character/onyx',
    animation: 'idle',
    timeline: [
      { time: 0.0, type: 'sound', asset: 'opensfx:interface/menu-open' },
      { time: 0.02, type: 'effect', asset: 'openfx:screen/guild-satchel', anchor: 'screen' }
    ]
  }
};

export function listCompositions(): GameplayEventComposition[] {
  return Object.values(EVENT_COMPOSITIONS);
}

export function getComposition(id: string): GameplayEventComposition {
  const item = EVENT_COMPOSITIONS[id.toLowerCase()];
  if (!item) {
    throw new Error(`Unknown event composition "${id}". Available: ${Object.keys(EVENT_COMPOSITIONS).join(', ')}`);
  }
  return structuredClone(item);
}
