//! The wallpaper library: imported images live in the app's own folder, so a
//! wallpaper keeps working after the person moves or deletes the original file.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};

use crate::media;
use crate::store::{NewWallpaper, Store, WallpaperRecord};
use crate::{Error, Result};

/// Longest name kept for display, in characters.
const MAX_NAME_CHARS: usize = 80;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ImportOutcome {
    Added(WallpaperRecord),
    /// The same image, byte for byte, is already in the library.
    AlreadyPresent(WallpaperRecord),
}

impl ImportOutcome {
    #[must_use]
    pub fn record(&self) -> &WallpaperRecord {
        match self {
            Self::Added(record) | Self::AlreadyPresent(record) => record,
        }
    }
}

pub struct Library {
    dir: PathBuf,
}

impl Library {
    /// # Errors
    ///
    /// Returns an I/O error if the folder cannot be created.
    pub fn open(dir: impl Into<PathBuf>) -> Result<Self> {
        let dir = dir.into();
        fs::create_dir_all(&dir)?;
        Ok(Self { dir })
    }

    #[must_use]
    pub fn dir(&self) -> &Path {
        &self.dir
    }

    /// Absolute path of the file that the desktop shows for this wallpaper.
    #[must_use]
    pub fn file_path(&self, record: &WallpaperRecord) -> PathBuf {
        self.dir.join(&record.file)
    }

    /// Copies an image into the library. The file is recognised by its content,
    /// decoded under size limits, and stored under a name derived from its hash.
    ///
    /// # Errors
    ///
    /// Returns a media error for anything that is not a usable image, or an I/O
    /// or database error.
    pub fn import(&self, store: &Store, source: &Path) -> Result<ImportOutcome> {
        let bytes = read_limited(source, media::MAX_FILE_BYTES)?;
        let sha256 = hex(&Sha256::digest(&bytes));
        if let Some(existing) = store.wallpaper_by_sha256(&sha256)? {
            return Ok(ImportOutcome::AlreadyPresent(existing));
        }

        let decoded = media::decode(&bytes)?;
        let desktop_bytes = media::desktop_file(&bytes, &decoded)?;
        let thumbnail = media::thumbnail(&decoded.image)?;
        let file = format!("{}.{}", &sha256[..32], decoded.kind.stored_extension());
        let path = self.dir.join(&file);
        write_atomically(&path, &desktop_bytes)?;

        let inserted = store.insert_wallpaper(&NewWallpaper {
            sha256,
            name: display_name(source),
            file,
            width: decoded.width(),
            height: decoded.height(),
            bytes: desktop_bytes.len() as u64,
            thumbnail,
        });
        match inserted {
            Ok(record) => Ok(ImportOutcome::Added(record)),
            Err(error) => {
                // Keep the folder and the database in step.
                let _ = fs::remove_file(&path);
                Err(error)
            }
        }
    }

    /// Deletes the record and its file. The caller checks that it is not in use.
    ///
    /// # Errors
    ///
    /// [`Error::WallpaperNotFound`], or an I/O or database error.
    pub fn remove(&self, store: &Store, id: i64) -> Result<()> {
        let record = store.wallpaper(id)?.ok_or(Error::WallpaperNotFound(id))?;
        store.delete_wallpaper(id)?;
        match fs::remove_file(self.file_path(&record)) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.into()),
            _ => Ok(()),
        }
    }
}

