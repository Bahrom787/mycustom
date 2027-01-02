import { describe, expect, it } from 'vitest';

import {
  clearSettings,
  defaultSettings,
  loadSettings,
  saveSettings,
  SETTINGS_KEY,
  type Settings,
  type SettingsStorage,
} from './settings';

function memoryStorage(initial: Record<string, string> = {}): SettingsStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const brokenStorage: SettingsStorage = {
  getItem: () => {
    throw new Error('storage is disabled');
  },
  setItem: () => {
    throw new Error('quota exceeded');
  },
  removeItem: () => {
    throw new Error('storage is disabled');
  },
};

const custom: Settings = {
  look: { appearance: 'amoled', motion: 'reduced', transparency: 'full' },
  locale: 'ru',
};

describe('settings storage', () => {
  it('returns the defaults when nothing is saved', () => {
    expect(loadSettings(memoryStorage())).toEqual(defaultSettings);
    expect(loadSettings(undefined)).toEqual(defaultSettings);
  });

  it('round-trips saved settings', () => {
    const storage = memoryStorage();
    expect(saveSettings(storage, custom)).toBe(true);
    expect(loadSettings(storage)).toEqual(custom);
  });

  it.each([
    ['broken JSON', '{"look":'],
    ['another shape', '{"theme":"dark"}'],
    [
      'an unknown appearance',
      JSON.stringify({ ...custom, look: { ...custom.look, appearance: 'neon' } }),
    ],
    ['an unknown language', JSON.stringify({ ...custom, locale: 'de' })],
    ['a non-object', '42'],
  ])('falls back to the defaults for %s', (_, saved) => {
    expect(loadSettings(memoryStorage({ [SETTINGS_KEY]: saved }))).toEqual(defaultSettings);
  });

  it('reports failure instead of throwing when storage is unavailable', () => {
    expect(loadSettings(brokenStorage)).toEqual(defaultSettings);
    expect(saveSettings(brokenStorage, custom)).toBe(false);
    expect(saveSettings(undefined, custom)).toBe(false);
    expect(clearSettings(brokenStorage)).toBe(false);
    expect(clearSettings(undefined)).toBe(false);
  });

  it('clears saved settings', () => {
    const storage = memoryStorage();
    saveSettings(storage, custom);
    expect(clearSettings(storage)).toBe(true);
    expect(storage.data.size).toBe(0);
  });
});
