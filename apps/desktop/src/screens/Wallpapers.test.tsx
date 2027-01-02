import { createTranslator } from '@aether/i18n';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DesktopError,
  type DesktopApi,
  type ImportReport,
  type LibraryState,
  type WallpaperView,
} from '../desktop/api';
import { Wallpapers } from './Wallpapers';

afterEach(cleanup);

const t = createTranslator('en');

function wallpaper(id: number, name: string): WallpaperView {
  return {
    id,
    name,
    width: 3840,
    height: 2160,
    bytes: 4_200_000,
    addedAt: 1_700_000_000_000 + id,
    thumbnail: 'data:image/jpeg;base64,AAAA',
  };
}

/** An in-memory shell that behaves like the real one for these calls. */
function fakeApi(initial: Partial<LibraryState> = {}) {
  let library: LibraryState = {
    wallpapers: [wallpaper(2, 'Dunes'), wallpaper(1, 'Harbour')],
    desktop: {
      monitors: [
        { id: 'LEFT', number: 1, width: 2560, height: 1440, primary: true, wallpaperId: null },
        { id: 'RIGHT', number: 2, width: 1920, height: 1080, primary: false, wallpaperId: null },
      ],
      fit: 'fill',
      snapshotTakenAt: null,
    },
    desktopError: null,
    ...initial,
  };
  let changed: ((report: ImportReport) => void) | undefined;

  const api = {
    state: vi.fn(() => Promise.resolve(structuredClone(library))),
    importDialog: vi.fn((): Promise<ImportReport | null> => {
      library = { ...library, wallpapers: [wallpaper(3, 'Forest'), ...library.wallpapers] };
      return Promise.resolve({
        added: 1,
        alreadyPresent: 1,
        failed: [{ name: 'notes.txt', code: 'file.unsupported_format' }],
      });
    }),
    remove: vi.fn((id: number) => {
      library = { ...library, wallpapers: library.wallpapers.filter((w) => w.id !== id) };
      return Promise.resolve();
    }),
    apply: vi.fn((id: number, target: Parameters<DesktopApi['apply']>[1]) => {
      const desktop = library.desktop;
      if (desktop) {
        library = {
          ...library,
          desktop: {
            ...desktop,
            snapshotTakenAt: desktop.snapshotTakenAt ?? Date.UTC(2027, 0, 2, 12, 30),
            monitors: desktop.monitors.map((monitor) =>
              target.kind === 'all' || target.id === monitor.id
                ? { ...monitor, wallpaperId: id }
                : monitor,
            ),
          },
        };
      }
      return Promise.resolve();
    }),
    restore: vi.fn(() =>
      Promise.resolve({
        monitorsRestored: 1,
        monitorsMissing: 1,
        imagesMissing: 0,
        slideshowWasActive: true,
      }),
    ),
    onLibraryChanged: vi.fn((handler: (report: ImportReport) => void) => {
      changed = handler;
      return () => {
        changed = undefined;
      };
    }),
  } satisfies DesktopApi;

  return {
    api,
    dropFiles(report: ImportReport, added: WallpaperView) {
      library = { ...library, wallpapers: [added, ...library.wallpapers] };
      changed?.(report);
    },
  };
}

async function ready() {
  return screen.findByRole('heading', { level: 1, name: 'Wallpapers' });
}

const status = () => screen.getByRole('status');

