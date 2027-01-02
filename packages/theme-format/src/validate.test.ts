import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { isSafeAssetPath, parseManifest, validateManifest, type IssueCode } from './index';

const fixtures = fileURLToPath(new URL('../../../fixtures/theme-manifests/', import.meta.url));
const read = (relative: string) => readFileSync(`${fixtures}${relative}`, 'utf8');
const jsonFiles = (directory: string) =>
  readdirSync(`${fixtures}${directory}`).filter((name) => name.endsWith('.json'));

const expected = JSON.parse(read('invalid.expected.json')) as Record<string, IssueCode>;

describe('shared conformance fixtures', () => {
  it.each(jsonFiles('valid'))('accepts valid/%s', (name) => {
    const result = parseManifest(read(`valid/${name}`));
    expect(result).toMatchObject({ ok: true });
  });

  it.each(jsonFiles('invalid'))('rejects invalid/%s with the expected code', (name) => {
    const code = expected[name];
    expect(code, `invalid.expected.json has no entry for ${name}`).toBeDefined();
    const result = parseManifest(read(`invalid/${name}`));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((issue) => issue.code)).toContain(code);
    }
  });

  it('lists an expectation for every invalid fixture and nothing else', () => {
    expect(Object.keys(expected).sort()).toEqual(jsonFiles('invalid').sort());
  });
});

describe('parseManifest', () => {
  it('returns the typed manifest', () => {
    const result = parseManifest(read('valid/full-video.json'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.manifest.name.ru).toBe('Ночная трасса');
      expect(result.manifest.wallpaper.kind).toBe('video');
      expect(result.manifest.assets).toHaveLength(3);
    }
  });

  it('points at the offending value', () => {
    const result = parseManifest(read('invalid/undeclared-asset.json'));
    expect(result).toEqual({
      ok: false,
      issues: [
        {
          code: 'asset.undeclared',
          path: '/wallpaper/asset',
          message: '"assets/missing.png" is not listed in assets.',
        },
      ],
    });
  });

  it('reports every asset problem, not only the first', () => {
    const manifest = JSON.parse(read('valid/full-video.json')) as {
      assets: { path: string; bytes: number }[];
    };
    manifest.assets[1] = { ...manifest.assets[1], path: '../poster.jpg', bytes: 1 };
    manifest.assets[2] = { ...manifest.assets[2], path: 'assets/ios/lock.png', bytes: 1 };
    const result = validateManifest(manifest);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((issue) => `${issue.code} ${issue.path}`)).toEqual([
        'asset.path_unsafe /assets/1/path',
        'asset.media_type_mismatch /assets/2/mediaType',
        'asset.undeclared /wallpaper/poster',
      ]);
    }
  });

  it('counts name length in Unicode code points', () => {
    const manifest = JSON.parse(read('valid/minimal-static.json')) as { name: { en: string } };
    manifest.name.en = '🌅'.repeat(80);
    expect(validateManifest(manifest).ok).toBe(true);
    manifest.name.en = '🌅'.repeat(81);
    expect(validateManifest(manifest).ok).toBe(false);
  });
});

describe('isSafeAssetPath', () => {
  it.each(['assets/a.png', 'assets/ios/lock-screen.webp', 'assets/v1.2/clip_01.mp4'])(
    'accepts %s',
    (path) => {
      expect(isSafeAssetPath(path)).toBe(true);
    },
  );

  it.each([
    'assets',
    'assets/',
    'wallpaper.png',
    '/assets/a.png',
    'assets//a.png',
    'assets/../a.png',
    'assets/./a.png',
    'assets/.hidden.png',
    'assets/a.png.',
    'assets/A.png',
    'assets/a b.png',
    'assets\\a.png',
    'assets/ф.png',
    `assets/${'a'.repeat(200)}.png`,
  ])('rejects %s', (path) => {
    expect(isSafeAssetPath(path)).toBe(false);
  });
});
