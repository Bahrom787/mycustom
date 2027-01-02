use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

use aether_core::library::{ImportOutcome, Library};
use aether_core::store::Store;
use serde::Serialize;

/// Everything the commands share. Lives in the app's data folder:
///
/// ```text
/// aether.db   library, desktop snapshot and change journal
/// library/    imported wallpapers
/// backup/     copies of the wallpapers Windows showed before the first change
/// ```
pub struct AppState {
    store: Mutex<Store>,
    pub library: Library,
    pub backups: PathBuf,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportReport {
    pub added: u32,
    pub already_present: u32,
    pub failed: Vec<ImportFailure>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFailure {
    /// File name only: the full path stays on the native side.
    pub name: String,
    pub code: &'static str,
}

impl AppState {
    pub fn open(data_dir: &Path) -> aether_core::Result<Self> {
        fs::create_dir_all(data_dir)?;
        Ok(Self {
            store: Mutex::new(Store::open(&data_dir.join("aether.db"))?),
            library: Library::open(data_dir.join("library"))?,
            backups: data_dir.join("backup"),
        })
    }

    /// The database. A panic while holding the lock cannot leave SQLite
    /// half-written (every change is a transaction), so a poisoned lock is reused.
    pub fn store(&self) -> MutexGuard<'_, Store> {
        self.store
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// Imports each file, carrying on past the ones that fail.
    pub fn import(&self, paths: &[PathBuf]) -> ImportReport {
        let mut report = ImportReport::default();
        for path in paths {
            let store = self.store();
            match self.library.import(&store, path) {
                Ok(ImportOutcome::Added(_)) => report.added += 1,
                Ok(ImportOutcome::AlreadyPresent(_)) => report.already_present += 1,
                Err(error) => report.failed.push(ImportFailure {
                    name: path
                        .file_name()
                        .map(|name| name.to_string_lossy().into_owned())
                        .unwrap_or_default(),
                    code: error.code(),
                }),
            }
        }
        report
    }
}
