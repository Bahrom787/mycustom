import type { Locale, Translate } from '@aether/i18n';
import { Button, GlassSurface, SegmentedControl, SettingRow } from '@aether/ui';
import { useCallback, useEffect, useId, useState } from 'react';

import {
  DesktopError,
  fits,
  type DesktopApi,
  type Fit,
  type ImportReport,
  type LibraryState,
  type MonitorState,
  type RestoreReport,
  type Target,
  type WallpaperView,
} from '../desktop/api';
import './wallpapers.css';

export interface WallpapersProps {
  /** `undefined` outside the desktop app, where the desktop cannot be changed. */
  api: DesktopApi | undefined;
  locale: Locale;
  t: Translate;
}

export function Wallpapers({ api, locale, t }: WallpapersProps) {
  if (!api) {
    return (
      <GlassSurface as="section" aria-labelledby="browser-only" className="wallpapers-note">
        <h1 id="browser-only" className="ae-text-headline">
          {t('browserOnly.title')}
        </h1>
        <p className="ae-text-secondary">{t('browserOnly.body')}</p>
      </GlassSurface>
    );
  }
  return <WallpaperLibrary api={api} locale={locale} t={t} />;
}

type Load = { status: 'loading' } | { status: 'failed'; reason: string } | { status: 'ready' };

interface Message {
  tone: 'info' | 'error';
  lines: string[];
}

function reason(t: Translate, error: unknown): string {
  return t(`error.${DesktopError.from(error).code}`);
}

function importLines(t: Translate, report: ImportReport): string[] {
  const lines: string[] = [];
  if (report.added > 0) lines.push(t('import.added', { count: report.added }));
  if (report.alreadyPresent > 0) {
    lines.push(t('import.alreadyPresent', { count: report.alreadyPresent }));
  }
  for (const failure of report.failed) {
    lines.push(t('import.failed', { name: failure.name, reason: t(`error.${failure.code}`) }));
  }
  return lines;
}

function restoreLines(t: Translate, report: RestoreReport): string[] {
  const lines = [t('restore.done', { count: report.monitorsRestored })];
  if (report.monitorsMissing > 0) {
    lines.push(t('restore.monitorsMissing', { count: report.monitorsMissing }));
  }
  if (report.imagesMissing > 0) {
    lines.push(t('restore.imagesMissing', { count: report.imagesMissing }));
  }
  if (report.slideshowWasActive) lines.push(t('restore.slideshow'));
  return lines;
}

