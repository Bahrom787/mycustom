/** English is the reference catalogue: its keys define what every other language must provide. */
export const en = {
  'app.name': 'AETHER Custom',

  'nav.label': 'Sections',
  'nav.wallpapers': 'Wallpapers',
  'nav.appearance': 'App appearance',

  'wallpapers.title': 'Wallpapers',
  'wallpapers.lead':
    'Images you add are copied into AETHER, so they keep working if you move or delete the originals.',
  'wallpapers.add': 'Add images',
  'wallpapers.addHint': 'PNG, JPEG or WebP up to 64 MB. You can also drop files onto the window.',
  'wallpapers.library': 'Library',
  'wallpapers.empty': 'The library is empty. Add an image to put it on your desktop.',
  'wallpapers.onMonitor': 'On monitor {monitors}',
  'wallpapers.onMonitors': 'On monitors {monitors}',
  'wallpapers.target.label': 'Where',
  'wallpapers.target.all': 'All monitors',
  'wallpapers.target.monitor': 'Monitor {number}',
  'wallpapers.fit.label': 'Fit',
  'wallpapers.fit.hint': 'Windows uses the same fit on every monitor.',
  'wallpapers.fit.fill': 'Fill',
  'wallpapers.fit.fit': 'Fit',
  'wallpapers.fit.stretch': 'Stretch',
  'wallpapers.fit.center': 'Center',
  'wallpapers.fit.tile': 'Tile',
  'wallpapers.fit.span': 'Span',
  'wallpapers.apply': 'Set as wallpaper',
  'wallpapers.applied': 'Wallpaper set.',
  'wallpapers.applyFailed': 'The wallpaper was not set: {reason}.',
  'wallpapers.remove': 'Remove from library',
  'wallpapers.removed': 'Removed from the library.',
  'wallpapers.removeFailed': 'The image was not removed: {reason}.',
  'wallpapers.loadFailed': 'The library did not load: {reason}.',
  'wallpapers.retry': 'Try again',
  'wallpapers.desktopUnavailable':
    'The desktop cannot be changed right now: {reason}. You can still add images to the library.',

  'import.added': 'Added: {count}.',
  'import.alreadyPresent': 'Already in the library: {count}.',
  'import.failed': 'Not added: {name} — {reason}.',
  'import.dialogFailed': 'The images were not added: {reason}.',

  'restore.title': 'Original Windows wallpaper',
  'restore.saved':
    'Saved on {date}. Brings back the wallpaper, fit and background colour from before the first change.',
  'restore.none':
    'AETHER has not changed your wallpaper yet. Before the first change it saves the current one, so you can always go back.',
  'restore.action': 'Restore original wallpaper',
  'restore.done': 'Original wallpaper restored. Monitors: {count}.',
  'restore.monitorsMissing': 'Not connected now: {count}. Their wallpaper stays as it is.',
  'restore.imagesMissing': 'Original images not found: {count}.',
  'restore.slideshow':
    'A slideshow was on before. Turn it on again in Settings → Personalization → Background.',
  'restore.failed':
    'The original wallpaper was not restored: {reason}. Nothing was lost; try again.',

  'browserOnly.title': 'Wallpapers are set in the Windows app',
  'browserOnly.body':
    'This page is open in a browser, which cannot change the desktop. App appearance settings work here too.',

  'error.file.too_large': 'the file is larger than 64 MB',
  'error.file.unsupported_format': 'it is not a PNG, JPEG or WebP image',
  'error.file.undecodable': 'the image is damaged',
  'error.file.image_too_large': 'a side of the image is longer than 16,384 pixels',
  'error.wallpaper.not_found': 'the image is no longer in the library',
  'error.monitor.not_found': 'the monitor is no longer connected',
  'error.wallpaper.in_use': 'it is on screen; set another wallpaper first',
  'error.restore.nothing': 'there is nothing to restore',
  'error.desktop.refused': 'Windows refused the change',
  'error.desktop.unsupported': 'this system is not supported',
  'error.io': 'a file could not be read or written',
  'error.database': 'the app data could not be saved',
  'error.unknown': 'something unexpected went wrong',

  'settings.title': 'App appearance',
  'settings.lead':
    'These settings change the AETHER Custom window only. Your desktop and phone stay as they are.',

  'settings.theme.label': 'Theme',
  'settings.theme.hint': 'AMOLED uses pure black, which saves power on OLED screens.',
  'settings.theme.system': 'Match system',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.theme.amoled': 'AMOLED',

  'settings.language.label': 'Language',

  'settings.motion.label': 'Animations',
  'settings.motion.hint': 'Turn them off if movement in the interface bothers you.',
  'settings.motion.system': 'Match system',
  'settings.motion.full': 'On',
  'settings.motion.reduced': 'Off',

  'settings.transparency.label': 'Glass',
  'settings.transparency.hint': 'Solid panels are easier to read and lighter on the graphics card.',
  'settings.transparency.system': 'Match system',
  'settings.transparency.full': 'Translucent',
  'settings.transparency.reduced': 'Solid',

  'settings.reset': 'Reset settings',
  'settings.resetDone': 'Settings reset.',
  'settings.notSaved':
    'Settings could not be saved on this device. They stay in effect until you close the window.',

  'preview.title': 'Preview',
  'preview.caption': 'Panels, text and colours with the settings you chose.',
  'preview.swatch.canvas': 'Background',
  'preview.swatch.surface': 'Panel',
  'preview.swatch.accent': 'Accent',
  'preview.swatch.text': 'Text',
} as const;

export type MessageKey = keyof typeof en;
