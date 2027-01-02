import { describe, expect, it } from 'vitest';

import {
  catalogues,
  createTranslator,
  detectLocale,
  isLocale,
  localeNames,
  locales,
} from './index';

describe('catalogues', () => {
  it.each(locales)('%s provides every message, none of them empty', (locale) => {
    expect(Object.keys(catalogues[locale]).sort()).toEqual(Object.keys(catalogues.en).sort());
    for (const [key, message] of Object.entries(catalogues[locale])) {
      expect(message.trim(), key).not.toBe('');
    }
  });

  it('translates Russian rather than copying English', () => {
    const untranslated = Object.entries(catalogues.ru)
      .filter(([key, message]) => message === catalogues.en[key as keyof typeof catalogues.en])
      .map(([key]) => key);
    // Brand names and the display technology keep their spelling.
    expect(untranslated).toEqual(['app.name', 'settings.theme.amoled']);
  });

  it('names every language in itself', () => {
    expect(Object.keys(localeNames).sort()).toEqual([...locales].sort());
  });
});

describe('detectLocale', () => {
  it('picks the first supported language', () => {
    expect(detectLocale(['ru-RU', 'en-US'])).toBe('ru');
    expect(detectLocale(['de-DE', 'RU'])).toBe('ru');
    expect(detectLocale(['en-GB', 'ru'])).toBe('en');
  });

  it('falls back to English', () => {
    expect(detectLocale([])).toBe('en');
    expect(detectLocale(['uz-UZ', 'kk'])).toBe('en');
  });
});

describe('createTranslator', () => {
  it('returns messages in the requested language', () => {
    expect(createTranslator('ru')('settings.theme.dark')).toBe('Тёмная');
    expect(createTranslator('en')('settings.theme.dark')).toBe('Dark');
  });
});

describe('isLocale', () => {
  it('narrows unknown values', () => {
    expect(isLocale('ru')).toBe(true);
    expect(isLocale('de')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
