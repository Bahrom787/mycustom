use std::io;

/// Every failure the core can report. The `code` of each variant is stable and
/// is what the interface translates into a message for the person.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("the file is larger than {limit} bytes")]
    FileTooLarge { limit: u64 },
    #[error("the file is not a PNG, JPEG or WebP image")]
    UnsupportedFormat,
    #[error("the image is damaged or cannot be decoded: {0}")]
    UndecodableImage(String),
    #[error("the image is larger than {max_side}×{max_side} pixels")]
    ImageTooLarge { max_side: u32 },
    #[error("no wallpaper with id {0}")]
    WallpaperNotFound(i64),
    #[error("no monitor with id {0}")]
    MonitorNotFound(String),
    #[error("the wallpaper is in use on a monitor")]
    WallpaperInUse,
    #[error("there is nothing to restore")]
    NothingToRestore,
    #[error("the desktop refused the change: {0}")]
    Desktop(String),
    #[error("changing the wallpaper is not supported on this system")]
    Unsupported,
    #[error("file error: {0}")]
    Io(#[from] io::Error),
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),
}

impl Error {
    /// Stable, machine-readable identifier for the interface.
    #[must_use]
    pub const fn code(&self) -> &'static str {
        match self {
            Self::FileTooLarge { .. } => "file.too_large",
            Self::UnsupportedFormat => "file.unsupported_format",
            Self::UndecodableImage(_) => "file.undecodable",
            Self::ImageTooLarge { .. } => "file.image_too_large",
            Self::WallpaperNotFound(_) => "wallpaper.not_found",
            Self::MonitorNotFound(_) => "monitor.not_found",
            Self::WallpaperInUse => "wallpaper.in_use",
            Self::NothingToRestore => "restore.nothing",
            Self::Desktop(_) => "desktop.refused",
            Self::Unsupported => "desktop.unsupported",
            Self::Io(_) => "io",
            Self::Database(_) => "database",
        }
    }
}

pub type Result<T, E = Error> = std::result::Result<T, E>;
