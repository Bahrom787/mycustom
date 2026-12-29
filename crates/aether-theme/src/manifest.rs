use serde::{Deserialize, Deserializer, Serialize};

pub const THEME_FORMAT: &str = "aether.theme";
pub const THEME_FORMAT_VERSION: u64 = 1;

/// Largest integer JSON readers in JavaScript represent exactly (2^53 − 1).
const MAX_SAFE_INTEGER: u64 = 9_007_199_254_740_991;

/// A validated theme manifest. Obtain one with [`crate::parse_manifest`].
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ThemeManifest {
    pub format: String,
    pub format_version: u64,
    pub id: String,
    pub version: String,
    pub name: LocalizedText,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<LocalizedText>,
    pub author: Author,
    pub license: String,
    pub category: Category,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
    pub platforms: Vec<Platform>,
    pub appearance: Appearance,
    pub palette: Palette,
    pub wallpaper: Wallpaper,
    pub assets: Vec<Asset>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct LocalizedText {
    pub en: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ru: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Author {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Category {
    Minimalism,
    LiquidGlass,
    Cyberpunk,
    Jdm,
    Nature,
    Dark,
    Productivity,
    Retro,
    Amoled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Windows,
    Ios,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Appearance {
    Light,
    Dark,
    Amoled,
}

/// Colours as `#RRGGBB`.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Palette {
    pub accent: String,
    pub background: String,
    pub surface: String,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Wallpaper {
    Static {
        asset: String,
        fit: StaticFit,
    },
    Video {
        asset: String,
        poster: String,
        fit: VideoFit,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum StaticFit {
    Cover,
    Contain,
    Stretch,
    Center,
    Tile,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum VideoFit {
    Cover,
    Contain,
    Stretch,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Asset {
    pub path: String,
    pub media_type: MediaType,
    #[serde(deserialize_with = "json_integer")]
    pub bytes: u64,
    pub sha256: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum AssetKind {
    Image,
    Video,
}

/// Media types a theme may carry. Nothing executable is on this list.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Deserialize, Serialize)]
pub enum MediaType {
    #[serde(rename = "image/png")]
    Png,
    #[serde(rename = "image/jpeg")]
    Jpeg,
    #[serde(rename = "image/webp")]
    Webp,
    #[serde(rename = "video/mp4")]
    Mp4,
    #[serde(rename = "video/webm")]
    Webm,
}

impl MediaType {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Png => "image/png",
            Self::Jpeg => "image/jpeg",
            Self::Webp => "image/webp",
            Self::Mp4 => "video/mp4",
            Self::Webm => "video/webm",
        }
    }

    #[must_use]
    pub const fn kind(self) -> AssetKind {
        match self {
            Self::Png | Self::Jpeg | Self::Webp => AssetKind::Image,
            Self::Mp4 | Self::Webm => AssetKind::Video,
        }
    }

    /// File extensions (lower case, without the dot) allowed for this media type.
    #[must_use]
    pub const fn extensions(self) -> &'static [&'static str] {
        match self {
            Self::Png => &["png"],
            Self::Jpeg => &["jpg", "jpeg"],
            Self::Webp => &["webp"],
            Self::Mp4 => &["mp4"],
            Self::Webm => &["webm"],
        }
    }
}

/// Reads a JSON number the way a JavaScript reader would: `10` and `10.0` are
/// the same integer, `10.5`, negatives and values past 2^53 − 1 are not integers.
fn json_integer<'de, D: Deserializer<'de>>(deserializer: D) -> Result<u64, D::Error> {
    let number = serde_json::Number::deserialize(deserializer)?;
    let integer = number.as_u64().or_else(|| {
        number
            .as_f64()
            .filter(|float| float.fract() == 0.0 && *float >= 0.0)
            .and_then(|float| format!("{float:.0}").parse().ok())
    });
    integer
        .filter(|value| *value <= MAX_SAFE_INTEGER)
        .ok_or_else(|| serde::de::Error::custom("expected a non-negative integer"))
}
