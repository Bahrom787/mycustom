import type { Locale, Translate } from '@aether/i18n';
import { GlassSurface } from '@aether/ui';
import { useId } from 'react';

import { useNow } from '../useNow';

export interface LookPreviewProps {
  locale: Locale;
  t: Translate;
}

const swatches = ['canvas', 'surface', 'accent', 'text'] as const;

/** Shows the current look on real content: the time, a glass card and the main colours. */
export function LookPreview({ locale, t }: LookPreviewProps) {
  const titleId = useId();
  const now = useNow();
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(now);
  const date = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  return (
    <GlassSurface as="aside" aria-labelledby={titleId} className="preview">
      <div>
        <h2 id={titleId} className="ae-text-title">
          {t('preview.title')}
        </h2>
        <p className="ae-text-secondary">{t('preview.caption')}</p>
      </div>

      <div className="preview__stage">
        <GlassSurface level="card" className="preview__card">
          <time dateTime={now.toISOString()} className="ae-text-display ae-text-numeric">
            {time}
          </time>
          <span className="preview__date ae-text-secondary">{date}</span>
        </GlassSurface>
      </div>

      <ul className="preview__swatches">
        {swatches.map((name) => (
          <li key={name} className="ae-text-caption">
            <span className={`preview__swatch preview__swatch--${name}`} aria-hidden="true" />
            {t(`preview.swatch.${name}`)}
          </li>
        ))}
      </ul>
    </GlassSurface>
  );
}
