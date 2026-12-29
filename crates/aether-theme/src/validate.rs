use std::collections::{HashMap, HashSet};
use std::fmt;

use serde_json::Value;

use crate::manifest::{
    AssetKind, LocalizedText, ThemeManifest, Wallpaper, THEME_FORMAT, THEME_FORMAT_VERSION,
};

pub const MAX_ASSETS: usize = 256;
pub const MAX_TAGS: usize = 12;
pub const MAX_ASSET_PATH_LENGTH: usize = 200;
pub const MAX_IMAGE_BYTES: u64 = 64 * 1024 * 1024;
pub const MAX_VIDEO_BYTES: u64 = 512 * 1024 * 1024;

/// Stable, machine-readable reasons a manifest is rejected. Shared with `@aether/theme-format`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum IssueCode {
    JsonInvalid,
    FormatUnsupported,
    SchemaInvalid,
    AssetPathUnsafe,
    AssetDuplicate,
    AssetMediaTypeMismatch,
    AssetTooLarge,
    AssetUndeclared,
}

impl IssueCode {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::JsonInvalid => "json.invalid",
            Self::FormatUnsupported => "format.unsupported",
            Self::SchemaInvalid => "schema.invalid",
            Self::AssetPathUnsafe => "asset.path_unsafe",
            Self::AssetDuplicate => "asset.duplicate",
            Self::AssetMediaTypeMismatch => "asset.media_type_mismatch",
            Self::AssetTooLarge => "asset.too_large",
            Self::AssetUndeclared => "asset.undeclared",
        }
    }
}

impl fmt::Display for IssueCode {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Issue {
    pub code: IssueCode,
    /// JSON Pointer to the offending value; empty when it is the document itself
    /// or when the location is not known.
    pub path: String,
    pub message: String,
}

impl Issue {
    fn new(code: IssueCode, path: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code,
            path: path.into(),
            message: message.into(),
        }
    }

    fn schema(path: impl Into<String>, message: impl Into<String>) -> Self {
        Self::new(IssueCode::SchemaInvalid, path, message)
    }
}

impl fmt::Display for Issue {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.path.is_empty() {
            write!(f, "{}: {}", self.code, self.message)
        } else {
            write!(f, "{} at {}: {}", self.code, self.path, self.message)
        }
    }
}

/// Parses and validates the text of a `manifest.json`.
///
/// Never panics on untrusted input and never executes theme content.
///
/// # Errors
///
/// Returns every problem found. Structural problems are reported on their own;
/// asset problems are only looked for once the structure is sound.
pub fn parse_manifest(json: &str) -> Result<ThemeManifest, Vec<Issue>> {
    let mut value: Value = serde_json::from_str(json).map_err(|_| {
        vec![Issue::new(
            IssueCode::JsonInvalid,
            "",
            "The manifest is not valid JSON.",
        )]
    })?;

    let Some(object) = value.as_object_mut() else {
        return Err(vec![Issue::schema("", "A manifest must be a JSON object.")]);
    };
    if object.get("format").and_then(Value::as_str) != Some(THEME_FORMAT) {
        return Err(vec![Issue::new(
            IssueCode::FormatUnsupported,
            "/format",
            format!("Expected format \"{THEME_FORMAT}\"."),
        )]);
    }
    // JSON does not tell `1` from `1.0`; neither do we.
    #[allow(clippy::float_cmp, clippy::cast_precision_loss)]
    let version_matches =
        object.get("formatVersion").and_then(Value::as_f64) == Some(THEME_FORMAT_VERSION as f64);
    if !version_matches {
        return Err(vec![Issue::new(
            IssueCode::FormatUnsupported,
            "/formatVersion",
            format!("This build reads format version {THEME_FORMAT_VERSION} only."),
        )]);
    }
    object.insert("formatVersion".into(), Value::from(THEME_FORMAT_VERSION));

    if contains_null(&value) {
        return Err(vec![Issue::schema(
            "",
            "null is not allowed; omit optional fields instead.",
        )]);
    }

    let manifest: ThemeManifest = serde_json::from_value(value)
        .map_err(|error| vec![Issue::schema("", error.to_string())])?;

    let issues = check_fields(&manifest);
    if !issues.is_empty() {
        return Err(issues);
    }
    let issues = check_assets(&manifest);
    if issues.is_empty() {
        Ok(manifest)
    } else {
        Err(issues)
    }
}

