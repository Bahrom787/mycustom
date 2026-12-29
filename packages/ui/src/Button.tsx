import type { ComponentPropsWithoutRef } from 'react';

import { cx } from './cx';

export interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  /** `primary` for the one main action in view; `quiet` for everything else. */
  variant?: 'primary' | 'quiet';
}

export function Button({ variant = 'quiet', type = 'button', className, ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx('ae-button', `ae-button--${variant}`, className)} {...rest} />
  );
}
