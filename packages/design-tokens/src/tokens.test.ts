import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { composite, contrastRatio, isTokenHex, parseHex, toRgbaU32, type Rgba } from './color';
import { generatedFiles } from './outputs';
import { appearances, palettes, panelShadow, type Palette } from './tokens';

const WHITE = parseHex('#FFFFFF');
const BLACK = parseHex('#000000');

/** Contrast of `foreground` against `fill` once `fill` is composited over `backdrop`. */
function contrastOn(foreground: string, fill: string, backdrop: Rgba): number {
  const surface = composite(parseHex(fill), backdrop);
  return contrastRatio(composite(parseHex(foreground), surface), surface);
}

describe('colour maths', () => {
  it('parses opaque and translucent hex colours', () => {
    expect(parseHex('#FFB14A')).toEqual({ r: 255, g: 177, b: 74, a: 1 });
    expect(parseHex('#00000080').a).toBeCloseTo(0.502, 3);
  });

  it('rejects malformed colours', () => {
    expect(() => parseHex('#fff')).toThrow();
    expect(() => parseHex('ffb14a')).toThrow();
    expect(() => parseHex('#ffb14a')).toThrow();
  });

  it('packs colours as 0xRRGGBBAA', () => {
    expect(toRgbaU32('#FFB14A')).toBe(0xffb14aff);
    expect(toRgbaU32('#0E13201F')).toBe(0x0e13201f);
  });

  it('matches the WCAG reference contrast of black on white', () => {
    expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(21, 5);
  });
});

describe.each(appearances)('%s palette', (appearance) => {
  const palette = palettes[appearance];
  const canvas = parseHex(palette.canvas);

  it('uses well-formed colours for every role', () => {
    for (const [role, value] of Object.entries(palette)) {
      expect(isTokenHex(value), `${role} = ${value}`).toBe(true);
    }
    expect(isTokenHex(panelShadow[appearance].color)).toBe(true);
  });

  it('defines the same roles as the light palette', () => {
    expect(Object.keys(palette)).toEqual(Object.keys(palettes.light));
  });

  it('keeps opaque roles opaque', () => {
    const opaque: (keyof Palette)[] = [
      'canvas',
      'surface',
      'surfaceRaised',
      'textPrimary',
      'textSecondary',
      'accent',
      'accentStrong',
      'onAccent',
      'accentText',
      'focusRing',
      'controlBorder',
      'danger',
    ];
    for (const role of opaque) {
      expect(parseHex(palette[role]).a, role).toBe(1);
    }
  });

  it('meets WCAG AAA for primary text on canvas and opaque surfaces', () => {
    for (const fill of [palette.canvas, palette.surface, palette.surfaceRaised]) {
      expect(contrastOn(palette.textPrimary, fill, canvas)).toBeGreaterThanOrEqual(7);
    }
  });

  it('meets WCAG AA for secondary, accent and danger text', () => {
    for (const text of [palette.textSecondary, palette.accentText, palette.danger]) {
      for (const fill of [palette.canvas, palette.surface, palette.surfaceRaised]) {
        expect(contrastOn(text, fill, canvas), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text readable on glass over the canvas', () => {
    expect(contrastOn(palette.textPrimary, palette.glassTint, canvas)).toBeGreaterThanOrEqual(7);
    expect(contrastOn(palette.textSecondary, palette.glassTint, canvas)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('keeps primary text readable on glass over the worst possible wallpaper', () => {
    for (const wallpaper of [WHITE, BLACK]) {
      expect(contrastOn(palette.textPrimary, palette.glassTint, wallpaper)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it('meets WCAG AA for content on accent fills', () => {
    for (const fill of [palette.accent, palette.accentStrong]) {
      expect(contrastOn(palette.onAccent, fill, canvas)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives focus rings and idle controls 3:1 against their surroundings', () => {
    for (const fill of [palette.canvas, palette.surface, palette.glassTint]) {
      expect(
        contrastOn(palette.focusRing, fill, canvas),
        `focus on ${fill}`,
      ).toBeGreaterThanOrEqual(3);
      expect(
        contrastOn(palette.controlBorder, fill, canvas),
        `control border on ${fill}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('generated files', () => {
  it.each(generatedFiles)('$path is in sync with tokens.ts', ({ path, render }) => {
    expect(readFileSync(path, 'utf8'), 'run `pnpm tokens` to regenerate').toBe(render());
  });
});