fn contains_null(value: &Value) -> bool {
    match value {
        Value::Null => true,
        Value::Array(items) => items.iter().any(contains_null),
        Value::Object(map) => map.values().any(contains_null),
        _ => false,
    }
}

/// Field formats that the type system does not capture.
fn check_fields(manifest: &ThemeManifest) -> Vec<Issue> {
    let mut issues = Vec::new();
    let mut require = |ok: bool, path: &str, message: &str| {
        if !ok {
            issues.push(Issue::schema(path, message));
        }
    };

    require(
        is_theme_id(&manifest.id),
        "/id",
        "Expected a lower-case UUID.",
    );
    require(
        is_version(&manifest.version),
        "/version",
        "Expected MAJOR.MINOR.PATCH.",
    );
    require(
        is_localized(&manifest.name, 80),
        "/name",
        "Expected 1–80 characters per language.",
    );
    if let Some(description) = &manifest.description {
        require(
            is_localized(description, 500),
            "/description",
            "Expected 1–500 characters per language.",
        );
    }
    require(
        is_text(&manifest.author.name, 80),
        "/author/name",
        "Expected 1–80 characters.",
    );
    if let Some(url) = &manifest.author.url {
        require(is_https_url(url), "/author/url", "Expected an https URL.");
    }
    require(
        is_license(&manifest.license),
        "/license",
        "Expected an SPDX-style licence identifier.",
    );
    if let Some(tags) = &manifest.tags {
        require(
            tags.len() <= MAX_TAGS && tags.iter().all(|tag| is_tag(tag)) && is_unique(tags),
            "/tags",
            "Expected at most 12 unique lower-case tags.",
        );
    }
    require(
        !manifest.platforms.is_empty() && is_unique(&manifest.platforms),
        "/platforms",
        "Expected one or more distinct platforms.",
    );
    let palette = &manifest.palette;
    for (name, color) in [
        ("accent", &palette.accent),
        ("background", &palette.background),
        ("surface", &palette.surface),
        ("text", &palette.text),
    ] {
        require(
            is_color(color),
            &format!("/palette/{name}"),
            "Expected #RRGGBB.",
        );
    }
    require(
        manifest.assets.len() <= MAX_ASSETS,
        "/assets",
        "Too many assets.",
    );
    for (index, asset) in manifest.assets.iter().enumerate() {
        require(
            asset.bytes >= 1,
            &format!("/assets/{index}/bytes"),
            "Expected a positive size.",
        );
        require(
            is_sha256(&asset.sha256),
            &format!("/assets/{index}/sha256"),
            "Expected 64 lower-case hex digits.",
        );
    }
    issues
}

