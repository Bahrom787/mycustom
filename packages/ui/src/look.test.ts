import { describe, expect, it } from 'vitest';

import { defaultLookPreferences, resolveLook, type SystemSignals } from './look';

const neutral: SystemSignals = {
  prefersDark: false,
  prefersReducedMotion: false,
  prefersReducedTransparency: false,
  prefersMoreContrast: false,
};

describe('resolveLook', () => {
  it('follows the system by default', () => {
    expect(resolveLook(defaultLookPreferences, neutral)).toEqual({
      appearance: 'light',
      motion: 'full',
      transparency: 'full',
    });
    expect(
      resolveLook(defaultLookPreferences, {
        prefersDark: true,
        prefersReducedMotion: true,
        prefersReducedTransparency: true,
        prefersMoreContrast: false,
      }),
    ).toEqual({ appearance: 'dark', motion: 'reduced', transparency: 'reduced' });
  });

  it('turns glass solid when the system asks for more contrast', () => {
    expect(
      resolveLook(defaultLookPreferences, { ...neutral, prefersMoreContrast: true }).transparency,
    ).toBe('reduced');
  });

  it('lets an explicit choice override the system in both directions', () => {
    const insistent: SystemSignals = {
      prefersDark: true,
      prefersReducedMotion: true,
      prefersReducedTransparency: true,
      prefersMoreContrast: true,
    };
    expect(
      resolveLook({ appearance: 'light', motion: 'full', transparency: 'full' }, insistent),
    ).toEqual({ appearance: 'light', motion: 'full', transparency: 'full' });
    expect(
      resolveLook({ appearance: 'amoled', motion: 'reduced', transparency: 'reduced' }, neutral),
    ).toEqual({ appearance: 'amoled', motion: 'reduced', transparency: 'reduced' });
  });
});