/// Reads a whole file, refusing to read past `limit` bytes.
fn read_limited(path: &Path, limit: u64) -> Result<Vec<u8>> {
    let file = fs::File::open(path)?;
    if file.metadata()?.len() > limit {
        return Err(Error::FileTooLarge { limit });
    }
    let mut bytes = Vec::new();
    file.take(limit + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > limit {
        return Err(Error::FileTooLarge { limit });
    }
    Ok(bytes)
}

/// Writes to a temporary file next to `path`, then renames it into place.
pub(crate) fn write_atomically(path: &Path, bytes: &[u8]) -> Result<()> {
    let temporary = path.with_extension("partial");
    {
        let mut file = fs::File::create(&temporary)?;
        file.write_all(bytes)?;
        file.sync_all()?;
    }
    fs::rename(&temporary, path).map_err(|error| {
        let _ = fs::remove_file(&temporary);
        error.into()
    })
}

fn display_name(source: &Path) -> String {
    let stem = source
        .file_stem()
        .map(|stem| stem.to_string_lossy().trim().to_owned())
        .filter(|stem| !stem.is_empty())
        .unwrap_or_else(|| "Wallpaper".to_owned());
    stem.chars()
        .filter(|character| !character.is_control())
        .take(MAX_NAME_CHARS)
        .collect()
}

pub(crate) fn hex(bytes: &[u8]) -> String {
    use std::fmt::Write as _;
    bytes.iter().fold(String::new(), |mut out, byte| {
        let _ = write!(out, "{byte:02x}");
        out
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::media::tests::encode;
    use image::ImageFormat;

    fn setup() -> (tempfile::TempDir, Store, Library) {
        let root = tempfile::tempdir().unwrap();
        let library = Library::open(root.path().join("library")).unwrap();
        (root, Store::open_in_memory().unwrap(), library)
    }

    fn write(dir: &Path, name: &str, bytes: &[u8]) -> PathBuf {
        let path = dir.join(name);
        fs::write(&path, bytes).unwrap();
        path
    }

    #[test]
    fn imports_an_image_into_the_library() {
        let (root, store, library) = setup();
        let source = write(
            root.path(),
            "Морской берег.png",
            &encode(320, 200, ImageFormat::Png),
        );

        let ImportOutcome::Added(record) = library.import(&store, &source).unwrap() else {
            panic!("expected a new wallpaper");
        };
        assert_eq!(record.name, "Морской берег");
        assert_eq!((record.width, record.height), (320, 200));
        assert_eq!(Path::new(&record.file).extension().unwrap(), "png");
        assert_eq!(
            fs::read(library.file_path(&record)).unwrap(),
            fs::read(&source).unwrap()
        );
        assert_ne!(record.thumbnail.len(), 0);

        // The library copy survives the original being deleted.
        fs::remove_file(&source).unwrap();
        assert!(library.file_path(&record).exists());
    }

    #[test]
    fn recognises_duplicates_by_content_not_name() {
        let (root, store, library) = setup();
        let bytes = encode(16, 16, ImageFormat::Jpeg);
        let first = library
            .import(&store, &write(root.path(), "a.jpg", &bytes))
            .unwrap();
        let second = library
            .import(&store, &write(root.path(), "b.jpeg", &bytes))
            .unwrap();
        assert!(matches!(first, ImportOutcome::Added(_)));
        assert_eq!(
            second,
            ImportOutcome::AlreadyPresent(first.record().clone())
        );
        assert_eq!(store.wallpapers().unwrap().len(), 1);
    }

    #[test]
    fn converts_webp_to_png_for_the_desktop() {
        let (root, store, library) = setup();
        let source = write(root.path(), "leaf.webp", &encode(16, 16, ImageFormat::WebP));
        let outcome = library.import(&store, &source).unwrap();
        let file = library.file_path(outcome.record());
        assert_eq!(file.extension().unwrap(), "png");
        assert_eq!(
            media::sniff(&fs::read(file).unwrap()),
            Some(media::ImageKind::Png)
        );
    }

    #[test]
    fn refuses_files_that_are_not_images_whatever_their_name() {
        let (root, store, library) = setup();
        let fake = write(
            root.path(),
            "holiday.png",
            b"MZ\x90\x00\x03 this is a program",
        );
        assert!(matches!(
            library.import(&store, &fake),
            Err(Error::UnsupportedFormat)
        ));
        assert_eq!(store.wallpapers().unwrap().len(), 0);
        assert_eq!(fs::read_dir(library.dir()).unwrap().count(), 0);
    }

    #[test]
    fn reports_a_missing_file() {
        let (root, store, library) = setup();
        assert!(matches!(
            library.import(&store, &root.path().join("missing.png")),
            Err(Error::Io(_))
        ));
    }

    #[test]
    fn removes_a_wallpaper_and_its_file() {
        let (root, store, library) = setup();
        let source = write(root.path(), "x.png", &encode(8, 8, ImageFormat::Png));
        let record = library.import(&store, &source).unwrap().record().clone();
        library.remove(&store, record.id).unwrap();
        assert!(!library.file_path(&record).exists());
        assert_eq!(store.wallpapers().unwrap().len(), 0);
        assert!(matches!(
            library.remove(&store, record.id),
            Err(Error::WallpaperNotFound(_))
        ));
    }

    #[test]
    fn cleans_up_display_names() {
        assert_eq!(display_name(Path::new("/p/  sunset  .png")), "sunset");
        assert_eq!(display_name(Path::new("/p/.png")), ".png");
        assert_eq!(display_name(Path::new("/p/a\u{7}b.png")), "ab");
        assert_eq!(display_name(Path::new("/")), "Wallpaper");
        assert_eq!(
            display_name(Path::new(&format!("/p/{}.png", "я".repeat(100))))
                .chars()
                .count(),
            80
        );
    }
}
