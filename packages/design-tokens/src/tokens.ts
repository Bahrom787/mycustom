/**
 * AETHER design tokens — the single source of truth for both platforms.
 *
 * `scripts/generate.ts` turns this file into `tokens.css` (desktop) and
 * `Tokens.generated.swift` (iOS). Edit values here, then run `pnpm tokens`.
 *
 * Visual idea: cold glass, warm light. Neutrals lean towards slate-blue, the
 * accent is the colour of sunlight passing through glass, and the pointer of
 * attention (focus) is a cool halo.
 */

export const appearances = ['light', 'dark', 'amoled'] as const;
export type Appearance = (typeof appearances)[number];

/** Semantic colour roles. Values are `#RRGGBB` or `#RRGGBBAA`. */
export type Palette = {
  /** Window background behind everything. */
  canvas: string;
  /** Warm ambient light painted on the canvas, behind glass. */
  canvasGlowWarm: string;
  /** Cool ambient light painted on the canvas, behind glass. */
  canvasGlowCool: string;
  /** Opaque surface, used instead of glass when transparency is reduced. */
  surface: string;
  /** Opaque surface one step above `surface`. */
  surfaceRaised: string;
  /** Translucent fill of a glass surface. */
  glassTint: string;
  /** Hairline around a glass surface. */
  glassBorder: string;
  /** Top-edge light caught by a glass surface. */
  glassHighlight: string;
  textPrimary: string;
  textSecondary: string;
  /** Accent used as a fill (selected segment, primary button, switch on). */
  accent: string;
  /** Accent fill while hovered or pressed. */
  accentStrong: string;
  /** Text and icons placed on an accent fill. */
  onAccent: string;
  /** Accent used as text or an icon directly on canvas or glass. */
  accentText: string;
  focusRing: string;
  separator: string;
  /** Outline of an idle control, visible enough to find the control without its label. */
  controlBorder: string;
  danger: string;
};

export const palettes: Record<Appearance, Palette> = {
  light: {
    canvas: '#E9EDF4',
    canvasGlowWarm: '#FFB14A66',
    canvasGlowCool: '#7FC4FF66',
    surface: '#FFFFFF',
    surfaceRaised: '#F6F8FB',
    glassTint: '#FFFFFFB8',
    glassBorder: '#0E13201F',
    glassHighlight: '#FFFFFFE6',
    textPrimary: '#0E1320',
    textSecondary: '#47506A',
    accent: '#FFB14A',
    accentStrong: '#F59A23',
    onAccent: '#1B1203',
    accentText: '#8A4B00',
    focusRing: '#1456C8',
    separator: '#0E13201A',
    controlBorder: '#6F7890',
    danger: '#B3261E',
  },
  dark: {
    canvas: '#0E1320',
    canvasGlowWarm: '#FFB14A52',
    canvasGlowCool: '#4AA8FF3D',
    surface: '#171E30',
    surfaceRaised: '#1F2740',
    glassTint: '#141B2BB3',
    glassBorder: '#FFFFFF24',
    glassHighlight: '#FFFFFF3D',
    textPrimary: '#F2F5FB',
    textSecondary: '#AEB7CC',
    accent: '#FFB14A',
    accentStrong: '#FFC473',
    onAccent: '#1B1203',
    accentText: '#FFC06B',
    focusRing: '#7FD6FF',
    separator: '#FFFFFF1F',
    controlBorder: '#7C87A3',
    danger: '#FF8A80',
  },
  // True black for OLED panels: no ambient glows, so unlit pixels stay off.
  amoled: {
    canvas: '#000000',
    canvasGlowWarm: '#FFB14A00',
    canvasGlowCool: '#4AA8FF00',
    surface: '#0B0D12',
    surfaceRaised: '#14171F',
    glassTint: '#000000B8',
    glassBorder: '#FFFFFF2E',
    glassHighlight: '#FFFFFF33',
    textPrimary: '#FFFFFF',
    textSecondary: '#B4B9C4',
    accent: '#FFB14A',
    accentStrong: '#FFC473',
    onAccent: '#1B1203',
    accentText: '#FFC06B',
    focusRing: '#7FD6FF',
    separator: '#FFFFFF24',
    controlBorder: '#808799',
    danger: '#FF8A80',
  },
};

/** Spacing scale in px / pt. */
export const space = {
  s1: 2,
  s2: 4,
  s3: 8,
  s4: 12,
  s5: 16,
  s6: 24,
  s7: 32,
  s8: 48,
} as const;

/** Corner radii in px / pt. Radius grows with the size of the thing it rounds. */
export const radius = {
  control: 10,
  card: 18,
  panel: 28,
  pill: 999,
} as const;

/** Backdrop blur of glass surfaces, in px / pt. */
export const blur = {
  glass: 24,
  glassStrong: 40,
} as const;

export interface TypeStyle {
  /** Font size in px / pt. */
  size: number;
  /** Line height in px / pt. */
  lineHeight: number;
  weight: number;
  /** Letter spacing in em. */
  tracking: number;
}

/** One family, six steps. Hierarchy comes from size and weight, not from extra typefaces. */
export const typography = {
  family: "'Onest Variable', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif",
  styles: {
    caption: { size: 12, lineHeight: 16, weight: 500, tracking: 0.01 },
    body: { size: 14, lineHeight: 20, weight: 400, tracking: 0 },
    bodyStrong: { size: 14, lineHeight: 20, weight: 600, tracking: 0 },
    title: { size: 18, lineHeight: 24, weight: 600, tracking: -0.01 },
    headline: { size: 24, lineHeight: 30, weight: 650, tracking: -0.02 },
    display: { size: 36, lineHeight: 40, weight: 700, tracking: -0.03 },
  } satisfies Record<string, TypeStyle>,
} as const;

/** Durations in milliseconds and cubic-bezier easings. */
export const motion = {
  duration: {
    fast: 120,
    base: 200,
    slow: 360,
  },
  easing: {
    standard: [0.2, 0, 0, 1],
    exit: [0.4, 0, 1, 1],
  },
} as const;

export interface Shadow {
  y: number;
  blur: number;
  spread: number;
  color: string;
}

/** Drop shadow under floating glass panels. AMOLED uses none: black cannot get darker. */
export const panelShadow: Record<Appearance, Shadow> = {
  light: { y: 18, blur: 48, spread: -18, color: '#0E132040' },
  dark: { y: 24, blur: 60, spread: -20, color: '#00000099' },
  amoled: { y: 0, blur: 0, spread: 0, color: '#00000000' },
};

/** Smallest pointer / touch target, in px / pt. */
export const minTargetSize = 44;