fn check_assets(manifest: &ThemeManifest) -> Vec<Issue> {
    let mut issues = Vec::new();
    let mut declared: HashMap<&str, AssetKind> = HashMap::new();

    for (index, asset) in manifest.assets.iter().enumerate() {
        let path = asset.path.as_str();
        if !is_safe_asset_path(path) {
            issues.push(Issue::new(
                IssueCode::AssetPathUnsafe,
                format!("/assets/{index}/path"),
                format!("\"{path}\" is not a safe path under assets/."),
            ));
            continue;
        }
        if declared.contains_key(path) {
            issues.push(Issue::new(
                IssueCode::AssetDuplicate,
                format!("/assets/{index}/path"),
                format!("\"{path}\" is declared more than once."),
            ));
            continue;
        }
        let kind = asset.media_type.kind();
        declared.insert(path, kind);
        if !asset.media_type.extensions().contains(&extension_of(path)) {
            issues.push(Issue::new(
                IssueCode::AssetMediaTypeMismatch,
                format!("/assets/{index}/mediaType"),
                format!(
                    "\"{path}\" does not have a {} file extension.",
                    asset.media_type.as_str()
                ),
            ));
        }
        let (limit, kind_name) = match kind {
            AssetKind::Image => (MAX_IMAGE_BYTES, "image"),
            AssetKind::Video => (MAX_VIDEO_BYTES, "video"),
        };
        if asset.bytes > limit {
            issues.push(Issue::new(
                IssueCode::AssetTooLarge,
                format!("/assets/{index}/bytes"),
                format!("\"{path}\" exceeds the {limit}-byte limit for {kind_name} assets."),
            ));
        }
    }

    let references: Vec<(&str, &str, AssetKind)> = match &manifest.wallpaper {
        Wallpaper::Static { asset, .. } => vec![("/wallpaper/asset", asset, AssetKind::Image)],
        Wallpaper::Video { asset, poster, .. } => vec![
            ("/wallpaper/asset", asset, AssetKind::Video),
            ("/wallpaper/poster", poster, AssetKind::Image),
        ],
    };
    for (pointer, path, expected) in references {
        if !is_safe_asset_path(path) {
            issues.push(Issue::new(
                IssueCode::AssetPathUnsafe,
                pointer,
                format!("\"{path}\" is not a safe path under assets/."),
            ));
            continue;
        }
        match declared.get(path) {
            None => issues.push(Issue::new(
                IssueCode::AssetUndeclared,
                pointer,
                format!("\"{path}\" is not listed in assets."),
            )),
            Some(kind) if *kind != expected => {
                let noun = match expected {
                    AssetKind::Image => "an image",
                    AssetKind::Video => "a video",
                };
                issues.push(Issue::new(
                    IssueCode::AssetMediaTypeMismatch,
                    pointer,
                    format!("\"{path}\" must be {noun}."),
                ));
            }
            Some(_) => {}
        }
    }

    issues
}

/// An asset path is a lower-case, forward-slash path under `assets/`. This rules
/// out absolute paths, drive letters, `..`, hidden files and names that collide
/// on case-insensitive file systems.
#[must_use]
pub fn is_safe_asset_path(path: &str) -> bool {
    if path.len() > MAX_ASSET_PATH_LENGTH {
        return false;
    }
    let mut segments = path.split('/');
    if segments.next() != Some("assets") {
        return false;
    }
    let mut count = 0;
    for segment in segments {
        if !is_safe_segment(segment) {
            return false;
        }
        count += 1;
    }
    count > 0
}

fn is_safe_segment(segment: &str) -> bool {
    let is_base = |byte: u8| byte.is_ascii_lowercase() || byte.is_ascii_digit();
    let bytes = segment.as_bytes();
    bytes.first().is_some_and(|first| is_base(*first))
        && bytes
            .iter()
            .all(|byte| is_base(*byte) || matches!(byte, b'.' | b'_' | b'-'))
        && !segment.ends_with('.')
}

fn extension_of(path: &str) -> &str {
    let name = path.rsplit('/').next().unwrap_or(path);
    name.rsplit_once('.').map_or("", |(_, extension)| extension)
}

fn is_unique<T: Eq + std::hash::Hash>(values: &[T]) -> bool {
    let mut seen = HashSet::new();
    values.iter().all(|value| seen.insert(value))
}

fn is_lower_hex(byte: u8) -> bool {
    byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte)
}

fn is_theme_id(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 36
        && bytes.iter().enumerate().all(|(index, byte)| match index {
            8 | 13 | 18 | 23 => *byte == b'-',
            _ => is_lower_hex(*byte),
        })
}

fn is_version(value: &str) -> bool {
    let parts: Vec<&str> = value.split('.').collect();
    parts.len() == 3
        && parts.iter().all(|part| {
            !part.is_empty()
                && part.bytes().all(|byte| byte.is_ascii_digit())
                && (*part == "0" || !part.starts_with('0'))
        })
}

fn is_color(value: &str) -> bool {
    value
        .strip_prefix('#')
        .is_some_and(|hex| hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit()))
}

fn is_sha256(value: &str) -> bool {
    value.len() == 64 && value.bytes().all(is_lower_hex)
}

