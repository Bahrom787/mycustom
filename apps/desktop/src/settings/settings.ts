import { appearances } from '@aether/design-tokens';
import { locales } from '@aether/i18n';
import { defaultLookPreferences } from '@aether/ui';
import { z } from 'zod';

/**
 * Settings of the app window itself. Stored locally and never sent anywhere.
 * Stage 2 moves them to the SQLite database next to the rest of the app data.
 */
const settingsSchema = z.object({
  look: z.object({
    appearance: z.enum(['system', ...appearances]),
    motion: z.enum(['system', 'full', 'reduced']),
    transparency: z.enum(['system', 'full', 'reduced']),
  }),
  /** `system` follows the language of the operating system. */
  locale: z.enum(['system', ...locales]),
});

export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings: Settings = {
  look: defaultLookPreferences,
  locale: 'system',
};

/** The key carries the schema version: a future, incompatible shape gets a new key. */
export const SETTINGS_KEY = 'aether.settings.v1';

export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** `localStorage`, or `undefined` where the host forbids it. */
export function browserStorage(): SettingsStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Reads saved settings. Anything missing, corrupt or from another version yields the defaults. */
export function loadSettings(storage: SettingsStorage | undefined): Settings {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    if (raw == null) return defaultSettings;
    const parsed = settingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

/** Returns `false` when the settings could not be written, so the interface can say so. */
export function saveSettings(storage: SettingsStorage | undefined, settings: Settings): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** Removes saved settings. Returns `false` when they could not be removed. */
export function clearSettings(storage: SettingsStorage | undefined): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(SETTINGS_KEY);
    return true;
  } catch {
    return false;
  }
}
