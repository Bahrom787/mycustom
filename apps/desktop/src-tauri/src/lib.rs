//! Native shell of AETHER Custom.
//!
//! The interface reaches the system only through the commands in [`commands`],
//! each granted explicitly in `capabilities/default.json`. File paths never come
//! from the web view: they come from the native file dialog or from files the
//! person drops on the window.

mod commands;
mod state;

use tauri::{Emitter, Manager, WindowEvent};

/// Starts the application and blocks until it exits.
///
/// # Panics
///
/// Panics if the web view cannot be created, for example when the `WebView2`
/// runtime is missing, or if the app's data folder cannot be opened.
pub fn run() {
    tauri::Builder::default()
        // A second launch brings the running window forward instead of starting again.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            app.manage(state::AppState::open(&data_dir)?);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                let app = window.app_handle().clone();
                let paths = paths.clone();
                tauri::async_runtime::spawn_blocking(move || {
                    let report = app.state::<state::AppState>().import(&paths);
                    let _ = app.emit("library-changed", report);
                });
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::library_state,
            commands::library_import_dialog,
            commands::library_remove,
            commands::wallpaper_apply,
            commands::wallpaper_restore,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start AETHER Custom");
}
