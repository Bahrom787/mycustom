import type { ComponentPropsWithoutRef } from 'react';

import { cx } from './cx';

export interface GlassSurfaceProps extends ComponentPropsWithoutRef<'div'> {
  /** `panel` floats above the canvas; `card` sits inside a panel. */
  level?: 'panel' | 'card';
  /** Render as a landmark when the surface is a region of the page. */
  as?: 'div' | 'section' | 'aside' | 'header';
}

/** A translucent surface. Becomes a solid one when transparency is reduced. */
export function GlassSurface({
  level = 'panel',
  as: Element = 'div',
  className,
  ...rest
}: GlassSurfaceProps) {
  return <Element className={cx('ae-glass', `ae-glass--${level}`, className)} {...rest} />;
}
