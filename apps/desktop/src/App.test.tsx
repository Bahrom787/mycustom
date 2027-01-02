import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { App } from './App';
import { SETTINGS_KEY, type Settings, type SettingsStorage } from './settings/settings';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

const root = () => document.documentElement;
const saved = () =>
  JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? 'null') as Settings | null;

/** Renders the app in a plain browser (no desktop shell) and opens the appearance section. */
async function renderApp(systemLanguages: string[] = ['en-US'], storage?: SettingsStorage) {
  const view = render(
    <App
      storage={storage ?? window.localStorage}
      systemLanguages={systemLanguages}
      desktop={undefined}
    />,
  );
  const nav = within(screen.getByRole('navigation'));
  await userEvent.click(nav.getByRole('button', { name: /appearance|Оформление/ }));
  return view;
}

async function choose(group: string, option: string) {
  const radios = within(screen.getByRole('radiogroup', { name: group }));
  await userEvent.click(radios.getByRole('radio', { name: option }));
}

describe('App', () => {
  it('opens on the wallpapers section and switches sections', async () => {
    render(<App storage={window.localStorage} systemLanguages={['en-US']} desktop={undefined} />);
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }));
    expect(nav.getByRole('button', { name: 'Wallpapers' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      screen.getByRole('heading', { name: 'Wallpapers are set in the Windows app' }),
    ).toBeDefined();

    await userEvent.click(nav.getByRole('button', { name: 'App appearance' }));
    expect(nav.getByRole('button', { name: 'App appearance' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'App appearance' })).toBeDefined();
  });

  it('starts in the system language with the system look', async () => {
    await renderApp(['ru-RU', 'en-US']);
    expect(screen.getByRole('heading', { level: 1, name: 'Оформление приложения' })).toBeDefined();
    expect(root().lang).toBe('ru');
    expect(root().dataset).toMatchObject({
      appearance: 'light',
      motion: 'full',
      transparency: 'full',
    });
    expect(saved()).toBeNull();
  });

  it('applies and saves a theme choice', async () => {
    await renderApp();
    await choose('Theme', 'AMOLED');
    expect(root().dataset.appearance).toBe('amoled');
    expect(saved()?.look.appearance).toBe('amoled');
  });

  it('applies and saves animation and glass choices', async () => {
    await renderApp();
    await choose('Animations', 'Off');
    await choose('Glass', 'Solid');
    expect(root().dataset).toMatchObject({ motion: 'reduced', transparency: 'reduced' });
    expect(saved()?.look).toEqual({
      appearance: 'system',
      motion: 'reduced',
      transparency: 'reduced',
    });
  });

  it('switches language at once and remembers it', async () => {
    await renderApp();
    await choose('Language', 'Русский');
    expect(screen.getByRole('heading', { level: 1, name: 'Оформление приложения' })).toBeDefined();
    expect(screen.getByRole('radiogroup', { name: 'Тема' })).toBeDefined();
    expect(root().lang).toBe('ru');
    expect(saved()?.locale).toBe('ru');
  });

  it('restores saved settings on the next launch', async () => {
    const first = await renderApp();
    await choose('Theme', 'Dark');
    await choose('Language', 'Русский');
    first.unmount();

    await renderApp();
    expect(root().dataset.appearance).toBe('dark');
    expect(
      within(screen.getByRole('radiogroup', { name: 'Тема' }))
        .getByRole('radio', { name: 'Тёмная' })
        .getAttribute('aria-checked'),
    ).toBe('true');
  });

  it('resets to the defaults and says so', async () => {
    await renderApp();
    await choose('Theme', 'Dark');
    await choose('Language', 'Русский');
    await userEvent.click(screen.getByRole('button', { name: 'Сбросить настройки' }));

    expect(root().dataset.appearance).toBe('light');
    expect(root().lang).toBe('en');
    expect(saved()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Settings reset.');

    await choose('Theme', 'Light');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('keeps working and warns when settings cannot be saved', async () => {
    const readOnly: SettingsStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
      removeItem: () => undefined,
    };
    await renderApp(['en-US'], readOnly);
    await choose('Theme', 'Dark');
    expect(root().dataset.appearance).toBe('dark');
    expect(screen.getByRole('status').textContent).toMatch(/could not be saved/);
  });

  it('shows the current time in the preview', async () => {
    await renderApp();
    const preview = within(screen.getByRole('complementary', { name: 'Preview' }));
    expect(preview.getByRole('time').textContent).toMatch(/\d{1,2}:\d{2}/);
  });
});
