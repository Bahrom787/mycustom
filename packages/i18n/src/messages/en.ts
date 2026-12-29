/** English is the reference catalogue: its keys define what every other language must provide. */
export const en = {
  'app.name': 'AETHER Custom',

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
