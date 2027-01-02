import type { Appearance } from '@aether/design-tokens';

/** What the person asked for. `system` defers to the operating system. */
export interface LookPreferences {
  appearance: 'system' | Appearance;
  motion: 'system' | 'full' | 'reduced';
  transparency: 'system' | 'full' | 'reduced';
}

/** What the operating system reports through media queries. */
export interface SystemSignals {
  prefersDark: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  prefersMoreContrast: boolean;
}

/** What is actually applied to the interface. */
export interface ResolvedLook {
  appearance: Appearance;
  motion: 'full' | 'reduced';
  transparency: 'full' | 'reduced';
}

export const defaultLookPreferences: LookPreferences = {
  appearance: 'system',
  motion: 'system',
  transparency: 'system',
};

/**
 * An explicit choice always wins. `system` follows the OS; a request for more
 * contrast also turns glass into solid panels, because translucency lowers contrast.
 * The OS has no notion of AMOLED, so `system` only ever resolves to light or dark.
 */
export function resolveLook(preferences: LookPreferences, system: SystemSignals): ResolvedLook {
  const systemTransparency =
    system.prefersReducedTransparency || system.prefersMoreContrast ? 'reduced' : 'full';
  return {
    appearance:
      preferences.appearance === 'system'
        ? system.prefersDark
          ? 'dark'
          : 'light'
        : preferences.appearance,
    motion:
      preferences.motion === 'system'
        ? system.prefersReducedMotion
          ? 'reduced'
          : 'full'
        : preferences.motion,
    transparency:
      preferences.transparency === 'system' ? systemTransparency : preferences.transparency,
  };
}
