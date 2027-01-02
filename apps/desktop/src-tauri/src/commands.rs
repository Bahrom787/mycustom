//! Commands the interface can call. Each runs off the main thread, opens the
//! desktop for the duration of the call and reports failures as a stable code.

use aether_core::desktop::{self, DesktopState, Fit, RestoreReport, Target};
use base64::Engine as _;
use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::state::{AppState, ImportReport};

/// What the interface receives when a command fails.
#[derive(Debug, Serialize)]
pub struct CommandError {
    /// Stable identifier, translated by the interface.
    code: &'static str,
    /// Technical detail, for logs and bug reports.
    message: String,
}

impl From<aether_core::Error> for CommandError {
    fn from(error: aether_core::Error) -> Self {
        Self {
            code: error.code(),
            message: error.to_string(),
        }
    }
}

type CommandResult<T> = Result<T, CommandError>;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperView {
    id: i64,
    name: String,
    width: u32,
    height: u32,
    bytes: u64,
    added_at: i64,
    /// `data:` URL of a small JPEG, allowed by the window's content security policy.
    thumbnail: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryState {
    wallpapers: Vec<WallpaperView>,
    /// `None` when the desktop cannot be read; `desktop_error` says why.
    desktop: Option<DesktopState>,
    desktop_error: Option<&'static str>,
}

#[tauri::command(async)]
pub fn library_state(state: State<'_, AppState>) -> CommandResult<LibraryState> {
    let store = state.store();
    let wallpapers = store
        .wallpapers()?
        .into_iter()
        .map(|record| WallpaperView {
            thumbnail: format!(
                "data:image/jpeg;base64,{}",
                base64::engine::general_purpose::STANDARD.encode(&record.thumbnail)
            ),
            id: record.id,
            name: record.name,
            width: record.width,
            height: record.height,
            bytes: record.bytes,
            added_at: record.added_at,
        })
        .collect();

    let desktop = aether_windows::open_desktop()
        .and_then(|backend| desktop::state(backend.as_ref(), &store, &state.library));
    let (desktop, desktop_error) = match desktop {
        Ok(desktop) => (Some(desktop), None),
        Err(error) => (None, Some(error.code())),
    };
    Ok(LibraryState {
        wallpapers,
        desktop,
        desktop_error,
    })
}

/// Opens the native file dialog and imports what the person picks.
/// Returns `None` when the dialog is cancelled.
#[tauri::command(async)]
pub fn library_import_dialog(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<Option<ImportReport>> {
    let picked = app
        .dialog()
        .file()
        .add_filter("PNG, JPEG, WebP", &["png", "jpg", "jpeg", "webp"])
        .blocking_pick_files();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let paths: Vec<_> = picked
        .into_iter()
        .filter_map(|file| file.into_path().ok())
        .collect();
    Ok(Some(state.import(&paths)))
}

#[tauri::command(async)]
pub fn library_remove(state: State<'_, AppState>, id: i64) -> CommandResult<()> {
    let backend = aether_windows::open_desktop()?;
    let store = state.store();
    desktop::remove_wallpaper(backend.as_ref(), &store, &state.library, id)?;
    Ok(())
}

#[tauri::command(async)]
pub fn wallpaper_apply(
    state: State<'_, AppState>,
    id: i64,
    target: Target,
    fit: Fit,
) -> CommandResult<()> {
    let backend = aether_windows::open_desktop()?;
    let mut store = state.store();
    desktop::apply(
        backend.as_ref(),
        &mut store,
        &state.library,
        &state.backups,
        id,
        &target,
        fit,
    )?;
    Ok(())
}

#[tauri::command(async)]
pub fn wallpaper_restore(state: State<'_, AppState>) -> CommandResult<RestoreReport> {
    let backend = aether_windows::open_desktop()?;
    let mut store = state.store();
    Ok(desktop::restore(
        backend.as_ref(),
        &mut store,
        &state.backups,
    )?)
}
