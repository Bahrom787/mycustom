/// Commands the interface may call. Each one gets an `allow-…` permission that
/// `capabilities/default.json` grants explicitly; nothing else is reachable.
const COMMANDS: &[&str] = &[
    "library_state",
    "library_import_dialog",
    "library_remove",
    "wallpaper_apply",
    "wallpaper_restore",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run the Tauri build script");
}
