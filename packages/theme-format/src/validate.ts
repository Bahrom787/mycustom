import {
  limits,
  manifestSchema,
  mediaTypes,
  THEME_FORMAT,
  THEME_FORMAT_VERSION,
  type AssetKind,
  type ThemeManifest,
} from './schema';

/** Stable, machine-readable reasons a manifest is rejected. Shared with the Rust crate. */
export type IssueCode =
  | 'json.invalid'
  | 'format.unsupported'
  | 'schema.invalid'
  | 'asset.path_unsafe'
  | 'asset.duplicate'
  | 'asset.media_type_mismatch'
  | 'asset.too_large'
  | 'asset.undeclared';

export interface Issue {
  code: IssueCode;
  /** JSON Pointer to the offending value; empty when it is the document itself. */
  path: string;
  message: string;
}

export type ParseResult = { ok: true; manifest: ThemeManifest } | { ok: false; issues: Issue[] };

const pointer = (segments: readonly PropertyKey[]) =>
  segments.map((segment) => `/${String(segment)}`).join('');

function isSafeSegment(segment: string): boolean {
  return /^[a-z0-9][a-z0-9._-]*$/.test(segment) && !segment.endsWith('.');
}

/**
 * An asset path is a lower-case, forward-slash path under `assets/`. This rules out
 * absolute paths, drive letters, `..`, hidden files and names that collide on
 * case-insensitive file systems.
 */
export function isSafeAssetPath(path: string): boolean {
  if (path.length > limits.maxAssetPathLength) return false;
  const [root, ...rest] = path.split('/');
  return root === 'assets' && rest.length > 0 && rest.every(isSafeSegment);
}

function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1);
}

function checkAssets(manifest: ThemeManifest): Issue[] {
  const issues: Issue[] = [];
  const declared = new Map<string, AssetKind>();

  manifest.assets.forEach((asset, index) => {
    const at = `/assets/${index}`;
    if (!isSafeAssetPath(asset.path)) {
      issues.push({
        code: 'asset.path_unsafe',
        path: `${at}/path`,
        message: `"${asset.path}" is not a safe path under assets/.`,
      });
      return;
    }
    if (declared.has(asset.path)) {
      issues.push({
        code: 'asset.duplicate',
        path: `${at}/path`,
        message: `"${asset.path}" is declared more than once.`,
      });
      return;
    }
    const media = mediaTypes[asset.mediaType];
    declared.set(asset.path, media.kind);
    if (!(media.extensions as readonly string[]).includes(extensionOf(asset.path))) {
      issues.push({
        code: 'asset.media_type_mismatch',
        path: `${at}/mediaType`,
        message: `"${asset.path}" does not have a ${asset.mediaType} file extension.`,
      });
    }
    if (asset.bytes > limits.maxBytes[media.kind]) {
      issues.push({
        code: 'asset.too_large',
        path: `${at}/bytes`,
        message: `"${asset.path}" exceeds the ${limits.maxBytes[media.kind]}-byte limit for ${media.kind} assets.`,
      });
    }
  });

  const references: [path: string, value: string, kind: AssetKind][] =
    manifest.wallpaper.kind === 'static'
      ? [['/wallpaper/asset', manifest.wallpaper.asset, 'image']]
      : [
          ['/wallpaper/asset', manifest.wallpaper.asset, 'video'],
          ['/wallpaper/poster', manifest.wallpaper.poster, 'image'],
        ];

  for (const [path, value, expectedKind] of references) {
    if (!isSafeAssetPath(value)) {
      issues.push({
        code: 'asset.path_unsafe',
        path,
        message: `"${value}" is not a safe path under assets/.`,
      });
      continue;
    }
    const kind = declared.get(value);
    if (kind === undefined) {
      issues.push({
        code: 'asset.undeclared',
        path,
        message: `"${value}" is not listed in assets.`,
      });
    } else if (kind !== expectedKind) {
      issues.push({
        code: 'asset.media_type_mismatch',
        path,
        message: `"${value}" must be ${expectedKind === 'image' ? 'an image' : 'a video'}.`,
      });
    }
  }

  return issues;
}

/** Validates an already parsed JSON value. Never throws and never executes theme content. */
export function validateManifest(value: unknown): ParseResult {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {
      ok: false,
      issues: [{ code: 'schema.invalid', path: '', message: 'A manifest must be a JSON object.' }],
    };
  }
  const header = value as Record<string, unknown>;
  if (header.format !== THEME_FORMAT) {
    return {
      ok: false,
      issues: [
        {
          code: 'format.unsupported',
          path: '/format',
          message: `Expected format "${THEME_FORMAT}".`,
        },
      ],
    };
  }
  if (header.formatVersion !== THEME_FORMAT_VERSION) {
    return {
      ok: false,
      issues: [
        {
          code: 'format.unsupported',
          path: '/formatVersion',
          message: `This build reads format version ${THEME_FORMAT_VERSION} only.`,
        },
      ],
    };
  }

  const parsed = manifestSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        code: 'schema.invalid',
        path: pointer(issue.path),
        message: issue.message,
      })),
    };
  }

  const issues = checkAssets(parsed.data);
  return issues.length === 0 ? { ok: true, manifest: parsed.data } : { ok: false, issues };
}

/** Parses and validates the text of a `manifest.json`. */
export function parseManifest(json: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return {
      ok: false,
      issues: [{ code: 'json.invalid', path: '', message: 'The manifest is not valid JSON.' }],
    };
  }
  return validateManifest(value);
}
