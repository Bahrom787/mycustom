//! Platform-independent core of AETHER Custom for the desktop.
//!
//! - [`media`] recognises and decodes images by their content and makes thumbnails.
//! - [`store`] keeps the wallpaper library and the desktop snapshot in SQLite.
//! - [`library`] imports images into the app's own folder.
//! - [`desktop`] applies wallpapers through a [`desktop::DesktopBackend`] and can
//!   always put back what was there before the first change.
//!
//! Nothing here calls the operating system's wallpaper APIs directly: the
//! Windows implementation of [`desktop::DesktopBackend`] lives in the app shell.
//! Everything in this crate is therefore tested on any OS with a fake backend.

#![forbid(unsafe_code)]
#![warn(clippy::pedantic)]
#![allow(clippy::module_name_repetitions)]

pub mod desktop;
pub mod library;
pub mod media;
pub mod store;

mod error;

pub use error::{Error, Result};
