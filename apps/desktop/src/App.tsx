import { createTranslator, detectLocale } from '@aether/i18n';
import { LookProvider } from '@aether/ui';
import { useEffect, useMemo, useState } from 'react';

import { Logo } from './Logo';
import { AppearanceSettings } from './screens/AppearanceSettings';
import { LookPreview } from './screens/LookPreview';
import type { Settings, SettingsStorage } from './settings/settings';
import { useSettings } from './settings/useSettings';

export interface AppProps {
  /** Where settings are kept; `undefined` when the host offers no storage. */
  storage: SettingsStorage | undefined;
  /** Languages the operating system prefers, most wanted first. */
  systemLanguages: readonly string[];
}

export function App({ storage, systemLanguages }: AppProps) {
  const { settings, saved, change, reset } = useSettings(storage);
  const [justReset, setJustReset] = useState(false);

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
        </header>
        <main className="app__main">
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
        </main>
      </div>
    </LookProvider>
  );
}
