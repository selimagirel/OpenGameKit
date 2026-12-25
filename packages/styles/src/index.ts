export type OutlineStyle = 'dark' | 'colored' | 'light' | 'none';
export type DitheringStyle = 'none' | 'subtle' | 'ordered';
export type AudioStyleId = 'retro-soft' | 'dark-chip' | 'handheld' | 'arcade-bright' | 'terminal' | 'crisp-nes';

export interface SemanticPalette {
  ink: string;
  shadow: string;
  surface: string;
  highlight: string;
  text: string;
  primary: string;
  secondary: string;
  danger: string;
  success: string;
  magic: string;
}

export interface GameStyle {
  id: string;
  name: string;
  description: string;
  pixelSize: number;
  tileSize: 16 | 32 | 64 | 128;
  characterHeight: number;
  nativeResolution: [number, number];
  palette: SemanticPalette;
  outline: OutlineStyle;
  textureDensity: number;
  dithering: DitheringStyle;
  contrast: number;
  fxIntensity: number;
  animationFPS: number;
  audioStyle: AudioStyleId;
  tags: string[];
}

export const GAME_STYLES: Record<string, GameStyle> = {
  duskward: {
    id: 'duskward',
    name: 'Duskward',
    description: 'Signature twilight stone, gilded brass, and muted teal shadows.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#13151B',
      shadow: '#232631',
      surface: '#343845',
      highlight: '#777C86',
      text: '#E2D9C5',
      primary: '#B99A65',
      secondary: '#59777A',
      danger: '#A64D46',
      success: '#78966B',
      magic: '#887499'
    },
    outline: 'dark',
    textureDensity: 0.35,
    dithering: 'subtle',
    contrast: 0.8,
    fxIntensity: 0.65,
    animationFPS: 12,
    audioStyle: 'retro-soft',
    tags: ['signature', 'twilight', 'action-rpg', 'medieval']
  },
  'dark-fantasy': {
    id: 'dark-fantasy',
    name: 'Dark Fantasy',
    description: 'Ashen iron, ember crimson, and parchment ivory for grim dungeon crawlers.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0E0B12',
      shadow: '#1E1826',
      surface: '#32293D',
      highlight: '#6E627A',
      text: '#E8DEC8',
      primary: '#C94C4C',
      secondary: '#8A6B4E',
      danger: '#E03C31',
      success: '#5E8C61',
      magic: '#9A5FD9'
    },
    outline: 'dark',
    textureDensity: 0.45,
    dithering: 'subtle',
    contrast: 0.88,
    fxIntensity: 0.78,
    animationFPS: 14,
    audioStyle: 'dark-chip',
    tags: ['dark-fantasy', 'souls-like', 'dungeon', 'gothic']
  },
  'mossy-dungeon': {
    id: 'mossy-dungeon',
    name: 'Mossy Dungeon',
    description: 'Damp cavern slate overgrown with lichen, torch amber, and emerald moss.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0D161E',
      shadow: '#142933',
      surface: '#21413D',
      highlight: '#659361',
      text: '#E6F0DC',
      primary: '#AFD276',
      secondary: '#36594C',
      danger: '#D05A46',
      success: '#70E2BF',
      magic: '#5BC0BE'
    },
    outline: 'dark',
    textureDensity: 0.5,
    dithering: 'subtle',
    contrast: 0.82,
    fxIntensity: 0.7,
    animationFPS: 12,
    audioStyle: 'retro-soft',
    tags: ['cavern', 'overgrown', 'platformer', 'adventure']
  },
  'industrial-ruin': {
    id: 'industrial-ruin',
    name: 'Industrial Ruin',
    description: 'Riveted steel, oxidized rust, and hazard amber.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#090D19',
      shadow: '#121A2B',
      surface: '#1D3044',
      highlight: '#516881',
      text: '#DCE5EC',
      primary: '#F28546',
      secondary: '#304861',
      danger: '#E34234',
      success: '#44DCCA',
      magic: '#FFD583'
    },
    outline: 'dark',
    textureDensity: 0.42,
    dithering: 'ordered',
    contrast: 0.85,
    fxIntensity: 0.75,
    animationFPS: 15,
    audioStyle: 'crisp-nes',
    tags: ['industrial', 'sci-fi', 'metroidvania', 'steel']
  },
  'autumn-village': {
    id: 'autumn-village',
    name: 'Autumn Village',
    description: 'Warm timber, harvest ochre, and hearthside copper.',
    pixelSize: 1,
    tileSize: 16,
    characterHeight: 32,
    nativeResolution: [320, 180],
    palette: {
      ink: '#1C1221',
      shadow: '#372034',
      surface: '#613735',
      highlight: '#B47B4D',
      text: '#FFF2D6',
      primary: '#E8B878',
      secondary: '#895238',
      danger: '#C94536',
      success: '#68C496',
      magic: '#FFEE99'
    },
    outline: 'colored',
    textureDensity: 0.3,
    dithering: 'none',
    contrast: 0.76,
    fxIntensity: 0.55,
    animationFPS: 10,
    audioStyle: 'retro-soft',
    tags: ['cozy', 'village', 'farming', 'rpg']
  },
  'handheld-green': {
    id: 'handheld-green',
    name: 'Handheld Green',
    description: 'Classic 4-tone olive LCD phosphor ramp with crisp silhouettes.',
    pixelSize: 1,
    tileSize: 16,
    characterHeight: 24,
    nativeResolution: [160, 144],
    palette: {
      ink: '#0B241C',
      shadow: '#1D422E',
      surface: '#32633E',
      highlight: '#91AE51',
      text: '#E1EE94',
      primary: '#B5CE6A',
      secondary: '#5E8847',
      danger: '#91AE51',
      success: '#D7E488',
      magic: '#D7E488'
    },
    outline: 'dark',
    textureDensity: 0.2,
    dithering: 'ordered',
    contrast: 0.92,
    fxIntensity: 0.5,
    animationFPS: 10,
    audioStyle: 'handheld',
    tags: ['gameboy', '4-color', 'retro', 'portable']
  },
  'muted-gothic': {
    id: 'muted-gothic',
    name: 'Muted Gothic',
    description: 'Cathedral plum, silver moonlight, and rose-stained glass.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#100D1B',
      shadow: '#211832',
      surface: '#362949',
      highlight: '#806391',
      text: '#EAE0F2',
      primary: '#B797C0',
      secondary: '#514069',
      danger: '#B7385E',
      success: '#93D0CF',
      magic: '#F08089'
    },
    outline: 'dark',
    textureDensity: 0.38,
    dithering: 'subtle',
    contrast: 0.84,
    fxIntensity: 0.72,
    animationFPS: 12,
    audioStyle: 'dark-chip',
    tags: ['gothic', 'metroidvania', 'vampire', 'crypt']
  },
  'royal-stone': {
    id: 'royal-stone',
    name: 'Royal Stone',
    description: 'Heraldic navy, carved limestone, and burnished gold leaf.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0F1526',
      shadow: '#1D2945',
      surface: '#2F4166',
      highlight: '#7388AD',
      text: '#F2EBD9',
      primary: '#D9AE5F',
      secondary: '#46618F',
      danger: '#C44747',
      success: '#63A87B',
      magic: '#7CA6F5'
    },
    outline: 'dark',
    textureDensity: 0.32,
    dithering: 'none',
    contrast: 0.82,
    fxIntensity: 0.68,
    animationFPS: 12,
    audioStyle: 'retro-soft',
    tags: ['castle', 'tactics', 'medieval', 'ui-heavy']
  },
  'desert-relic': {
    id: 'desert-relic',
    name: 'Desert Relic',
    description: 'Sun-bleached sandstone, lapis turquoise, and terracotta.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#1C1410',
      shadow: '#3B281E',
      surface: '#694734',
      highlight: '#BA8B63',
      text: '#F9EBD2',
      primary: '#E6A95C',
      secondary: '#2D8280',
      danger: '#CF4E38',
      success: '#58B08C',
      magic: '#4AD4C9'
    },
    outline: 'colored',
    textureDensity: 0.36,
    dithering: 'subtle',
    contrast: 0.8,
    fxIntensity: 0.7,
    animationFPS: 12,
    audioStyle: 'crisp-nes',
    tags: ['desert', 'ruins', 'oasis', 'adventure']
  },
  'winter-pine': {
    id: 'winter-pine',
    name: 'Winter Pine',
    description: 'Glacial powder, evergreen shadow, and crisp aurora ice.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0C1622',
      shadow: '#182C3F',
      surface: '#2A4961',
      highlight: '#7EA8BE',
      text: '#EDF7FC',
      primary: '#9EE4F5',
      secondary: '#376B61',
      danger: '#CF5865',
      success: '#7AD1A6',
      magic: '#B8C4FF'
    },
    outline: 'dark',
    textureDensity: 0.34,
    dithering: 'subtle',
    contrast: 0.82,
    fxIntensity: 0.68,
    animationFPS: 12,
    audioStyle: 'retro-soft',
    tags: ['winter', 'snow', 'frost', 'forest']
  },
  'retro-arcade': {
    id: 'retro-arcade',
    name: 'Retro Arcade',
    description: 'Punchy CRT primaries over deep cabinet black.',
    pixelSize: 1,
    tileSize: 16,
    characterHeight: 32,
    nativeResolution: [256, 224],
    palette: {
      ink: '#070812',
      shadow: '#151B38',
      surface: '#263466',
      highlight: '#5E7CE2',
      text: '#FFFFFF',
      primary: '#FFB833',
      secondary: '#24C8FF',
      danger: '#FF385C',
      success: '#33E884',
      magic: '#D15CFF'
    },
    outline: 'dark',
    textureDensity: 0.25,
    dithering: 'none',
    contrast: 0.95,
    fxIntensity: 0.9,
    animationFPS: 18,
    audioStyle: 'arcade-bright',
    tags: ['arcade', 'shooter', 'crt', '16-bit']
  },
  'sci-fi-terminal': {
    id: 'sci-fi-terminal',
    name: 'Sci-Fi Terminal',
    description: 'Bulkhead carbon, phosphor mint telemetry, and plasma cyan.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#060A0E',
      shadow: '#0E1A22',
      surface: '#182D38',
      highlight: '#3D6B7D',
      text: '#D8FFF2',
      primary: '#67F7CB',
      secondary: '#37B6FF',
      danger: '#FF5263',
      success: '#67F7CB',
      magic: '#A67CFF'
    },
    outline: 'dark',
    textureDensity: 0.28,
    dithering: 'ordered',
    contrast: 0.9,
    fxIntensity: 0.85,
    animationFPS: 16,
    audioStyle: 'terminal',
    tags: ['sci-fi', 'cyber', 'space', 'hud']
  },
  monochrome: {
    id: 'monochrome',
    name: 'Monochrome',
    description: 'Balanced 6-step silver halide grayscale ramp.',
    pixelSize: 1,
    tileSize: 16,
    characterHeight: 32,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0D0D0F',
      shadow: '#26262B',
      surface: '#4A4A52',
      highlight: '#8E8E99',
      text: '#F2F2F5',
      primary: '#D4D4DC',
      secondary: '#70707A',
      danger: '#B8B8C2',
      success: '#E0E0E8',
      magic: '#FFFFFF'
    },
    outline: 'dark',
    textureDensity: 0.3,
    dithering: 'ordered',
    contrast: 0.9,
    fxIntensity: 0.6,
    animationFPS: 12,
    audioStyle: 'handheld',
    tags: ['noir', 'grayscale', 'minimal']
  },
  'one-bit': {
    id: 'one-bit',
    name: 'One-Bit',
    description: 'Strict two-tone obsidian and bone contrast with zero midtones.',
    pixelSize: 1,
    tileSize: 16,
    characterHeight: 24,
    nativeResolution: [320, 180],
    palette: {
      ink: '#0B0B0E',
      shadow: '#0B0B0E',
      surface: '#0B0B0E',
      highlight: '#F0EAD6',
      text: '#F0EAD6',
      primary: '#F0EAD6',
      secondary: '#F0EAD6',
      danger: '#F0EAD6',
      success: '#F0EAD6',
      magic: '#F0EAD6'
    },
    outline: 'light',
    textureDensity: 0.15,
    dithering: 'ordered',
    contrast: 1.0,
    fxIntensity: 0.55,
    animationFPS: 12,
    audioStyle: 'handheld',
    tags: ['1-bit', 'roguelike', 'stark']
  },
  custom: {
    id: 'custom',
    name: 'Custom',
    description: 'User-defined palette and pixel scale.',
    pixelSize: 1,
    tileSize: 32,
    characterHeight: 48,
    nativeResolution: [320, 180],
    palette: {
      ink: '#111318',
      shadow: '#232834',
      surface: '#3A4254',
      highlight: '#7C879E',
      text: '#ECE7DC',
      primary: '#67F7CB',
      secondary: '#5B8CFF',
      danger: '#F05D5E',
      success: '#6AD48B',
      magic: '#B680FF'
    },
    outline: 'dark',
    textureDensity: 0.35,
    dithering: 'subtle',
    contrast: 0.85,
    fxIntensity: 0.7,
    animationFPS: 12,
    audioStyle: 'retro-soft',
    tags: ['custom']
  }
};

