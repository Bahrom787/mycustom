import { localeNames, locales, type Locale, type Translate } from '@aether/i18n';
import { Button, GlassSurface, SegmentedControl, SettingRow } from '@aether/ui';
import { useId } from 'react';

import type { Settings } from '../settings/settings';

export interface AppearanceSettingsProps {
  settings: Settings;
  /** The language in use, which is the system's when `settings.locale` is `system`. */
  locale: Locale;
  t: Translate;
  saved: boolean;
  justReset: boolean;
  onChange: (next: Settings) => void;
  onReset: () => void;
}

const appearanceValues = ['system', 'light', 'dark', 'amoled'] as const;
const motionValues = ['system', 'full', 'reduced'] as const;
const transparencyValues = ['system', 'full', 'reduced'] as const;

export function AppearanceSettings({
  settings,
  locale,
  t,
  saved,
  justReset,
  onChange,
  onReset,
}: AppearanceSettingsProps) {
  const titleId = useId();
  const { look } = settings;

  return (
    <GlassSurface as="section" aria-labelledby={titleId} className="settings">
      <div className="settings__head">
        <h1 id={titleId} className="ae-text-headline">
          {t('settings.title')}
        </h1>
        <p className="ae-text-secondary">{t('settings.lead')}</p>
      </div>

      <div>
        <SettingRow label={t('settings.theme.label')} hint={t('settings.theme.hint')}>
          {({ labelId, hintId }) => (
            <SegmentedControl
              labelledBy={labelId}
              describedBy={hintId}
              value={look.appearance}
              options={appearanceValues.map((value) => ({
                value,
                label: t(`settings.theme.${value}`),
              }))}
              onChange={(appearance) => {
                onChange({ ...settings, look: { ...look, appearance } });
              }}
            />
          )}
        </SettingRow>

        <SettingRow label={t('settings.language.label')}>
          {({ labelId }) => (
            <SegmentedControl
              labelledBy={labelId}
              value={locale}
              options={locales.map((value) => ({ value, label: localeNames[value] }))}
              onChange={(next) => {
                onChange({ ...settings, locale: next });
              }}
            />
          )}
        </SettingRow>

        <SettingRow label={t('settings.motion.label')} hint={t('settings.motion.hint')}>
          {({ labelId, hintId }) => (
            <SegmentedControl
              labelledBy={labelId}
              describedBy={hintId}
              value={look.motion}
              options={motionValues.map((value) => ({
                value,
                label: t(`settings.motion.${value}`),
              }))}
              onChange={(motion) => {
                onChange({ ...settings, look: { ...look, motion } });
              }}
            />
          )}
        </SettingRow>

        <SettingRow label={t('settings.transparency.label')} hint={t('settings.transparency.hint')}>
          {({ labelId, hintId }) => (
            <SegmentedControl
              labelledBy={labelId}
              describedBy={hintId}
              value={look.transparency}
              options={transparencyValues.map((value) => ({
                value,
                label: t(`settings.transparency.${value}`),
              }))}
              onChange={(transparency) => {
                onChange({ ...settings, look: { ...look, transparency } });
              }}
            />
          )}
        </SettingRow>
      </div>

      <div className="settings__footer">
        <Button onClick={onReset}>{t('settings.reset')}</Button>
        <p role="status" className="ae-text-secondary">
          {!saved ? t('settings.notSaved') : justReset ? t('settings.resetDone') : ''}
        </p>
      </div>
    </GlassSurface>
  );
}
