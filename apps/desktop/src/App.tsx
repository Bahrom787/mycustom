import { createTranslator, detectLocale } from '@aether/i18n';
import { LookProvider } from '@aether/ui';
import { useEffect, useMemo, useState } from 'react';

import type { DesktopApi } from './desktop/api';
import { Logo } from './Logo';
import { AppearanceSettings } from './screens/AppearanceSettings';
import { LookPreview } from './screens/LookPreview';
import { Wallpapers } from './screens/Wallpapers';
import type { Settings, SettingsStorage } from './settings/settings';
import { useSettings } from './settings/useSettings';

export interface AppProps {
  /** Where settings are kept; `undefined` when the host offers no storage. */
  storage: SettingsStorage | undefined;
  /** Languages the operating system prefers, most wanted first. */
  systemLanguages: readonly string[];
  /** The native shell; `undefined` when the interface runs in a plain browser. */
  desktop: DesktopApi | undefined;
}

const sections = ['wallpapers', 'appearance'] as const;
type Section = (typeof sections)[number];

export function App({ storage, systemLanguages, desktop }: AppProps) {
  const { settings, saved, change, reset } = useSettings(storage);
  const [justReset, setJustReset] = useState(false);
  const [section, setSection] = useState<Section>('wallpapers');

  const locale = settings.locale === 'system' ? detectLocale(systemLanguages) : settings.locale;
  const t = useMemo(() => createTranslator(locale), [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('app.name');
  }, [locale, t]);

  function onChange(next: Settings) {
    setJustReset(false);
    change(next);
  }

  function onReset() {
    reset();
    setJustReset(true);
  }

  return (
    <LookProvider preferences={settings.look}>
      <div className="ae-canvas app">
        <header className="app__header">
          <p className="app__wordmark">
            <Logo />
            AETHER <span>Custom</span>
          </p>
          <nav aria-label={t('nav.label')} className="app__nav">
            {sections.map((name) => (
              <button
                key={name}
                type="button"
                className="app__nav-item"
                aria-current={section === name ? 'page' : undefined}
                onClick={() => {
                  setSection(name);
                }}
              >
                {t(`nav.${name}`)}
              </button>
            ))}
          </nav>
        </header>
        <main className="app__main">
          {section === 'wallpapers' ? (
            <Wallpapers api={desktop} locale={locale} t={t} />
          ) : (
            <div className="app__appearance">
              <AppearanceSettings
                settings={settings}
                locale={locale}
                t={t}
                saved={saved}
                justReset={justReset}
                onChange={onChange}
                onReset={onReset}
              />
              <LookPreview locale={locale} t={t} />
            </div>
          )}
        </main>
      </div>
    </LookProvider>
  );
}
