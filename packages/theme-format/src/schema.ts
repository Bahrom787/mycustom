/**
 * Shape of an AETHER theme manifest (format version 1).
 *
 * The same rules are implemented in Rust (`crates/aether-theme`) and both
 * implementations run against `fixtures/theme-manifests`. Change them together
 * and keep `docs/THEME_FORMAT.md` in step.
 */
import { z } from 'zod';

export const THEME_FORMAT = 'aether.theme';
export const THEME_FORMAT_VERSION = 1;

export const categories = [
  'minimalism',
  'liquid-glass',
  'cyberpunk',
  'jdm',
  'nature',
  'dark',
  'productivity',
  'retro',
  'amoled',
] as const;
export type Category = (typeof categories)[number];

export const platforms = ['windows', 'ios'] as const;
export type Platform = (typeof platforms)[number];

export const themeAppearances = ['light', 'dark', 'amoled'] as const;

export type AssetKind = 'image' | 'video';

/** Media types a theme may carry. Nothing executable is on this list. */
export const mediaTypes = {
  'image/png': { kind: 'image', extensions: ['png'] },
  'image/jpeg': { kind: 'image', extensions: ['jpg', 'jpeg'] },
  'image/webp': { kind: 'image', extensions: ['webp'] },
  'video/mp4': { kind: 'video', extensions: ['mp4'] },
  'video/webm': { kind: 'video', extensions: ['webm'] },
} as const satisfies Record<string, { kind: AssetKind; extensions: readonly string[] }>;
export type MediaType = keyof typeof mediaTypes;

export const limits = {
  maxAssets: 256,
  maxTags: 12,
  maxAssetPathLength: 200,
  maxBytes: { image: 64 * 1024 * 1024, video: 512 * 1024 * 1024 },
} as const satisfies Record<string, number | Record<AssetKind, number>>;

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VERSION_PATTERN = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const LICENSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}$/;
const TAG_PATTERN = /^[a-z0-9][a-z0-9-]{0,23}$/;
const URL_PATTERN = /^https:\/\/\S{1,192}$/;

/** Length in Unicode code points, which is how the Rust implementation counts. */
function codePointCount(value: string): number {
  return Array.from(value).length;
}

/** Human-readable text: 1–`max` Unicode code points, not blank. */
const text = (max: number) =>
  z.string().refine((value) => value.trim().length > 0 && codePointCount(value) <= max, {
    error: `Expected 1–${max} characters`,
  });

const localizedText = (max: number) => z.strictObject({ en: text(max), ru: text(max).optional() });

const color = z.string().regex(COLOR_PATTERN);

function isUnique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

const assetSchema = z.strictObject({
  path: z.string(),
  mediaType: z.enum(Object.keys(mediaTypes) as [MediaType, ...MediaType[]]),
  bytes: z.int().min(1),
  sha256: z.string().regex(SHA256_PATTERN),
});

const wallpaperSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('static'),
    asset: z.string(),
    fit: z.enum(['cover', 'contain', 'stretch', 'center', 'tile']),
  }),
  z.strictObject({
    kind: z.literal('video'),
    asset: z.string(),
    poster: z.string(),
    fit: z.enum(['cover', 'contain', 'stretch']),
  }),
]);

export const manifestSchema = z.strictObject({
  format: z.literal(THEME_FORMAT),
  formatVersion: z.literal(THEME_FORMAT_VERSION),
  id: z.string().regex(ID_PATTERN),
  version: z.string().regex(VERSION_PATTERN),
  name: localizedText(80),
  description: localizedText(500).optional(),
  author: z.strictObject({
    name: text(80),
    url: z.string().regex(URL_PATTERN).optional(),
  }),
  license: z.string().regex(LICENSE_PATTERN),
  category: z.enum(categories),
  tags: z.array(z.string().regex(TAG_PATTERN)).max(limits.maxTags).refine(isUnique).optional(),
  platforms: z.array(z.enum(platforms)).min(1).refine(isUnique),
  appearance: z.enum(themeAppearances),
  palette: z.strictObject({
    accent: color,
    background: color,
    surface: color,
    text: color,
  }),
  wallpaper: wallpaperSchema,
  assets: z.array(assetSchema).max(limits.maxAssets),
});

export type ThemeManifest = z.infer<typeof manifestSchema>;
export type ThemeAsset = ThemeManifest['assets'][number];
export type ThemeWallpaper = ThemeManifest['wallpaper'];
