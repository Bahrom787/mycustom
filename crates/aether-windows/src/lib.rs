//! Windows implementations of AETHER Custom's system integration.
//!
//! Only official, documented Windows APIs are used, with the rights of the
//! signed-in user. On other systems this crate provides [`open_desktop`] that
//! reports [`aether_core::Error::Unsupported`], so the rest of the app builds
//! and runs everywhere.

#![warn(clippy::pedantic)]

use aether_core::desktop::DesktopBackend;
use aether_core::Result;

#[cfg(windows)]
mod wallpaper;

/// Opens the desktop wallpaper settings for the current thread.
///
/// # Errors
///
/// [`aether_core::Error::Unsupported`] outside Windows, or
/// [`aether_core::Error::Desktop`] when Windows refuses access.
pub fn open_desktop() -> Result<Box<dyn DesktopBackend>> {
    #[cfg(windows)]
    {
        Ok(Box::new(wallpaper::WindowsDesktop::open()?))
    }
    #[cfg(not(windows))]
    {
        Err(aether_core::Error::Unsupported)
    }
}
