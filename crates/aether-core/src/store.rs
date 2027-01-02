//! SQLite storage: the wallpaper library, the snapshot of the desktop as it was
//! before AETHER changed it, and a journal of every system change.

use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension, Row, Transaction};
use serde::Serialize;

use crate::desktop::Fit;
use crate::Result;

/// Schema migrations, applied in order. `PRAGMA user_version` records how many ran.
const MIGRATIONS: &[&str] = &[r"
    CREATE TABLE wallpapers (
        id         INTEGER PRIMARY KEY,
        sha256     TEXT    NOT NULL UNIQUE,
        name       TEXT    NOT NULL,
        file       TEXT    NOT NULL,
        width      INTEGER NOT NULL,
        height     INTEGER NOT NULL,
        bytes      INTEGER NOT NULL,
        added_at   INTEGER NOT NULL,
        thumbnail  BLOB    NOT NULL
    );

    -- At most one snapshot: the desktop before the first change since the last restore.
    CREATE TABLE snapshot (
        id               INTEGER PRIMARY KEY CHECK (id = 1),
        taken_at         INTEGER NOT NULL,
        fit              TEXT    NOT NULL,
        background_color INTEGER NOT NULL,
        slideshow        INTEGER NOT NULL
    );

    CREATE TABLE snapshot_monitors (
        monitor_id    TEXT PRIMARY KEY,
        position      INTEGER NOT NULL,
        original_path TEXT NOT NULL,
        backup_file   TEXT
    );

    CREATE TABLE journal (
        id     INTEGER PRIMARY KEY,
        at     INTEGER NOT NULL,
        action TEXT    NOT NULL,
        detail TEXT    NOT NULL
    );
"];

/// Milliseconds since the Unix epoch.
#[must_use]
pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| {
            i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX)
        })
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperRecord {
    pub id: i64,
    pub sha256: String,
    /// Name shown to the person, taken from the imported file.
    pub name: String,
    /// File name inside the library folder.
    pub file: String,
    pub width: u32,
    pub height: u32,
    pub bytes: u64,
    pub added_at: i64,
    #[serde(skip)]
    pub thumbnail: Vec<u8>,
}

