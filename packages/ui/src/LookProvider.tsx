import { useEffect, type ReactNode } from 'react';

import { resolveLook, type LookPreferences } from './look';
import { useSystemSignals } from './useSystemSignals';

export interface LookProviderProps {
  preferences: LookPreferences;
  children: ReactNode;
}

/**
 * Applies the resolved look to the document root as `data-*` attributes. The
 * token stylesheet keys every colour, blur and duration off those attributes,
 * so one attribute change restyles the whole window.
 */
export function LookProvider({ preferences, children }: LookProviderProps) {
  const system = useSystemSignals();
  const { appearance, motion, transparency } = resolveLook(preferences, system);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.appearance = appearance;
    root.dataset.motion = motion;
    root.dataset.transparency = transparency;
  }, [appearance, motion, transparency]);

  return children;
}
