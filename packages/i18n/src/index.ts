import { en, type MessageKey } from './messages/en';
import { ru } from './messages/ru';

export type { MessageKey };

export const locales = ['ru', 'en'] as const;
export type Locale = (typeof locales)[number];

/** Each language is named in itself, so people can find theirs whatever the current language is. */
export const localeNames: Record<Locale, string> = {
  ru: 'Русский',
  en: 'English',
};

export const catalogues: Record<Locale, Record<MessageKey, string>> = { ru, en };

export function isLocale(value: unknown): value is Locale {
  return (locales as readonly unknown[]).includes(value);
}

/**
 * Picks the first supported language from a list of BCP 47 tags, such as
 * `navigator.languages`. Falls back to English.
 */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0];
    if (isLocale(language)) return language;
  }
  return 'en';
}

/** Values for `{name}` placeholders in a message. */
export type MessageValues = Record<string, string | number>;

export type Translate = (key: MessageKey, values?: MessageValues) => string;

/** Replaces `{name}` placeholders. Unknown placeholders are left as they are. */
export function format(template: string, values: MessageValues = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

export function createTranslator(locale: Locale): Translate {
  const catalogue = catalogues[locale];
  return (key, values) => format(catalogue[key], values);
}