function WallpaperLibrary({ api, locale, t }: { api: DesktopApi; locale: Locale; t: Translate }) {
  const titleId = useId();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [library, setLibrary] = useState<LibraryState | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [target, setTarget] = useState<string>('all');
  const [fit, setFit] = useState<Fit | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const refresh = useCallback(
    () =>
      api.state().then(
        (next) => {
          setLibrary(next);
          setLoad({ status: 'ready' });
          setSelectedId((current) =>
            next.wallpapers.some((wallpaper) => wallpaper.id === current)
              ? current
              : (next.wallpapers[0]?.id ?? null),
          );
          setTarget((current) =>
            current === 'all' || next.desktop?.monitors.some((monitor) => monitor.id === current)
              ? current
              : 'all',
          );
          setFit((current) => current ?? next.desktop?.fit ?? 'fill');
        },
        (error: unknown) => {
          setLoad({ status: 'failed', reason: reason(t, error) });
        },
      ),
    [api, t],
  );

  useEffect(() => {
    void refresh();
    return api.onLibraryChanged((report) => {
      setMessage({ tone: 'info', lines: importLines(t, report) });
      void refresh();
    });
  }, [api, refresh, t]);

  /** Runs one action at a time, then reloads the library whatever happened. */
  async function run(action: () => Promise<Message | null>, failure: (why: string) => string) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage({ tone: 'error', lines: [failure(reason(t, error))] });
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  if (load.status === 'loading') {
    return <section aria-busy="true" aria-labelledby={titleId} className="wallpapers" />;
  }
  if (load.status === 'failed' || !library) {
    return (
      <GlassSurface as="section" aria-labelledby={titleId} className="wallpapers-note">
        <h1 id={titleId} className="ae-text-headline">
          {t('wallpapers.title')}
        </h1>
        <p role="alert">
          {t('wallpapers.loadFailed', {
            reason: load.status === 'failed' ? load.reason : t('error.unknown'),
          })}
        </p>
        <div>
          <Button onClick={() => void refresh()}>{t('wallpapers.retry')}</Button>
        </div>
      </GlassSurface>
    );
  }

  const { desktop, wallpapers } = library;
  const selected = wallpapers.find((wallpaper) => wallpaper.id === selectedId) ?? null;
  const monitors = desktop?.monitors ?? [];
  const spanAllowed = target === 'all' && monitors.length > 1;
  const availableFits = fits.filter((option) => option !== 'span' || spanAllowed);
  const chosenFit: Fit =
    fit !== null && availableFits.includes(fit) ? fit : (desktop?.fit ?? 'fill');
  const effectiveFit: Fit = availableFits.includes(chosenFit) ? chosenFit : 'fill';
  const chosenTarget: Target = target === 'all' ? { kind: 'all' } : { kind: 'monitor', id: target };

  return (
    <div className="wallpapers">
      <GlassSurface as="section" aria-labelledby={titleId} className="wallpapers__library">
        <div className="wallpapers__head">
          <div className="wallpapers__intro">
            <h1 id={titleId} className="ae-text-headline">
              {t('wallpapers.title')}
            </h1>
            <p className="ae-text-secondary">{t('wallpapers.lead')}</p>
          </div>
          <div className="wallpapers__add">
            <Button
              variant={wallpapers.length === 0 ? 'primary' : 'quiet'}
              disabled={busy}
              onClick={() =>
                void run(
                  async () => {
                    const report = await api.importDialog();
                    return report ? { tone: 'info', lines: importLines(t, report) } : null;
                  },
                  (why) => t('import.dialogFailed', { reason: why }),
                )
              }
            >
              {t('wallpapers.add')}
            </Button>
            <p className="ae-text-caption ae-text-secondary">{t('wallpapers.addHint')}</p>
          </div>
        </div>

        {desktop === null && (
          <p className="wallpapers__warning" role="alert">
            {t('wallpapers.desktopUnavailable', {
              reason: t(`error.${library.desktopError ?? 'unknown'}`),
            })}
          </p>
        )}

        {wallpapers.length === 0 ? (
          <p className="wallpapers__empty ae-text-secondary">{t('wallpapers.empty')}</p>
        ) : (
          <ul className="wallpapers__grid" aria-label={t('wallpapers.library')}>
            {wallpapers.map((wallpaper) => (
              <li key={wallpaper.id}>
                <Thumbnail
                  wallpaper={wallpaper}
                  selected={wallpaper.id === selectedId}
                  shownOn={monitors
                    .filter((monitor) => monitor.wallpaperId === wallpaper.id)
                    .map((monitor) => monitor.number)}
                  locale={locale}
                  t={t}
                  onSelect={() => {
                    setSelectedId(wallpaper.id);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </GlassSurface>

      <div className="wallpapers__side">
        {selected && (
          <Details
            wallpaper={selected}
            locale={locale}
            t={t}
            busy={busy}
            canApply={desktop !== null}
            monitors={monitors}
            target={target}
            onTarget={setTarget}
            fits={availableFits}
            fit={effectiveFit}
            onFit={setFit}
            onApply={() =>
              void run(
                async () => {
                  await api.apply(selected.id, chosenTarget, effectiveFit);
                  return { tone: 'info', lines: [t('wallpapers.applied')] };
                },
                (why) => t('wallpapers.applyFailed', { reason: why }),
              )
            }
            onRemove={() =>
              void run(
                async () => {
                  await api.remove(selected.id);
                  return { tone: 'info', lines: [t('wallpapers.removed')] };
                },
                (why) => t('wallpapers.removeFailed', { reason: why }),
              )
            }
          />
        )}

        {desktop !== null && (
          <Restore
            takenAt={desktop.snapshotTakenAt}
            locale={locale}
            t={t}
            busy={busy}
            onRestore={() =>
              void run(
                async () => ({ tone: 'info', lines: restoreLines(t, await api.restore()) }),
                (why) => t('restore.failed', { reason: why }),
              )
            }
          />
        )}

        <div
          role="status"
          className={
            message?.tone === 'error' ? 'wallpapers__message is-error' : 'wallpapers__message'
          }
        >
          {message?.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

function resolution(wallpaper: WallpaperView, locale: Locale): string {
  const number = new Intl.NumberFormat(locale);
  return `${number.format(wallpaper.width)} × ${number.format(wallpaper.height)}`;
}

interface ThumbnailProps {
  wallpaper: WallpaperView;
  selected: boolean;
  shownOn: number[];
  locale: Locale;
  t: Translate;
  onSelect: () => void;
}

function Thumbnail({ wallpaper, selected, shownOn, locale, t, onSelect }: ThumbnailProps) {
  const shown =
    shownOn.length === 0
      ? null
      : t(shownOn.length === 1 ? 'wallpapers.onMonitor' : 'wallpapers.onMonitors', {
          monitors: shownOn.join(', '),
        });
  return (
    <button type="button" className="thumbnail" aria-pressed={selected} onClick={onSelect}>
      <img src={wallpaper.thumbnail} alt="" className="thumbnail__image" draggable={false} />
      <span className="thumbnail__name ae-text-body-strong">{wallpaper.name}</span>
      <span className="thumbnail__meta ae-text-caption ae-text-secondary ae-text-numeric">
        {resolution(wallpaper, locale)}
      </span>
      {shown !== null && <span className="thumbnail__badge ae-text-caption">{shown}</span>}
    </button>
  );
}

interface DetailsProps {
  wallpaper: WallpaperView;
  locale: Locale;
  t: Translate;
  busy: boolean;
  canApply: boolean;
  monitors: MonitorState[];
  target: string;
  onTarget: (target: string) => void;
  fits: Fit[];
  fit: Fit;
  onFit: (fit: Fit) => void;
  onApply: () => void;
  onRemove: () => void;
}

function Details({
  wallpaper,
  locale,
  t,
  busy,
  canApply,
  monitors,
  target,
  onTarget,
  fits: fitOptions,
  fit,
  onFit,
  onApply,
  onRemove,
}: DetailsProps) {
  const titleId = useId();
  const megabytes = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'megabyte',
    maximumFractionDigits: 1,
  }).format(wallpaper.bytes / 1_000_000);

  return (
    <GlassSurface as="section" aria-labelledby={titleId} className="details">
      <img src={wallpaper.thumbnail} alt="" className="details__image" />
      <div>
        <h2 id={titleId} className="ae-text-title details__name">
          {wallpaper.name}
        </h2>
        <p className="ae-text-caption ae-text-secondary ae-text-numeric">
          {resolution(wallpaper, locale)}, {megabytes}
        </p>
      </div>

      {canApply && (
        <div>
          {monitors.length > 1 && (
            <SettingRow label={t('wallpapers.target.label')}>
              {({ labelId }) => (
                <SegmentedControl
                  labelledBy={labelId}
                  value={target}
                  options={[
                    { value: 'all', label: t('wallpapers.target.all') },
                    ...monitors.map((monitor) => ({
                      value: monitor.id,
                      label: t('wallpapers.target.monitor', { number: monitor.number }),
                    })),
                  ]}
                  onChange={onTarget}
                />
              )}
            </SettingRow>
          )}
          <SettingRow label={t('wallpapers.fit.label')} hint={t('wallpapers.fit.hint')}>
            {({ labelId, hintId }) => (
              <SegmentedControl
                labelledBy={labelId}
                describedBy={hintId}
                value={fit}
                options={fitOptions.map((value) => ({
                  value,
                  label: t(`wallpapers.fit.${value}`),
                }))}
                onChange={onFit}
              />
            )}
          </SettingRow>
        </div>
      )}

      <div className="details__actions">
        {canApply && (
          <Button variant="primary" disabled={busy} onClick={onApply}>
            {t('wallpapers.apply')}
          </Button>
        )}
        <Button disabled={busy} onClick={onRemove}>
          {t('wallpapers.remove')}
        </Button>
      </div>
    </GlassSurface>
  );
}

interface RestoreProps {
  takenAt: number | null;
  locale: Locale;
  t: Translate;
  busy: boolean;
  onRestore: () => void;
}

function Restore({ takenAt, locale, t, busy, onRestore }: RestoreProps) {
  const titleId = useId();
  return (
    <GlassSurface as="section" level="card" aria-labelledby={titleId} className="restore">
      <h2 id={titleId} className="ae-text-body-strong">
        {t('restore.title')}
      </h2>
      {takenAt === null ? (
        <p className="ae-text-caption ae-text-secondary">{t('restore.none')}</p>
      ) : (
        <>
          <p className="ae-text-caption ae-text-secondary">
            {t('restore.saved', {
              date: new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(takenAt),
            })}
          </p>
          <div>
            <Button disabled={busy} onClick={onRestore}>
              {t('restore.action')}
            </Button>
          </div>
        </>
      )}
    </GlassSurface>
  );
}
