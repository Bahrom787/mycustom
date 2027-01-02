//! Changes the real desktop wallpaper and puts it back. Runs on Windows only,
//! including the GitHub Actions Windows runner.

#![cfg(windows)]

use std::fs;

use aether_core::desktop::{self, same_path, Fit, Target};
use aether_core::library::Library;
use aether_core::store::Store;
use image::{ImageBuffer, Rgb};

struct Before {
    wallpapers: Vec<(String, String, Option<Vec<u8>>)>,
    fit: Fit,
    color: u32,
}

fn record(backend: &dyn desktop::DesktopBackend) -> Before {
    let wallpapers = backend
        .monitors()
        .expect("monitors")
        .into_iter()
        .map(|monitor| {
            let path = backend.wallpaper(&monitor.id).expect("wallpaper");
            let bytes = fs::read(&path).ok();
            (monitor.id, path, bytes)
        })
        .collect();
    Before {
        wallpapers,
        fit: backend.fit().expect("fit"),
        color: backend.background_color().expect("colour"),
    }
}

#[test]
fn applies_a_wallpaper_and_restores_the_original_desktop() {
    let backend = aether_windows::open_desktop().expect("IDesktopWallpaper is available");
    let backend = backend.as_ref();
    let before = record(backend);
    if before.wallpapers.is_empty() {
        // CI sets this so that a runner without a desktop cannot pass silently.
        assert!(
            std::env::var_os("AETHER_REQUIRE_DESKTOP").is_none(),
            "AETHER_REQUIRE_DESKTOP is set but this session has no monitors"
        );
        eprintln!("skipped: this session has no monitors attached to a desktop");
        return;
    }
    eprintln!(
        "monitors: {}, fit: {:?}, colour: {:#08x}, slideshow: {}",
        before.wallpapers.len(),
        before.fit,
        before.color,
        backend.slideshow_active().expect("slideshow status")
    );

    let root = tempfile::tempdir().expect("temporary folder");
    let mut store = Store::open(&root.path().join("aether.db")).expect("database");
    let library = Library::open(root.path().join("library")).expect("library");
    let backups = root.path().join("backup");

    let source = root.path().join("aether-test.png");
    ImageBuffer::from_fn(640, 360, |x, _| {
        Rgb([255, u8::try_from(x % 256).unwrap(), 74])
    })
    .save(&source)
    .expect("test image");
    let id = library.import(&store, &source).expect("import").record().id;

    let fit = if before.fit == Fit::Fit {
        Fit::Fill
    } else {
        Fit::Fit
    };
    desktop::apply(
        backend,
        &mut store,
        &library,
        &backups,
        id,
        &Target::All,
        fit,
    )
    .expect("apply to all monitors");

    let state = desktop::state(backend, &store, &library).expect("state");
    assert_eq!(state.fit, fit);
    assert!(state.snapshot_taken_at.is_some());
    for monitor in &state.monitors {
        assert_eq!(monitor.wallpaper_id, Some(id), "monitor {}", monitor.id);
    }

    let report = desktop::restore(backend, &mut store, &backups).expect("restore");
    eprintln!("restore: {report:?}");
    assert_eq!(report.monitors_missing, 0);

    let after = record(backend);
    assert_eq!(after.fit, before.fit);
    assert_eq!(after.color, before.color);
    for ((id, path, bytes), (_, now_path, now_bytes)) in
        before.wallpapers.iter().zip(&after.wallpapers)
    {
        let same = same_path(path, now_path) || (bytes.is_some() && bytes == now_bytes);
        assert!(
            same || path.is_empty() == now_path.is_empty() && path.is_empty(),
            "monitor {id}: was {path:?}, now {now_path:?}"
        );
    }
}
