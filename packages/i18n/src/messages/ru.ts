import type { MessageKey } from './en';

export const ru: Record<MessageKey, string> = {
  'app.name': 'AETHER Custom',

  'settings.title': 'Оформление приложения',
  'settings.lead':
    'Эти настройки меняют только окно AETHER Custom. Рабочий стол и телефон остаются как есть.',

  'settings.theme.label': 'Тема',
  'settings.theme.hint': 'AMOLED — чистый чёрный цвет, он экономит заряд на OLED-экранах.',
  'settings.theme.system': 'Как в системе',
  'settings.theme.light': 'Светлая',
  'settings.theme.dark': 'Тёмная',
  'settings.theme.amoled': 'AMOLED',

  'settings.language.label': 'Язык',

  'settings.motion.label': 'Анимации',
  'settings.motion.hint': 'Отключите, если движение в интерфейсе мешает.',
  'settings.motion.system': 'Как в системе',
  'settings.motion.full': 'Включены',
  'settings.motion.reduced': 'Отключены',

  'settings.transparency.label': 'Стекло',
  'settings.transparency.hint': 'Сплошные панели легче читать, и они меньше нагружают видеокарту.',
  'settings.transparency.system': 'Как в системе',
  'settings.transparency.full': 'Прозрачное',
  'settings.transparency.reduced': 'Сплошное',

  'settings.reset': 'Сбросить настройки',
  'settings.resetDone': 'Настройки сброшены.',
  'settings.notSaved':
    'Не удалось сохранить настройки на этом устройстве. Они действуют, пока окно открыто.',

  'preview.title': 'Предпросмотр',
  'preview.caption': 'Панели, текст и цвета с выбранными настройками.',
  'preview.swatch.canvas': 'Фон',
  'preview.swatch.surface': 'Панель',
  'preview.swatch.accent': 'Акцент',
  'preview.swatch.text': 'Текст',
};
