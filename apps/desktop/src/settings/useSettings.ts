import { useCallback, useState } from 'react';

import {
  clearSettings,
  defaultSettings,
  loadSettings,
  saveSettings,
  type Settings,
  type SettingsStorage,
} from './settings';

export interface SettingsController {
  settings: Settings;
  /** `false` after a change that could not be written to storage. */
  saved: boolean;
  change: (next: Settings) => void;
  reset: () => void;
}

/** Holds the settings in memory and mirrors every change to storage. */
export function useSettings(storage: SettingsStorage | undefined): SettingsController {
  const [settings, setSettings] = useState(() => loadSettings(storage));
  const [saved, setSaved] = useState(true);

  const change = useCallback(
    (next: Settings) => {
      setSettings(next);
      setSaved(saveSettings(storage, next));
    },
    [storage],
  );

  const reset = useCallback(() => {
    setSettings(defaultSettings);
    setSaved(clearSettings(storage));
  }, [storage]);

  return { settings, saved, change, reset };
}
