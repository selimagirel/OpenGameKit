---
name: opengamekit-sfx
description: Synthesize deterministic 48 kHz 16-bit PCM retro game sound effects and variation banks across 72 presets (combat, weapons, movement, interface, pickups, magic, sci-fi, jingles) using OpenSFX via OpenGameKit.
---

# OpenGameKit Audio Skill (`@opengamekit/sfx`)

Synthesizes authentic 4-voice chip-inspired sound effects (two variable-duty pulse voices, stepped triangle bass, 15-bit clocked noise, 2-pole warmth low-pass filter, echo, and peak limiter) at 48,000 Hz WAV with zero external dependencies.

## Key Cues across 12 Categories
- **Combat:** `opensfx:combat/moonblade` (alias `sword-swing`), `heavy-crit`, `iron-parry`, `ground-slam`
- **Movement:** `opensfx:movement/cloud-hop`, `double-jump`, `stone-step` (alias `footstep`), `grass-step`, `landing`, `wall-slide`
- **Interface:** `opensfx:interface/confirm`, `cancel`, `cursor`, `menu-open`, `text-blip`, `locked`
- **Pickups & Magic:** `opensfx:pickups/star-coin`, `gem-pickup`, `chest-open`, `opensfx:magic/cinder-orb`, `thunderbolt`, `portal`
- **Weapons & Sci-Fi:** `opensfx:weapons/pulse-carbine`, `arcade-pistol`, `scattergun`, `opensfx:sci-fi/phase-dash`

## Commands
```sh
node bin/ogk.mjs list --category audio --json
node bin/ogk.mjs generate opensfx:combat/moonblade --style duskward --output ./assets/audio --json
node bin/ogk.mjs variations opensfx:movement/stone-step --count 6 --pitch-range 0.08 --seed 42 --output ./assets/audio/steps --json
node bin/ogk.mjs validate ./assets/audio --json
```

## Audio Craft Guidelines
- Match `--style` to the game's `GameStyle` (`retro-soft` applies warm filtering for dark fantasy/RPGs; `handheld` narrows pulse duty; `arcade-bright` adds transient punch).
- Always generate 4–8 seeded variations for footsteps, rapid shots, and coin pickups so repeated actions never fatigue the ear.