describe('Wallpapers', () => {
  it('explains that the browser cannot change the desktop', () => {
    render(<Wallpapers api={undefined} locale="en" t={t} />);
    expect(
      screen.getByRole('heading', { name: 'Wallpapers are set in the Windows app' }),
    ).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the library with the newest image selected', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    const library = within(screen.getByRole('list', { name: 'Library' }));
    const items = library.getAllByRole('button');
    expect(items.map((item) => item.textContent)).toEqual([
      'Dunes3,840 × 2,160',
      'Harbour3,840 × 2,160',
    ]);
    expect(items[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { level: 2, name: 'Dunes' })).toBeDefined();
    expect(screen.getByText('3,840 × 2,160, 4.2 MB')).toBeDefined();
  });

  it('sets the wallpaper on all monitors with the chosen fit', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    await userEvent.click(screen.getByRole('radio', { name: 'Span' }));
    await userEvent.click(screen.getByRole('button', { name: 'Set as wallpaper' }));

    expect(api.apply).toHaveBeenCalledExactlyOnceWith(2, { kind: 'all' }, 'span');
    await waitFor(() => {
      expect(status().textContent).toBe('Wallpaper set.');
    });
    expect(screen.getByRole('button', { name: /Dunes/ }).textContent).toContain('On monitors 1, 2');
  });

  it('sets the wallpaper on one monitor, where spanning makes no sense', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    await userEvent.click(screen.getByRole('radio', { name: 'Span' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Monitor 2' }));
    expect(screen.queryByRole('radio', { name: 'Span' })).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Fit' }));
    await userEvent.click(screen.getByRole('button', { name: /Harbour/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Set as wallpaper' }));

    expect(api.apply).toHaveBeenCalledExactlyOnceWith(1, { kind: 'monitor', id: 'RIGHT' }, 'fit');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Harbour/ }).textContent).toContain('On monitor 2');
    });
  });

  it('offers to restore once the desktop was changed, and reports the result', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();
    expect(screen.getByText(/has not changed your wallpaper yet/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Restore original wallpaper' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Set as wallpaper' }));
    const restore = await screen.findByRole('button', { name: 'Restore original wallpaper' });
    expect(screen.getByText(/^Saved on Jan 2, 2027/)).toBeDefined();

    await userEvent.click(restore);
    expect(api.restore).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect([...status().querySelectorAll('p')].map((line) => line.textContent)).toEqual([
        'Original wallpaper restored. Monitors: 1.',
        'Not connected now: 1. Their wallpaper stays as it is.',
        'A slideshow was on before. Turn it on again in Settings → Personalization → Background.',
      ]);
    });
  });

  it('imports from the file dialog and reports every file', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    await userEvent.click(screen.getByRole('button', { name: 'Add images' }));
    await waitFor(() => {
      expect([...status().querySelectorAll('p')].map((line) => line.textContent)).toEqual([
        'Added: 1.',
        'Already in the library: 1.',
        'Not added: notes.txt — it is not a PNG, JPEG or WebP image.',
      ]);
    });
    expect(screen.getByRole('button', { name: /Forest/ })).toBeDefined();
  });

  it('says nothing when the file dialog is cancelled', async () => {
    const { api } = fakeApi();
    api.importDialog.mockResolvedValueOnce(null);
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();
    await userEvent.click(screen.getByRole('button', { name: 'Add images' }));
    await waitFor(() => {
      expect(api.state).toHaveBeenCalledTimes(2);
    });
    expect(status().textContent).toBe('');
  });

  it('refreshes when files are dropped on the window', async () => {
    const world = fakeApi();
    render(<Wallpapers api={world.api} locale="en" t={t} />);
    await ready();

    world.dropFiles({ added: 1, alreadyPresent: 0, failed: [] }, wallpaper(9, 'Dropped'));
    expect(await screen.findByRole('button', { name: /Dropped/ })).toBeDefined();
    expect(status().textContent).toBe('Added: 1.');
  });

  it('explains why a wallpaper on screen cannot be removed', async () => {
    const { api } = fakeApi();
    api.remove.mockRejectedValueOnce(new DesktopError('wallpaper.in_use', 'in use'));
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    await userEvent.click(screen.getByRole('button', { name: 'Remove from library' }));
    await waitFor(() => {
      expect(status().textContent).toBe(
        'The image was not removed: it is on screen; set another wallpaper first.',
      );
    });
    expect(screen.getByRole('button', { name: /Dunes/ })).toBeDefined();
  });

  it('removes an image and selects the next one', async () => {
    const { api } = fakeApi();
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();

    await userEvent.click(screen.getByRole('button', { name: 'Remove from library' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Dunes/ })).toBeNull();
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Harbour' })).toBeDefined();
    expect(status().textContent).toBe('Removed from the library.');
  });

  it('invites to add images when the library is empty', async () => {
    const { api } = fakeApi({ wallpapers: [] });
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();
    expect(screen.getByText(/The library is empty/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Set as wallpaper' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add images' }).className).toContain('primary');
  });

  it('keeps the library usable when the desktop cannot be read', async () => {
    const { api } = fakeApi({ desktop: null, desktopError: 'desktop.refused' });
    render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();
    expect(screen.getByRole('alert').textContent).toBe(
      'The desktop cannot be changed right now: Windows refused the change. You can still add images to the library.',
    );
    expect(screen.queryByRole('button', { name: 'Set as wallpaper' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add images' })).toBeDefined();
  });

  it('offers to retry when the library does not load', async () => {
    const { api } = fakeApi();
    api.state.mockRejectedValueOnce({ code: 'database', message: 'locked' });
    render(<Wallpapers api={api} locale="en" t={t} />);

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The library did not load: the app data could not be saved.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('list', { name: 'Library' })).toBeDefined();
  });

  it('stops listening for dropped files when it goes away', async () => {
    const { api } = fakeApi();
    const { unmount } = render(<Wallpapers api={api} locale="en" t={t} />);
    await ready();
    unmount();
    expect(api.onLibraryChanged).toHaveBeenCalled();
  });
});

describe('DesktopError.from', () => {
  it('keeps known codes and hides unknown ones', () => {
    expect(DesktopError.from({ code: 'io', message: 'denied' })).toMatchObject({
      code: 'io',
      message: 'denied',
    });
    expect(DesktopError.from({ code: 'something.new' }).code).toBe('unknown');
    expect(DesktopError.from('boom').code).toBe('unknown');
  });
});
