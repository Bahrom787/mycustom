import type { MessageKey } from './en';

export const ru: Record<MessageKey, string> = {
  'app.name': 'AETHER Custom',

  'nav.label': 'Разделы',
  'nav.wallpapers': 'Обои',
  'nav.appearance': 'Оформление приложения',

  'wallpapers.title': 'Обои',
  'wallpapers.lead':
    'Добавленные изображения копируются в AETHER и продолжают работать, даже если переместить или удалить оригиналы.',
  'wallpapers.add': 'Добавить изображения',
  'wallpapers.addHint': 'PNG, JPEG или WebP до 64 МБ. Файлы можно и перетащить в окно.',
  'wallpapers.library': 'Библиотека',
  'wallpapers.empty':
    'Библиотека пуста. Добавьте изображение, чтобы поставить его на рабочий стол.',
  'wallpapers.onMonitor': 'На мониторе {monitors}',
  'wallpapers.onMonitors': 'На мониторах {monitors}',
  'wallpapers.target.label': 'Где',
  'wallpapers.target.all': 'Все мониторы',
  'wallpapers.target.monitor': 'Монитор {number}',
  'wallpapers.fit.label': 'Заполнение',
  'wallpapers.fit.hint': 'Windows применяет один способ заполнения ко всем мониторам.',
  'wallpapers.fit.fill': 'Заполнить',
  'wallpapers.fit.fit': 'Вписать',
  'wallpapers.fit.stretch': 'Растянуть',
  'wallpapers.fit.center': 'По центру',
  'wallpapers.fit.tile': 'Замостить',
  'wallpapers.fit.span': 'На все экраны',
  'wallpapers.apply': 'Установить',
  'wallpapers.applied': 'Обои установлены.',
  'wallpapers.applyFailed': 'Обои не установлены: {reason}.',
  'wallpapers.remove': 'Удалить из библиотеки',
  'wallpapers.removed': 'Удалено из библиотеки.',
  'wallpapers.removeFailed': 'Изображение не удалено: {reason}.',
  'wallpapers.loadFailed': 'Библиотека не загрузилась: {reason}.',
  'wallpapers.retry': 'Повторить',
  'wallpapers.desktopUnavailable':
    'Сейчас нельзя изменить рабочий стол: {reason}. Добавлять изображения в библиотеку можно.',

  'import.added': 'Добавлено: {count}.',
  'import.alreadyPresent': 'Уже были в библиотеке: {count}.',
  'import.failed': 'Не добавлено: {name} — {reason}.',
  'import.dialogFailed': 'Изображения не добавлены: {reason}.',

  'restore.title': 'Исходные обои Windows',
  'restore.saved':
    'Сохранены {date}. Вернут обои, способ заполнения и цвет фона, которые были до первого изменения.',
  'restore.none':
    'AETHER ещё не менял обои. Перед первым изменением он сохранит текущие, чтобы к ним всегда можно было вернуться.',
  'restore.action': 'Вернуть как было',
  'restore.done': 'Исходные обои возвращены. Мониторов: {count}.',
  'restore.monitorsMissing': 'Сейчас не подключено мониторов: {count}. Их обои остались как есть.',
  'restore.imagesMissing': 'Не найдено исходных изображений: {count}.',
  'restore.slideshow':
    'Раньше было включено слайд-шоу. Включите его снова: Параметры → Персонализация → Фон.',
  'restore.failed':
    'Исходные обои не возвращены: {reason}. Ничего не потеряно, попробуйте ещё раз.',

  'browserOnly.title': 'Обои ставятся в приложении для Windows',
  'browserOnly.body':
    'Эта страница открыта в браузере, а он не может менять рабочий стол. Оформление приложения можно настроить и здесь.',

  'error.file.too_large': 'файл больше 64 МБ',
  'error.file.unsupported_format': 'это не изображение PNG, JPEG или WebP',
  'error.file.undecodable': 'изображение повреждено',
  'error.file.image_too_large': 'сторона изображения длиннее 16 384 пикселей',
  'error.wallpaper.not_found': 'изображения больше нет в библиотеке',
  'error.monitor.not_found': 'монитор больше не подключён',
  'error.wallpaper.in_use': 'оно сейчас на экране; сначала поставьте другие обои',
  'error.restore.nothing': 'возвращать нечего',
  'error.desktop.refused': 'Windows отклонил изменение',
  'error.desktop.unsupported': 'эта система не поддерживается',
  'error.io': 'не удалось прочитать или записать файл',
  'error.database': 'не удалось сохранить данные приложения',
  'error.unknown': 'что-то пошло не так',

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
