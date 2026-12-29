//! Reader and validator for the AETHER theme manifest (format version 1).
//!
//! A theme is data only: a JSON manifest plus images and videos. Nothing in a
//! theme is ever executed, and anything this crate does not recognise is
//! rejected rather than ignored.
//!
//! The TypeScript package `@aether/theme-format` implements the same rules.
//! Both run against `fixtures/theme-manifests`; change them together and keep
//! `docs/THEME_FORMAT.md` in step.

#![forbid(unsafe_code)]
#![warn(clippy::pedantic)]

mod manifest;
mod validate;

pub use manifest::{
    Appearance, Asset, AssetKind, Author, Category, LocalizedText, MediaType, Palette, Platform,
    StaticFit, ThemeManifest, VideoFit, Wallpaper, THEME_FORMAT, THEME_FORMAT_VERSION,
};
pub use validate::{
    is_safe_asset_path, parse_manifest, Issue, IssueCode, MAX_ASSETS, MAX_ASSET_PATH_LENGTH,
    MAX_IMAGE_BYTES, MAX_TAGS, MAX_VIDEO_BYTES,
};
