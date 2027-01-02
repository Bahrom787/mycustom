//! Applying wallpapers, reversibly.
//!
//! Before the first change, the desktop is recorded in a [`Snapshot`] and every
//! wallpaper file it shows is copied into a backup folder. The snapshot stays
//! until the person restores it, so the original desktop can be put back even
//! after a crash, a reboot or the original file being overwritten.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::library::{hex, Library};
use crate::store::{now_ms, MonitorSnapshot, Snapshot, Store};
use crate::{Error, Result};

/// How an image fills the screen. Windows applies one fit to every monitor.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Fit {
    /// Cover the screen, cropping what does not fit.
    Fill,
    /// Show the whole image, leaving bars of background colour.
    Fit,
    Stretch,
    Center,
    Tile,
    /// One image across all monitors.
    Span,
}

impl Fit {
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::Fill => "fill",
            Self::Fit => "fit",
            Self::Stretch => "stretch",
            Self::Center => "center",
            Self::Tile => "tile",
            Self::Span => "span",
        }
    }

    #[must_use]
    pub fn from_code(code: &str) -> Option<Self> {
        [
            Self::Fill,
            Self::Fit,
            Self::Stretch,
            Self::Center,
            Self::Tile,
            Self::Span,
        ]
        .into_iter()
        .find(|fit| fit.code() == code)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Monitor {
    /// Stable device path the desktop uses to address the monitor.
    pub id: String,
    pub rect: Rect,
}

/// The operating system's wallpaper settings. Implemented with
/// `IDesktopWallpaper` on Windows and by a fake in tests.
pub trait DesktopBackend {
    /// Monitors that currently show a desktop.
    ///
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop cannot be queried.
    fn monitors(&self) -> Result<Vec<Monitor>>;
    /// Path of the wallpaper on a monitor, empty when there is none.
    ///
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop cannot be queried.
    fn wallpaper(&self, monitor_id: &str) -> Result<String>;
    /// Sets the wallpaper of a monitor. An empty path removes it.
    ///
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop refuses the change.
    fn set_wallpaper(&self, monitor_id: &str, path: &str) -> Result<()>;
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop cannot be queried.
    fn fit(&self) -> Result<Fit>;
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop refuses the change.
    fn set_fit(&self, fit: Fit) -> Result<()>;
    /// Colour behind the wallpaper, as `0x00BBGGRR`.
    ///
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop cannot be queried.
    fn background_color(&self) -> Result<u32>;
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop refuses the change.
    fn set_background_color(&self, color: u32) -> Result<()>;
    /// Whether a slideshow is changing the wallpaper.
    ///
    /// # Errors
    ///
    /// [`Error::Desktop`] when the desktop cannot be queried.
    fn slideshow_active(&self) -> Result<bool>;
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Target {
    All,
    Monitor { id: String },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorState {
    pub id: String,
    /// 1-based, left to right.
    pub number: u32,
    pub width: u32,
    pub height: u32,
    pub primary: bool,
    /// The library wallpaper shown on this monitor, if it is one of ours.
    pub wallpaper_id: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopState {
    pub monitors: Vec<MonitorState>,
    pub fit: Fit,
    /// When the original desktop was recorded; `None` when nothing needs restoring.
    pub snapshot_taken_at: Option<i64>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreReport {
    pub monitors_restored: u32,
    /// Monitors from the snapshot that are not connected now.
    pub monitors_missing: u32,
    /// Monitors whose original image no longer exists anywhere.
    pub images_missing: u32,
    /// A slideshow was running; Windows needs it switched on again by hand.
    pub slideshow_was_active: bool,
}

/// Monitors sorted left to right, then top to bottom.
fn sorted_monitors(backend: &dyn DesktopBackend) -> Result<Vec<Monitor>> {
    let mut monitors = backend.monitors()?;
    monitors.sort_by_key(|monitor| (monitor.rect.left, monitor.rect.top));
    Ok(monitors)
}

/// Windows paths compare without regard to case or slash direction.
#[must_use]
pub fn same_path(a: &str, b: &str) -> bool {
    fn normalize(path: &str) -> String {
        let path = path.strip_prefix(r"\\?\").unwrap_or(path);
        path.replace('/', "\\").to_lowercase()
    }
    !a.is_empty() && normalize(a) == normalize(b)
}

fn path_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

/// What the desktop shows now, in the terms of the library.
///
/// # Errors
///
/// A desktop or database error.
pub fn state(
    backend: &dyn DesktopBackend,
    store: &Store,
    library: &Library,
) -> Result<DesktopState> {
    let wallpapers: Vec<(i64, String)> = store
        .wallpapers()?
        .iter()
        .map(|record| (record.id, path_string(&library.file_path(record))))
        .collect();

    let mut monitors = Vec::new();
    for (index, monitor) in sorted_monitors(backend)?.into_iter().enumerate() {
        let current = backend.wallpaper(&monitor.id)?;
        let rect = monitor.rect;
        monitors.push(MonitorState {
            number: u32::try_from(index + 1).unwrap_or(u32::MAX),
            width: rect.right.abs_diff(rect.left),
            height: rect.bottom.abs_diff(rect.top),
            primary: rect.left == 0 && rect.top == 0,
            wallpaper_id: wallpapers
                .iter()
                .find(|(_, file)| same_path(file, &current))
                .map(|(id, _)| *id),
            id: monitor.id,
        });
    }
    Ok(DesktopState {
        monitors,
        fit: backend.fit()?,
        snapshot_taken_at: store.snapshot()?.map(|snapshot| snapshot.taken_at),
    })
}

/// Records the desktop and copies its wallpapers, unless a snapshot already exists.
fn ensure_snapshot(
    backend: &dyn DesktopBackend,
    store: &mut Store,
    backup_dir: &Path,
) -> Result<()> {
    if store.snapshot()?.is_some() {
        return Ok(());
    }
    fs::create_dir_all(backup_dir)?;
    let mut monitors = Vec::new();
    for (index, monitor) in sorted_monitors(backend)?.into_iter().enumerate() {
        let position = u32::try_from(index).unwrap_or(u32::MAX);
        let original_path = backend.wallpaper(&monitor.id)?;
        let backup_file = backup(&original_path, position, backup_dir);
        monitors.push(MonitorSnapshot {
            monitor_id: monitor.id,
            position,
            original_path,
            backup_file,
        });
    }
    let snapshot = Snapshot {
        taken_at: now_ms(),
        fit: backend.fit()?,
        background_color: backend.background_color()?,
        slideshow: backend.slideshow_active()?,
        monitors,
    };
    store.save_snapshot(&snapshot)?;
    store.log(
        "snapshot",
        &format!("recorded {} monitor(s)", snapshot.monitors.len()),
    )?;
    Ok(())
}

/// Copies an original wallpaper into the backup folder. Returns the copy's file
/// name, or `None` when there is nothing to copy.
fn backup(original: &str, position: u32, backup_dir: &Path) -> Option<String> {
    if original.is_empty() {
        return None;
    }
    let bytes = fs::read(original).ok()?;
    let extension = Path::new(original)
        .extension()
        .map(|extension| extension.to_string_lossy().to_lowercase())
        .filter(|extension| {
            (1..=5).contains(&extension.len())
                && extension.chars().all(|c| c.is_ascii_alphanumeric())
        })
        .unwrap_or_else(|| "img".to_owned());
    let name = format!(
        "{position}-{}.{extension}",
        &hex(&Sha256::digest(&bytes))[..16]
    );
    let destination = backup_dir.join(&name);
    if !same_path(&path_string(&destination), original) {
        crate::library::write_atomically(&destination, &bytes).ok()?;
    }
    Some(name)
}

/// Shows a library wallpaper on one monitor or all of them.
///
/// # Errors
///
/// [`Error::WallpaperNotFound`], [`Error::MonitorNotFound`], a desktop error
/// (the snapshot is kept, so the change can still be undone) or a storage error.
pub fn apply(
    backend: &dyn DesktopBackend,
    store: &mut Store,
    library: &Library,
    backup_dir: &Path,
    wallpaper_id: i64,
    target: &Target,
    fit: Fit,
) -> Result<()> {
    let record = store
        .wallpaper(wallpaper_id)?
        .ok_or(Error::WallpaperNotFound(wallpaper_id))?;
    let file = path_string(&library.file_path(&record));
    if !Path::new(&file).exists() {
        return Err(Error::Io(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            "the library file is missing",
        )));
    }

    let monitors = sorted_monitors(backend)?;
    let targets: Vec<&Monitor> = match target {
        Target::All => monitors.iter().collect(),
        Target::Monitor { id } => vec![monitors
            .iter()
            .find(|monitor| &monitor.id == id)
            .ok_or_else(|| Error::MonitorNotFound(id.clone()))?],
    };

    ensure_snapshot(backend, store, backup_dir)?;
    for monitor in &targets {
        backend.set_wallpaper(&monitor.id, &file)?;
    }
    backend.set_fit(fit)?;

    for monitor in &targets {
        let shown = backend.wallpaper(&monitor.id)?;
        if !same_path(&shown, &file) {
            return Err(Error::Desktop(format!(
                "the monitor shows {shown:?} instead of the new wallpaper"
            )));
        }
    }
    store.log(
        "apply",
        &format!(
            "wallpaper {wallpaper_id} on {} monitor(s), fit {}",
            targets.len(),
            fit.code()
        ),
    )?;
    Ok(())
}

/// Puts the desktop back as it was before the first change.
///
/// # Errors
///
/// [`Error::NothingToRestore`], a desktop error (the snapshot is kept for
/// another attempt) or a storage error.
pub fn restore(
    backend: &dyn DesktopBackend,
    store: &mut Store,
    backup_dir: &Path,
) -> Result<RestoreReport> {
    let snapshot = store.snapshot()?.ok_or(Error::NothingToRestore)?;
    let connected: HashSet<String> = backend.monitors()?.into_iter().map(|m| m.id).collect();

    let mut report = RestoreReport {
        slideshow_was_active: snapshot.slideshow,
        ..RestoreReport::default()
    };
    let mut kept_backups = HashSet::new();

    // Background colour and fit first: they are global and never fail halfway.
    backend.set_background_color(snapshot.background_color)?;
    backend.set_fit(snapshot.fit)?;

    for monitor in &snapshot.monitors {
        if !connected.contains(&monitor.monitor_id) {
            report.monitors_missing += 1;
            continue;
        }
        let Some(source) = restore_source(monitor, backup_dir) else {
            report.images_missing += 1;
            continue;
        };
        if let (Some(backup), true) = (&monitor.backup_file, source.starts_with(backup_dir)) {
            kept_backups.insert(backup.clone());
        }
        backend.set_wallpaper(&monitor.monitor_id, &path_string(&source))?;
        report.monitors_restored += 1;
    }

    store.clear_snapshot()?;
    for monitor in &snapshot.monitors {
        if let Some(backup) = &monitor.backup_file {
            if !kept_backups.contains(backup) {
                let _ = fs::remove_file(backup_dir.join(backup));
            }
        }
    }
    store.log(
        "restore",
        &format!(
            "{} restored, {} not connected, {} image(s) missing",
            report.monitors_restored, report.monitors_missing, report.images_missing
        ),
    )?;
    Ok(report)
}

/// The file to show again on a monitor: the original if it is still the same
/// image, otherwise the backup copy. `Some("")` means "no wallpaper".
fn restore_source(monitor: &MonitorSnapshot, backup_dir: &Path) -> Option<PathBuf> {
    if monitor.original_path.is_empty() {
        return Some(PathBuf::new());
    }
    let original = PathBuf::from(&monitor.original_path);
    let backup = monitor
        .backup_file
        .as_ref()
        .map(|name| backup_dir.join(name))
        .filter(|path| path.exists());
    match backup {
        Some(backup) => match (fs::read(&original), fs::read(&backup)) {
            (Ok(now), Ok(then)) if now == then => Some(original),
            _ => Some(backup),
        },
        None => original.exists().then_some(original),
    }
}

/// Deletes a library wallpaper unless a monitor is showing it.
///
/// # Errors
///
/// [`Error::WallpaperInUse`], [`Error::WallpaperNotFound`], or a desktop,
/// storage or I/O error.
pub fn remove_wallpaper(
    backend: &dyn DesktopBackend,
    store: &Store,
    library: &Library,
    wallpaper_id: i64,
) -> Result<()> {
    let in_use = state(backend, store, library)?
        .monitors
        .iter()
        .any(|monitor| monitor.wallpaper_id == Some(wallpaper_id));
    if in_use {
        return Err(Error::WallpaperInUse);
    }
    library.remove(store, wallpaper_id)
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;
    use std::collections::BTreeMap;

    use image::ImageFormat;

    use super::*;
    use crate::media::tests::encode;

    /// An in-memory desktop that behaves like Windows for the calls we make.
    struct FakeDesktop {
        monitors: RefCell<Vec<Monitor>>,
        wallpapers: RefCell<BTreeMap<String, String>>,
        fit: RefCell<Fit>,
        color: RefCell<u32>,
        slideshow: RefCell<bool>,
        /// Monitor whose `set_wallpaper` fails, to simulate a refusal.
        refuse: RefCell<Option<String>>,
    }

    impl FakeDesktop {
        fn new(monitors: &[(&str, i32)]) -> Self {
            Self {
                monitors: RefCell::new(
                    monitors
                        .iter()
                        .map(|(id, left)| Monitor {
                            id: (*id).into(),
                            rect: Rect {
                                left: *left,
                                top: 0,
                                right: left + 1920,
                                bottom: 1080,
                            },
                        })
                        .collect(),
                ),
                wallpapers: RefCell::new(BTreeMap::new()),
                fit: RefCell::new(Fit::Fill),
                color: RefCell::new(0),
                slideshow: RefCell::new(false),
                refuse: RefCell::new(None),
            }
        }

        fn shown(&self, monitor: &str) -> String {
            self.wallpapers
                .borrow()
                .get(monitor)
                .cloned()
                .unwrap_or_default()
        }
    }

    impl DesktopBackend for FakeDesktop {
        fn monitors(&self) -> Result<Vec<Monitor>> {
            Ok(self.monitors.borrow().clone())
        }
        fn wallpaper(&self, monitor_id: &str) -> Result<String> {
            Ok(self.shown(monitor_id))
        }
        fn set_wallpaper(&self, monitor_id: &str, path: &str) -> Result<()> {
            if self.refuse.borrow().as_deref() == Some(monitor_id) {
                return Err(Error::Desktop("refused".into()));
            }
            self.wallpapers
                .borrow_mut()
                .insert(monitor_id.into(), path.into());
            *self.slideshow.borrow_mut() = false;
            Ok(())
        }
        fn fit(&self) -> Result<Fit> {
            Ok(*self.fit.borrow())
        }
        fn set_fit(&self, fit: Fit) -> Result<()> {
            *self.fit.borrow_mut() = fit;
            Ok(())
        }
        fn background_color(&self) -> Result<u32> {
            Ok(*self.color.borrow())
        }
        fn set_background_color(&self, color: u32) -> Result<()> {
            *self.color.borrow_mut() = color;
            Ok(())
        }
        fn slideshow_active(&self) -> Result<bool> {
            Ok(*self.slideshow.borrow())
        }
    }

    struct World {
        root: tempfile::TempDir,
        store: Store,
        library: Library,
        desktop: FakeDesktop,
    }

    impl World {
        /// Two monitors, each with its own original wallpaper on disk.
        fn new() -> Self {
            let root = tempfile::tempdir().unwrap();
            let desktop = FakeDesktop::new(&[("RIGHT", 1920), ("LEFT", 0)]);
            for (monitor, color) in [("LEFT", ImageFormat::Jpeg), ("RIGHT", ImageFormat::Png)] {
                let path = root
                    .path()
                    .join(format!("original-{monitor}.{}", color.extensions_str()[0]));
                fs::write(
                    &path,
                    encode(32, 32 + u32::try_from(monitor.len()).unwrap(), color),
                )
                .unwrap();
                desktop.set_wallpaper(monitor, &path_string(&path)).unwrap();
            }
            *desktop.fit.borrow_mut() = Fit::Center;
            *desktop.color.borrow_mut() = 0x0011_2233;
            let library = Library::open(root.path().join("library")).unwrap();
            Self {
                store: Store::open_in_memory().unwrap(),
                library,
                desktop,
                root,
            }
        }

        fn backups(&self) -> PathBuf {
            self.root.path().join("backup")
        }

        fn import(&self, name: &str, width: u32) -> i64 {
            let path = self.root.path().join(name);
            fs::write(&path, encode(width, 10, ImageFormat::Png)).unwrap();
            self.library.import(&self.store, &path).unwrap().record().id
        }

        fn apply(&mut self, id: i64, target: &Target, fit: Fit) -> Result<()> {
            let backups = self.backups();
            apply(
                &self.desktop,
                &mut self.store,
                &self.library,
                &backups,
                id,
                target,
                fit,
            )
        }

        fn restore(&mut self) -> Result<RestoreReport> {
            let backups = self.backups();
            restore(&self.desktop, &mut self.store, &backups)
        }
    }

    #[test]
    fn applies_to_all_monitors_and_reports_the_state() {
        let mut world = World::new();
        let id = world.import("dunes.png", 40);
        world.apply(id, &Target::All, Fit::Span).unwrap();

        let state = state(&world.desktop, &world.store, &world.library).unwrap();
        assert_eq!(state.fit, Fit::Span);
        assert!(state.snapshot_taken_at.is_some());
        assert_eq!(
            state
                .monitors
                .iter()
                .map(|m| (m.number, m.id.as_str(), m.primary, m.wallpaper_id))
                .collect::<Vec<_>>(),
            [(1, "LEFT", true, Some(id)), (2, "RIGHT", false, Some(id))]
        );
    }

    #[test]
    fn applies_to_one_monitor_only() {
        let mut world = World::new();
        let original_right = world.desktop.shown("RIGHT");
        let id = world.import("dunes.png", 40);
        world
            .apply(id, &Target::Monitor { id: "LEFT".into() }, Fit::Fill)
            .unwrap();
        assert_eq!(
            Path::new(&world.desktop.shown("LEFT")).extension().unwrap(),
            "png"
        );
        assert_eq!(world.desktop.shown("RIGHT"), original_right);
    }

    #[test]
    fn restores_the_original_desktop_exactly() {
        let mut world = World::new();
        let before: Vec<String> = ["LEFT", "RIGHT"].map(|m| world.desktop.shown(m)).to_vec();

        let first = world.import("a.png", 40);
        let second = world.import("b.png", 50);
        world.apply(first, &Target::All, Fit::Fill).unwrap();
        world
            .apply(second, &Target::Monitor { id: "RIGHT".into() }, Fit::Tile)
            .unwrap();
        *world.desktop.color.borrow_mut() = 0x00FF_FFFF;

        let report = world.restore().unwrap();
        assert_eq!(report.monitors_restored, 2);
        assert_eq!(
            ["LEFT", "RIGHT"].map(|m| world.desktop.shown(m)).to_vec(),
            before
        );
        assert_eq!(*world.desktop.fit.borrow(), Fit::Center);
        assert_eq!(*world.desktop.color.borrow(), 0x0011_2233);

        // Nothing left to restore, and the unused backups are gone.
        assert!(matches!(world.restore(), Err(Error::NothingToRestore)));
        assert_eq!(fs::read_dir(world.backups()).unwrap().count(), 0);
    }

    #[test]
    fn restores_from_the_backup_when_the_original_file_was_overwritten() {
        let mut world = World::new();
        let left = world.desktop.shown("LEFT");
        let original_bytes = fs::read(&left).unwrap();
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();

        // Windows reuses some files, such as TranscodedWallpaper, for the current image.
        fs::write(&left, b"something else").unwrap();
        world.restore().unwrap();

        let shown = world.desktop.shown("LEFT");
        assert!(shown.starts_with(&path_string(&world.backups())));
        assert_eq!(fs::read(&shown).unwrap(), original_bytes);
        // The backup in use is kept; the other one is removed.
        assert_eq!(fs::read_dir(world.backups()).unwrap().count(), 1);
    }

    #[test]
    fn survives_a_restart_between_apply_and_restore() {
        let root = tempfile::tempdir().unwrap();
        let database = root.path().join("aether.db");
        let mut world = World::new();
        world.store = Store::open(&database).unwrap();
        let before = world.desktop.shown("LEFT");
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();

        // The app crashes and starts again.
        world.store = Store::open(&database).unwrap();
        world.restore().unwrap();
        assert_eq!(world.desktop.shown("LEFT"), before);
    }

    #[test]
    fn keeps_the_first_snapshot_across_several_changes() {
        let mut world = World::new();
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();
        let taken = world.store.snapshot().unwrap().unwrap();
        world.apply(id, &Target::All, Fit::Fit).unwrap();
        assert_eq!(world.store.snapshot().unwrap().unwrap(), taken);
        assert_eq!(taken.fit, Fit::Center);
    }

    #[test]
    fn handles_monitors_that_came_and_went() {
        let mut world = World::new();
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();
        world
            .desktop
            .monitors
            .borrow_mut()
            .retain(|m| m.id == "LEFT");

        let report = world.restore().unwrap();
        assert_eq!((report.monitors_restored, report.monitors_missing), (1, 1));
    }

    #[test]
    fn reports_originals_that_no_longer_exist_anywhere() {
        let mut world = World::new();
        let originals = ["LEFT", "RIGHT"].map(|m| world.desktop.shown(m));
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();
        for original in originals {
            fs::remove_file(original).unwrap();
        }
        fs::remove_dir_all(world.backups()).unwrap();

        let report = world.restore().unwrap();
        assert_eq!((report.monitors_restored, report.images_missing), (0, 2));
    }

    #[test]
    fn restores_an_empty_desktop_and_reports_a_slideshow() {
        let mut world = World::new();
        world
            .desktop
            .wallpapers
            .borrow_mut()
            .insert("LEFT".into(), String::new());
        *world.desktop.slideshow.borrow_mut() = true;
        let id = world.import("a.png", 40);
        world.apply(id, &Target::All, Fit::Fill).unwrap();

        let report = world.restore().unwrap();
        assert!(report.slideshow_was_active);
        assert_eq!(world.desktop.shown("LEFT"), "");
    }

    #[test]
    fn keeps_the_snapshot_when_the_desktop_refuses() {
        let mut world = World::new();
        let id = world.import("a.png", 40);
        *world.desktop.refuse.borrow_mut() = Some("RIGHT".into());
        assert!(matches!(
            world.apply(id, &Target::All, Fit::Fill),
            Err(Error::Desktop(_))
        ));
        assert!(world.store.snapshot().unwrap().is_some());

        *world.desktop.refuse.borrow_mut() = None;
        assert_eq!(world.restore().unwrap().monitors_restored, 2);
    }

    #[test]
    fn rejects_unknown_wallpapers_and_monitors_without_touching_anything() {
        let mut world = World::new();
        assert!(matches!(
            world.apply(999, &Target::All, Fit::Fill),
            Err(Error::WallpaperNotFound(999))
        ));
        let id = world.import("a.png", 40);
        assert!(matches!(
            world.apply(id, &Target::Monitor { id: "NOPE".into() }, Fit::Fill),
            Err(Error::MonitorNotFound(_))
        ));
        assert!(world.store.snapshot().unwrap().is_none());
    }

    #[test]
    fn refuses_to_delete_a_wallpaper_that_is_shown() {
        let mut world = World::new();
        let shown = world.import("a.png", 40);
        let spare = world.import("b.png", 50);
        world.apply(shown, &Target::All, Fit::Fill).unwrap();

        assert!(matches!(
            remove_wallpaper(&world.desktop, &world.store, &world.library, shown),
            Err(Error::WallpaperInUse)
        ));
        remove_wallpaper(&world.desktop, &world.store, &world.library, spare).unwrap();
        assert_eq!(world.store.wallpapers().unwrap().len(), 1);
    }

    #[test]
    fn compares_windows_paths_loosely() {
        assert!(same_path(r"C:\Users\A\x.PNG", r"c:/users/a/x.png"));
        assert!(same_path(r"\\?\C:\x.png", r"C:\x.png"));
        assert!(!same_path("", ""));
        assert!(!same_path(r"C:\x.png", r"C:\y.png"));
    }

    #[test]
    fn serializes_targets_and_fits_for_the_interface() {
        let target: Target = serde_json::from_str(r#"{"kind":"monitor","id":"A"}"#).unwrap();
        assert_eq!(target, Target::Monitor { id: "A".into() });
        assert_eq!(serde_json::to_string(&Fit::Span).unwrap(), r#""span""#);
        for fit in [
            Fit::Fill,
            Fit::Fit,
            Fit::Stretch,
            Fit::Center,
            Fit::Tile,
            Fit::Span,
        ] {
            assert_eq!(Fit::from_code(fit.code()), Some(fit));
        }
    }
}
