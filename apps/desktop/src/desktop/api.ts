/**
 * The interface's view of the native shell. Types mirror the Rust structs in
 * `src-tauri/src/commands.rs` and `crates/aether-core`.
 */
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export const fits = ['fill', 'fit', 'stretch', 'center', 'tile', 'span'] as const;
export type Fit = (typeof fits)[number];

export type Target = { kind: 'all' } | { kind: 'monitor'; id: string };

export interface WallpaperView {
  id: number;
  name: string;
  width: number;
  height: number;
  bytes: number;
  addedAt: number;
  /** `data:` URL of a small JPEG. */
  thumbnail: string;
}

export interface MonitorState {
  id: string;
  /** 1-based, left to right. */
  number: number;
  width: number;
  height: number;
  primary: boolean;
  wallpaperId: number | null;
}

export interface DesktopState {
  monitors: MonitorState[];
  fit: Fit;
  /** When the original desktop was recorded; `null` when nothing needs restoring. */
  snapshotTakenAt: number | null;
}

export interface LibraryState {
  wallpapers: WallpaperView[];
  desktop: DesktopState | null;
  desktopError: ErrorCode | null;
}

export interface ImportReport {
  added: number;
  alreadyPresent: number;
  failed: { name: string; code: ErrorCode }[];
}

export interface RestoreReport {
  monitorsRestored: number;
  monitorsMissing: number;
  imagesMissing: number;
  slideshowWasActive: boolean;
}

export const errorCodes = [
  'file.too_large',
  'file.unsupported_format',
  'file.undecodable',
  'file.image_too_large',
  'wallpaper.not_found',
  'monitor.not_found',
  'wallpaper.in_use',
  'restore.nothing',
  'desktop.refused',
  'desktop.unsupported',
  'io',
  'database',
] as const;
export type ErrorCode = (typeof errorCodes)[number] | 'unknown';

/** A failed command, as the shell reports it. */
export class DesktopError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DesktopError';
  }

  static from(value: unknown): DesktopError {
    if (value instanceof DesktopError) return value;
    if (typeof value === 'object' && value !== null && 'code' in value) {
      const { code, message } = value as { code: unknown; message?: unknown };
      const known = (errorCodes as readonly unknown[]).includes(code);
      return new DesktopError(
        known ? (code as ErrorCode) : 'unknown',
        typeof message === 'string' ? message : String(code),
      );
    }
    return new DesktopError('unknown', String(value));
  }
}

export interface DesktopApi {
  state(): Promise<LibraryState>;
  /** Opens the native file dialog; `null` when it is cancelled. */
  importDialog(): Promise<ImportReport | null>;
  remove(id: number): Promise<void>;
  apply(id: number, target: Target, fit: Fit): Promise<void>;
  restore(): Promise<RestoreReport>;
  /** Files dropped on the window were imported. Returns a function that stops listening. */
  onLibraryChanged(handler: (report: ImportReport) => void): () => void;
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw DesktopError.from(error);
  }
}

function tauriDesktopApi(): DesktopApi {
  return {
    state: () => call('library_state'),
    importDialog: () => call('library_import_dialog'),
    remove: (id) => call('library_remove', { id }),
    apply: (id, target, fit) => call('wallpaper_apply', { id, target, fit }),
    restore: () => call('wallpaper_restore'),
    onLibraryChanged(handler) {
      let stopped = false;
      let unlisten: (() => void) | undefined;
      void listen<ImportReport>('library-changed', (event) => {
        handler(event.payload);
      }).then((stop) => {
        if (stopped) stop();
        else unlisten = stop;
      });
      return () => {
        stopped = true;
        unlisten?.();
      };
    },
  };
}

/** The shell's API inside the desktop app; `undefined` in a plain browser. */
export function desktopApi(): DesktopApi | undefined {
  return isTauri() ? tauriDesktopApi() : undefined;
}
