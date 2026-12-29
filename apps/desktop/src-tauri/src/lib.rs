//! Native shell of AETHER Custom.
//!
//! Stage 1 hosts the interface and nothing else: no commands are exposed to the
//! web view and no system settings are touched. System integration arrives with
//! stage 2 (see ROADMAP.md).

/// Starts the application and blocks until it exits.
///
/// # Panics
///
/// Panics if the web view cannot be created, for example when the `WebView2`
/// runtime is missing.
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("failed to start AETHER Custom");
}