fn is_license(value: &str) -> bool {
    let bytes = value.as_bytes();
    (1..=64).contains(&bytes.len())
        && bytes[0].is_ascii_alphanumeric()
        && bytes
            .iter()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'+' | b'-'))
}

fn is_tag(value: &str) -> bool {
    let is_base = |byte: u8| byte.is_ascii_lowercase() || byte.is_ascii_digit();
    let bytes = value.as_bytes();
    (1..=24).contains(&bytes.len())
        && is_base(bytes[0])
        && bytes.iter().all(|byte| is_base(*byte) || *byte == b'-')
}

/// White space as JavaScript's `String.prototype.trim` and `\s` define it, so
/// that both implementations agree on what a blank string is.
fn is_js_space(character: char) -> bool {
    (character.is_whitespace() && character != '\u{85}') || character == '\u{feff}'
}

fn is_https_url(value: &str) -> bool {
    value.strip_prefix("https://").is_some_and(|rest| {
        (1..=192).contains(&rest.encode_utf16().count()) && !rest.chars().any(is_js_space)
    })
}

/// Human-readable text: 1–`max` Unicode code points, not blank.
fn is_text(value: &str, max: usize) -> bool {
    !value.chars().all(is_js_space) && value.chars().count() <= max
}

fn is_localized(text: &LocalizedText, max: usize) -> bool {
    is_text(&text.en, max) && text.ru.as_ref().is_none_or(|ru| is_text(ru, max))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn safe_asset_paths() {
        for path in [
            "assets/a.png",
            "assets/ios/lock-screen.webp",
            "assets/v1.2/clip_01.mp4",
        ] {
            assert!(is_safe_asset_path(path), "{path} should be accepted");
        }
    }

    #[test]
    fn unsafe_asset_paths() {
        let too_long = format!("assets/{}.png", "a".repeat(200));
        for path in [
            "assets",
            "assets/",
            "wallpaper.png",
            "/assets/a.png",
            "assets//a.png",
            "assets/../a.png",
            "assets/./a.png",
            "assets/.hidden.png",
            "assets/a.png.",
            "assets/A.png",
            "assets/a b.png",
            "assets\\a.png",
            "assets/ф.png",
            too_long.as_str(),
        ] {
            assert!(!is_safe_asset_path(path), "{path} should be rejected");
        }
    }

    #[test]
    fn field_formats() {
        assert!(is_theme_id("3f1c2a54-9b7e-4d0a-8c11-5e6f7a8b9c0d"));
        assert!(!is_theme_id("3F1C2A54-9B7E-4D0A-8C11-5E6F7A8B9C0D"));
        assert!(!is_theme_id("3f1c2a549b7e4d0a8c115e6f7a8b9c0d"));

        assert!(is_version("0.0.0"));
        assert!(is_version("12.0.345"));
        for version in ["1.0", "1.0.0.0", "01.0.0", "1.0.0-beta", "1..0", "v1.0.0"] {
            assert!(!is_version(version), "{version} should be rejected");
        }

        assert!(is_color("#ff7A3d"));
        assert!(!is_color("#fff"));
        assert!(!is_color("ff7a3d"));

        assert!(is_license("CC-BY-4.0"));
        assert!(is_license("GPL-3.0+"));
        assert!(!is_license(""));
        assert!(!is_license("MIT license"));

        assert!(is_tag("loop-30s"));
        assert!(!is_tag("-loop"));
        assert!(!is_tag("Loop"));

        assert!(is_https_url("https://example.com/ivan"));
        assert!(!is_https_url("http://example.com"));
        assert!(!is_https_url("https://"));
        assert!(!is_https_url("https://exa mple.com"));
    }

    #[test]
    fn text_is_measured_in_code_points_and_must_not_be_blank() {
        assert!(is_text(&"🌅".repeat(80), 80));
        assert!(!is_text(&"🌅".repeat(81), 80));
        assert!(!is_text("", 80));
        assert!(!is_text(" \t\u{a0}\u{feff}", 80));
    }
}
