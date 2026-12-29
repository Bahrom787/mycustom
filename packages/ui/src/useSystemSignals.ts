import { useSyncExternalStore } from 'react';

import type { SystemSignals } from './look';

const queries = {
  prefersDark: '(prefers-color-scheme: dark)',
  prefersReducedMotion: '(prefers-reduced-motion: reduce)',
  prefersReducedTransparency: '(prefers-reduced-transparency: reduce)',
  prefersMoreContrast: '(prefers-contrast: more)',
} as const satisfies Record<keyof SystemSignals, string>;

const signalNames = Object.keys(queries) as (keyof SystemSignals)[];

/** Not every host implements `matchMedia` (older web views, test environments). */
function mediaQuery(query: string): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined;
}

function subscribe(onChange: () => void): () => void {
  const lists = signalNames.flatMap((name) => mediaQuery(queries[name]) ?? []);
  for (const list of lists) list.addEventListener('change', onChange);
  return () => {
    for (const list of lists) list.removeEventListener('change', onChange);
  };
}

/** Encodes the four booleans as one primitive so React can compare snapshots by value. */
function snapshot(): string {
  return signalNames.map((name) => (mediaQuery(queries[name])?.matches ? '1' : '0')).join('');
}

/** Tracks the OS appearance and accessibility settings, updating when they change. */
export function useSystemSignals(): SystemSignals {
  const bits = useSyncExternalStore(subscribe, snapshot);
  return Object.fromEntries(
    signalNames.map((name, index) => [name, bits[index] === '1']),
  ) as Record<keyof SystemSignals, boolean>;
}