#[derive(Debug, Clone)]
pub struct NewWallpaper {
    pub sha256: String,
    pub name: String,
    pub file: String,
    pub width: u32,
    pub height: u32,
    pub bytes: u64,
    pub thumbnail: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Snapshot {
    pub taken_at: i64,
    pub fit: Fit,
    pub background_color: u32,
    pub slideshow: bool,
    pub monitors: Vec<MonitorSnapshot>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MonitorSnapshot {
    pub monitor_id: String,
    /// Order of the monitor when the snapshot was taken.
    pub position: u32,
    /// The wallpaper path the desktop reported; empty when there was none.
    pub original_path: String,
    /// Copy of that file inside the backup folder, if one could be made.
    pub backup_file: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JournalEntry {
    pub at: i64,
    pub action: String,
    pub detail: String,
}

pub struct Store {
    connection: Connection,
}

impl Store {
    /// Opens (creating if needed) the database file and brings its schema up to date.
    ///
    /// # Errors
    ///
    /// Returns a database error if the file cannot be opened or migrated.
    pub fn open(path: &Path) -> Result<Self> {
        Self::init(Connection::open(path)?)
    }

    /// An in-memory database, for tests.
    ///
    /// # Errors
    ///
    /// Returns a database error if the schema cannot be created.
    pub fn open_in_memory() -> Result<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(mut connection: Connection) -> Result<Self> {
        connection.pragma_update(None, "journal_mode", "WAL")?;
        connection.pragma_update(None, "foreign_keys", true)?;
        let applied: usize =
            connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
        if applied < MIGRATIONS.len() {
            let transaction = connection.transaction()?;
            for migration in &MIGRATIONS[applied..] {
                transaction.execute_batch(migration)?;
            }
            transaction.pragma_update(None, "user_version", MIGRATIONS.len())?;
            transaction.commit()?;
        }
        Ok(Self { connection })
    }

    // ---------- Wallpapers ----------

    /// # Errors
    ///
    /// Returns a database error, including when the same `sha256` is already stored.
    pub fn insert_wallpaper(&self, new: &NewWallpaper) -> Result<WallpaperRecord> {
        let added_at = now_ms();
        self.connection.execute(
            "INSERT INTO wallpapers (sha256, name, file, width, height, bytes, added_at, thumbnail)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                new.sha256,
                new.name,
                new.file,
                new.width,
                new.height,
                i64::try_from(new.bytes).unwrap_or(i64::MAX),
                added_at,
                new.thumbnail
            ],
        )?;
        Ok(WallpaperRecord {
            id: self.connection.last_insert_rowid(),
            sha256: new.sha256.clone(),
            name: new.name.clone(),
            file: new.file.clone(),
            width: new.width,
            height: new.height,
            bytes: new.bytes,
            added_at,
            thumbnail: new.thumbnail.clone(),
        })
    }

    /// # Errors
    ///
    /// Returns a database error.
    pub fn wallpaper(&self, id: i64) -> Result<Option<WallpaperRecord>> {
        Ok(self
            .connection
            .query_row(
                "SELECT * FROM wallpapers WHERE id = ?1",
                [id],
                wallpaper_from_row,
            )
            .optional()?)
    }

    /// # Errors
    ///
    /// Returns a database error.
    pub fn wallpaper_by_sha256(&self, sha256: &str) -> Result<Option<WallpaperRecord>> {
        Ok(self
            .connection
            .query_row(
                "SELECT * FROM wallpapers WHERE sha256 = ?1",
                [sha256],
                wallpaper_from_row,
            )
            .optional()?)
    }

    /// Newest first.
    ///
    /// # Errors
    ///
    /// Returns a database error.
    pub fn wallpapers(&self) -> Result<Vec<WallpaperRecord>> {
        let mut statement = self
            .connection
            .prepare("SELECT * FROM wallpapers ORDER BY added_at DESC, id DESC")?;
        let rows = statement.query_map([], wallpaper_from_row)?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    /// Returns whether a row was deleted.
    ///
    /// # Errors
    ///
    /// Returns a database error.
    pub fn delete_wallpaper(&self, id: i64) -> Result<bool> {
        Ok(self
            .connection
            .execute("DELETE FROM wallpapers WHERE id = ?1", [id])?
            > 0)
    }

    // ---------- Snapshot ----------

    /// # Errors
    ///
    /// Returns a database error.
    pub fn snapshot(&self) -> Result<Option<Snapshot>> {
        let header = self
            .connection
            .query_row(
                "SELECT taken_at, fit, background_color, slideshow FROM snapshot WHERE id = 1",
                [],
                |row| {
                    Ok((
                        row.get::<_, i64>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, u32>(2)?,
                        row.get::<_, bool>(3)?,
                    ))
                },
            )
            .optional()?;
        let Some((taken_at, fit, background_color, slideshow)) = header else {
            return Ok(None);
        };
        let mut statement = self.connection.prepare(
            "SELECT monitor_id, position, original_path, backup_file
             FROM snapshot_monitors ORDER BY position",
        )?;
        let monitors = statement
            .query_map([], |row| {
                Ok(MonitorSnapshot {
                    monitor_id: row.get(0)?,
                    position: row.get(1)?,
                    original_path: row.get(2)?,
                    backup_file: row.get(3)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?;
        Ok(Some(Snapshot {
            taken_at,
            fit: Fit::from_code(&fit).unwrap_or(Fit::Fill),
            background_color,
            slideshow,
            monitors,
        }))
    }

    /// Replaces any stored snapshot, atomically.
    ///
    /// # Errors
    ///
    /// Returns a database error; nothing is stored then.
    pub fn save_snapshot(&mut self, snapshot: &Snapshot) -> Result<()> {
        let transaction = self.connection.transaction()?;
        clear_snapshot_in(&transaction)?;
        transaction.execute(
            "INSERT INTO snapshot (id, taken_at, fit, background_color, slideshow)
             VALUES (1, ?1, ?2, ?3, ?4)",
            params![
                snapshot.taken_at,
                snapshot.fit.code(),
                snapshot.background_color,
                snapshot.slideshow
            ],
        )?;
        for monitor in &snapshot.monitors {
            transaction.execute(
                "INSERT INTO snapshot_monitors (monitor_id, position, original_path, backup_file)
                 VALUES (?1, ?2, ?3, ?4)",
                params![
                    monitor.monitor_id,
                    monitor.position,
                    monitor.original_path,
                    monitor.backup_file
                ],
            )?;
        }
        transaction.commit()?;
        Ok(())
    }

    /// # Errors
    ///
    /// Returns a database error.
    pub fn clear_snapshot(&mut self) -> Result<()> {
        let transaction = self.connection.transaction()?;
        clear_snapshot_in(&transaction)?;
        transaction.commit()?;
        Ok(())
    }

    // ---------- Journal ----------

    /// # Errors
    ///
    /// Returns a database error.
    pub fn log(&self, action: &str, detail: &str) -> Result<()> {
        self.connection.execute(
            "INSERT INTO journal (at, action, detail) VALUES (?1, ?2, ?3)",
            params![now_ms(), action, detail],
        )?;
        Ok(())
    }

    /// Newest first.
    ///
    /// # Errors
    ///
    /// Returns a database error.
    pub fn journal(&self, limit: u32) -> Result<Vec<JournalEntry>> {
        let mut statement = self
            .connection
            .prepare("SELECT at, action, detail FROM journal ORDER BY id DESC LIMIT ?1")?;
        let rows = statement.query_map([limit], |row| {
            Ok(JournalEntry {
                at: row.get(0)?,
                action: row.get(1)?,
                detail: row.get(2)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }
}

fn clear_snapshot_in(transaction: &Transaction<'_>) -> rusqlite::Result<()> {
    transaction.execute_batch("DELETE FROM snapshot_monitors; DELETE FROM snapshot;")
}

fn wallpaper_from_row(row: &Row<'_>) -> rusqlite::Result<WallpaperRecord> {
    Ok(WallpaperRecord {
        id: row.get("id")?,
        sha256: row.get("sha256")?,
        name: row.get("name")?,
        file: row.get("file")?,
        width: row.get("width")?,
        height: row.get("height")?,
        bytes: u64::try_from(row.get::<_, i64>("bytes")?).unwrap_or(0),
        added_at: row.get("added_at")?,
        thumbnail: row.get("thumbnail")?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(sha: &str) -> NewWallpaper {
        NewWallpaper {
            sha256: sha.into(),
            name: "Dunes".into(),
            file: format!("{sha}.png"),
            width: 3840,
            height: 2160,
            bytes: 1234,
            thumbnail: vec![1, 2, 3],
        }
    }

    #[test]
    fn stores_and_lists_wallpapers() {
        let store = Store::open_in_memory().unwrap();
        let first = store.insert_wallpaper(&sample("aa")).unwrap();
        let second = store.insert_wallpaper(&sample("bb")).unwrap();

        assert_eq!(store.wallpaper(first.id).unwrap(), Some(first.clone()));
        assert_eq!(
            store.wallpaper_by_sha256("bb").unwrap(),
            Some(second.clone())
        );
        let ids: Vec<i64> = store.wallpapers().unwrap().iter().map(|w| w.id).collect();
        assert!(ids.contains(&first.id) && ids.contains(&second.id));

        assert!(
            store.insert_wallpaper(&sample("aa")).is_err(),
            "duplicate hash"
        );
        assert!(store.delete_wallpaper(first.id).unwrap());
        assert!(!store.delete_wallpaper(first.id).unwrap());
        assert_eq!(store.wallpaper(first.id).unwrap(), None);
    }

    #[test]
    fn replaces_and_clears_the_snapshot() {
        let mut store = Store::open_in_memory().unwrap();
        assert_eq!(store.snapshot().unwrap(), None);

        let snapshot = Snapshot {
            taken_at: 42,
            fit: Fit::Span,
            background_color: 0x00_33_22_11,
            slideshow: true,
            monitors: vec![
                MonitorSnapshot {
                    monitor_id: r"\\?\DISPLAY#B".into(),
                    position: 1,
                    original_path: String::new(),
                    backup_file: None,
                },
                MonitorSnapshot {
                    monitor_id: r"\\?\DISPLAY#A".into(),
                    position: 0,
                    original_path: r"C:\Windows\Web\Wallpaper\img0.jpg".into(),
                    backup_file: Some("0.jpg".into()),
                },
            ],
        };
        store.save_snapshot(&snapshot).unwrap();
        let loaded = store.snapshot().unwrap().unwrap();
        assert_eq!(loaded.fit, Fit::Span);
        assert!(loaded.slideshow);
        assert_eq!(loaded.monitors[0].monitor_id, r"\\?\DISPLAY#A");
        assert_eq!(loaded.monitors[1].original_path, "");

        let replacement = Snapshot {
            monitors: vec![],
            ..snapshot
        };
        store.save_snapshot(&replacement).unwrap();
        assert_eq!(store.snapshot().unwrap().unwrap().monitors.len(), 0);

        store.clear_snapshot().unwrap();
        assert_eq!(store.snapshot().unwrap(), None);
    }

    #[test]
    fn keeps_a_journal_newest_first() {
        let store = Store::open_in_memory().unwrap();
        store.log("apply", "one").unwrap();
        store.log("restore", "two").unwrap();
        let journal = store.journal(10).unwrap();
        assert_eq!(
            journal
                .iter()
                .map(|e| e.action.as_str())
                .collect::<Vec<_>>(),
            ["restore", "apply"]
        );
        assert_eq!(store.journal(1).unwrap().len(), 1);
    }

    #[test]
    fn survives_reopening_a_file() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("aether.db");
        {
            let store = Store::open(&path).unwrap();
            store.insert_wallpaper(&sample("cc")).unwrap();
        }
        let store = Store::open(&path).unwrap();
        assert_eq!(store.wallpapers().unwrap().len(), 1);
    }
}
