/** Colour maths used by the token tests and emitters. All colours are sRGB hex strings. */

export interface Rgba {
  /** Channels in 0–255. */
  r: number;
  g: number;
  b: number;
  /** Alpha in 0–1. */
  a: number;
}

const HEX_PATTERN = /^#([0-9A-F]{6})([0-9A-F]{2})?$/;

/** Token colours are written as upper-case `#RRGGBB` or `#RRGGBBAA`. */
export function isTokenHex(value: string): boolean {
  return HEX_PATTERN.test(value);
}

export function parseHex(hex: string): Rgba {
  const match = HEX_PATTERN.exec(hex);
  if (!match?.[1]) {
    throw new Error(`Invalid token colour "${hex}". Expected #RRGGBB or #RRGGBBAA in upper case.`);
  }
  const rgb = Number.parseInt(match[1], 16);
  const alpha = match[2] === undefined ? 255 : Number.parseInt(match[2], 16);
  return {
    r: (rgb >> 16) & 0xff,
    g: (rgb >> 8) & 0xff,
    b: rgb & 0xff,
    a: alpha / 255,
  };
}

/** Packs a colour as `0xRRGGBBAA`, the representation shared with Swift. */
export function toRgbaU32(hex: string): number {
  const { r, g, b, a } = parseHex(hex);
  return ((r << 24) | (g << 16) | (b << 8) | Math.round(a * 255)) >>> 0;
}

/** Source-over compositing of a possibly translucent colour onto an opaque backdrop. */
export function composite(foreground: Rgba, backdrop: Rgba): Rgba {
  const mix = (f: number, b: number) => f * foreground.a + b * (1 - foreground.a);
  return {
    r: mix(foreground.r, backdrop.r),
    g: mix(foreground.g, backdrop.g),
    b: mix(foreground.b, backdrop.b),
    a: 1,
  };
}

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x relative luminance of an opaque colour. */
export function relativeLuminance({ r, g, b }: Rgba): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG 2.x contrast ratio between two opaque colours (1–21). */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [lighter, darker] = la >= lb ? [la, lb] : [lb, la];
  return (lighter + 0.05) / (darker + 0.05);
}