export function listStyles(): GameStyle[] {
  return Object.values(GAME_STYLES);
}

export function resolveStyle(styleOrId?: string | Partial<GameStyle>): GameStyle {
  if (!styleOrId) return GAME_STYLES.duskward;
  if (typeof styleOrId === 'string') {
    const key = styleOrId.toLowerCase().trim();
    return GAME_STYLES[key] ?? GAME_STYLES.duskward;
  }
  const base = GAME_STYLES[styleOrId.id ?? 'custom'] ?? GAME_STYLES.custom;
  return {
    ...base,
    ...styleOrId,
    palette: {
      ...base.palette,
      ...(styleOrId.palette ?? {})
    }
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Maps a GameStyle into OpenFX's 6-slot luminance-ordered ramp:
 * [0: deep shadow, 1: mid shadow, 2: core hue, 3: lit accent, 4: hot rim, 5: specular peak]
 */
export function styleToFxColors(
  styleInput?: string | Partial<GameStyle>,
  role: 'primary' | 'danger' | 'magic' | 'success' | 'secondary' = 'primary'
): string[] {
  const style = resolveStyle(styleInput);
  const p = style.palette;
  if (style.id === 'one-bit') {
    return [p.ink, p.ink, p.primary, p.primary, p.text, p.text];
  }
  const core = p[role] ?? p.primary;
  return [
    mixHex(p.ink, core, 0.25),
    mixHex(p.shadow, core, 0.55),
    core,
    mixHex(core, p.text, 0.38),
    mixHex(core, p.text, 0.72),
    mixHex(p.text, '#ffffff', 0.45)
  ];
}

/**
 * Maps a GameStyle into OpenTile's 9-slot terrain & emissive ramp.
 */
export function styleToTileRamp(styleInput?: string | Partial<GameStyle>): string[] {
  const style = resolveStyle(styleInput);
  const p = style.palette;
  if (style.id === 'handheld-green') {
    return [p.ink, p.ink, p.shadow, p.surface, p.highlight, p.text, p.highlight, p.text, p.text];
  }
  if (style.id === 'one-bit') {
    // High-contrast 1-bit ramp: dark outlines & recessed mortar (0,1,3), crisp bone edges, bevels & props (2,4..8)
    return [p.ink, p.ink, p.text, p.ink, p.text, p.text, p.text, p.text, p.text];
  }
  return [
    p.ink,
    p.shadow,
    p.surface,
    mixHex(p.surface, p.highlight, 0.5),
    p.highlight,
    mixHex(p.highlight, p.text, 0.55),
    p.primary,
    mixHex(p.primary, p.text, 0.6),
    p.success
  ];
}

/**
 * Maps a GameStyle's audioStyle into OpenSFX integer synthesis tweaks.
 */
export function styleToAudioTweaks(styleInput?: string | Partial<GameStyle>): Record<string, number> {
  const style = resolveStyle(styleInput);
  switch (style.audioStyle) {
    case 'retro-soft':
      return { warmth: 54, echo: 12 };
    case 'dark-chip':
      return { pitch: -2, warmth: 62, bass: 115, echo: 18 };
    case 'handheld':
      return { width: 2, warmth: 24, bass: 80, echo: 0 };
    case 'arcade-bright':
      return { punch: 28, warmth: 20, pulse: 110 };
    case 'terminal':
      return { width: 1, warmth: 26, short: 1, echo: 10 };
    case 'crisp-nes':
    default:
      return { warmth: 38 };
  }
}

export function importPalette(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : Object.values(parsed.palette ?? parsed);
    return list.filter((x): x is string => typeof x === 'string' && /^#?[0-9a-fA-F]{6}$/.test(x)).map((x) => (x.startsWith('#') ? x : `#${x}`));
  }
  if (trimmed.startsWith('GIMP Palette')) {
    const colors: string[] = [];
    for (const line of trimmed.split(/\r?\n/)) {
      const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/.exec(line);
      if (m) colors.push(rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])));
    }
    return colors;
  }
  return Array.from(trimmed.matchAll(/#?[0-9a-fA-F]{6}\b/g), (m) => (m[0].startsWith('#') ? m[0] : `#${m[0]}`));
}

export interface StyleAuditReport {
  valid: boolean;
  styleId: string;
  colorCount: number;
  contrastRatio: number;
  warnings: string[];
}

export function auditStyleCoherence(styleInput: string | Partial<GameStyle>): StyleAuditReport {
  const style = resolveStyle(styleInput);
  const warnings: string[] = [];
  const colors = Object.values(style.palette).map((c) => c.toLowerCase());
  const uniqueColors = new Set(colors);
  const inkLum = luminance(style.palette.ink);
  const textLum = luminance(style.palette.text);
  const contrastRatio = (Math.max(inkLum, textLum) + 0.05) / (Math.min(inkLum, textLum) + 0.05);

  if (contrastRatio < 4.5) {
    warnings.push(`Weak foreground/text separation (contrast ratio ${contrastRatio.toFixed(2)} < 4.5).`);
  }
  if (![16, 32, 64, 128].includes(style.tileSize)) {
    warnings.push(`Non-standard tileSize ${style.tileSize}px; expected 16, 32, 64, or 128.`);
  }
  if (style.characterHeight < style.tileSize) {
    warnings.push(`characterHeight (${style.characterHeight}px) is smaller than tileSize (${style.tileSize}px).`);
  }

  return {
    valid: warnings.length === 0,
    styleId: style.id,
    colorCount: uniqueColors.size,
    contrastRatio: Number(contrastRatio.toFixed(2)),
    warnings
  };
}
