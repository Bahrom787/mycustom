import { describe, expect, it } from 'vitest';

import {
  catalogues,
  createTranslator,
  detectLocale,
  format,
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

  it('uses the same placeholders in every language', () => {
    const placeholders = (message: string) =>
      [...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [key, message] of Object.entries(catalogues.en)) {
      expect(placeholders(catalogues.ru[key as keyof typeof catalogues.en]), key).toEqual(
        placeholders(message),
      );
    }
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

describe('format', () => {
  it('fills placeholders and leaves unknown ones', () => {
    expect(format('Added: {count}.', { count: 3 })).toBe('Added: 3.');
    expect(format('{a} and {b}', { a: 'x' })).toBe('x and {b}');
    expect(format('No placeholders')).toBe('No placeholders');
  });

  it('is used by the translator', () => {
    expect(createTranslator('ru')('import.added', { count: 2 })).toBe('Добавлено: 2.');
  });
});
