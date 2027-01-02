//! Recognising, decoding and thumbnailing images. Files are identified by
//! their content, never by their name, and decoded under strict limits so that
//! a crafted file cannot exhaust memory.

use std::io::Cursor;

use image::{imageops::FilterType, DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits};

use crate::{Error, Result};

/// Same limit as image assets in the theme format.
pub const MAX_FILE_BYTES: u64 = 64 * 1024 * 1024;
/// Longest side accepted. Covers 8K and ultra-wide panoramas for three 4K screens.
pub const MAX_SIDE: u32 = 16_384;
/// Memory the decoder may use for one image.
const MAX_DECODE_ALLOC: u64 = 1024 * 1024 * 1024;
/// Longest side of a library thumbnail.
pub const THUMBNAIL_SIDE: u32 = 480;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImageKind {
    Png,
    Jpeg,
    Webp,
}

impl ImageKind {
    /// Extension of the file the desktop receives. WebP is converted to PNG,
    /// because Windows 10 cannot show WebP wallpapers.
    #[must_use]
    pub const fn stored_extension(self) -> &'static str {
        match self {
            Self::Png | Self::Webp => "png",
            Self::Jpeg => "jpg",
        }
    }

    const fn format(self) -> ImageFormat {
        match self {
            Self::Png => ImageFormat::Png,
            Self::Jpeg => ImageFormat::Jpeg,
            Self::Webp => ImageFormat::WebP,
        }
    }
}

/// Identifies an image by its signature bytes.
#[must_use]
pub fn sniff(bytes: &[u8]) -> Option<ImageKind> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(ImageKind::Png)
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some(ImageKind::Jpeg)
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some(ImageKind::Webp)
    } else {
        None
    }
}

/// A decoded image, upright according to its EXIF orientation.
pub struct Decoded {
    pub kind: ImageKind,
    pub image: DynamicImage,
}

impl Decoded {
    #[must_use]
    pub fn width(&self) -> u32 {
        self.image.width()
    }

    #[must_use]
    pub fn height(&self) -> u32 {
        self.image.height()
    }
}

/// Decodes an image file that has already been read into memory.
///
/// # Errors
///
/// [`Error::FileTooLarge`], [`Error::UnsupportedFormat`],
/// [`Error::ImageTooLarge`] or [`Error::UndecodableImage`].
pub fn decode(bytes: &[u8]) -> Result<Decoded> {
    if bytes.len() as u64 > MAX_FILE_BYTES {
        return Err(Error::FileTooLarge {
            limit: MAX_FILE_BYTES,
        });
    }
    let kind = sniff(bytes).ok_or(Error::UnsupportedFormat)?;

    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_SIDE);
    limits.max_image_height = Some(MAX_SIDE);
    limits.max_alloc = Some(MAX_DECODE_ALLOC);

    let mut reader = ImageReader::with_format(Cursor::new(bytes), kind.format());
    reader.limits(limits);
    let mut decoder = reader.into_decoder().map_err(map_image_error)?;
    let orientation = decoder.orientation().map_err(map_image_error)?;
    let mut image = DynamicImage::from_decoder(decoder).map_err(map_image_error)?;
    image.apply_orientation(orientation);
    Ok(Decoded { kind, image })
}

fn map_image_error(error: image::ImageError) -> Error {
    match error {
        image::ImageError::Limits(_) => Error::ImageTooLarge { max_side: MAX_SIDE },
        image::ImageError::Unsupported(_) => Error::UnsupportedFormat,
        other => Error::UndecodableImage(other.to_string()),
    }
}

/// Encodes a JPEG thumbnail whose longest side is at most [`THUMBNAIL_SIDE`].
///
/// # Errors
///
/// [`Error::UndecodableImage`] if encoding fails, which should not happen for a
/// decoded image.
pub fn thumbnail(image: &DynamicImage) -> Result<Vec<u8>> {
    let small = if image.width().max(image.height()) > THUMBNAIL_SIDE {
        image.resize(THUMBNAIL_SIDE, THUMBNAIL_SIDE, FilterType::Triangle)
    } else {
        image.clone()
    };
    let mut out = Cursor::new(Vec::new());
    DynamicImage::ImageRgb8(small.to_rgb8())
        .write_to(&mut out, ImageFormat::Jpeg)
        .map_err(|error| Error::UndecodableImage(error.to_string()))?;
    Ok(out.into_inner())
}

/// Bytes of the file that is handed to the desktop: the original for PNG and
/// JPEG, a PNG re-encoding for WebP.
///
/// # Errors
///
/// [`Error::UndecodableImage`] if re-encoding fails.
pub fn desktop_file(original: &[u8], decoded: &Decoded) -> Result<Vec<u8>> {
    match decoded.kind {
        ImageKind::Png | ImageKind::Jpeg => Ok(original.to_vec()),
        ImageKind::Webp => {
            let mut out = Cursor::new(Vec::new());
            decoded
                .image
                .write_to(&mut out, ImageFormat::Png)
                .map_err(|error| Error::UndecodableImage(error.to_string()))?;
            Ok(out.into_inner())
        }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use image::{ImageBuffer, Rgb};

    pub fn encode(width: u32, height: u32, format: ImageFormat) -> Vec<u8> {
        let image = ImageBuffer::from_fn(width, height, |x, y| {
            Rgb([
                u8::try_from(x % 256).unwrap(),
                u8::try_from(y % 256).unwrap(),
                128,
            ])
        });
        let mut out = Cursor::new(Vec::new());
        DynamicImage::ImageRgb8(image)
            .write_to(&mut out, format)
            .expect("test image encodes");
        out.into_inner()
    }

    #[test]
    fn sniffs_by_content() {
        assert_eq!(sniff(&encode(4, 4, ImageFormat::Png)), Some(ImageKind::Png));
        assert_eq!(
            sniff(&encode(4, 4, ImageFormat::Jpeg)),
            Some(ImageKind::Jpeg)
        );
        assert_eq!(
            sniff(&encode(4, 4, ImageFormat::WebP)),
            Some(ImageKind::Webp)
        );
        assert_eq!(sniff(b"MZ\x90\x00 not an image"), None);
        assert_eq!(sniff(b"GIF89a"), None);
        assert_eq!(sniff(b""), None);
    }

    #[test]
    fn decodes_supported_formats() {
        for format in [ImageFormat::Png, ImageFormat::Jpeg, ImageFormat::WebP] {
            let decoded = decode(&encode(64, 32, format)).expect("decodes");
            assert_eq!((decoded.width(), decoded.height()), (64, 32), "{format:?}");
        }
    }

    #[test]
    fn rejects_non_images_and_truncated_files() {
        assert!(matches!(
            decode(b"<script>alert(1)</script>"),
            Err(Error::UnsupportedFormat)
        ));
        let png = encode(64, 64, ImageFormat::Png);
        assert!(matches!(
            decode(&png[..png.len() / 2]),
            Err(Error::UndecodableImage(_))
        ));
    }

    fn crc32(bytes: &[u8]) -> u32 {
        let mut crc = 0xFFFF_FFFFu32;
        for byte in bytes {
            crc ^= u32::from(*byte);
            for _ in 0..8 {
                crc = if crc & 1 == 1 {
                    (crc >> 1) ^ 0xEDB8_8320
                } else {
                    crc >> 1
                };
            }
        }
        !crc
    }

    #[test]
    fn rejects_images_beyond_the_size_limit_without_decoding_them() {
        // A PNG header that claims 20 000 × 20 000 pixels, followed by nothing.
        let mut png = encode(1, 1, ImageFormat::Png);
        png[16..20].copy_from_slice(&20_000u32.to_be_bytes());
        png[20..24].copy_from_slice(&20_000u32.to_be_bytes());
        // Keep the header's checksum valid, so only the size is wrong.
        let crc = crc32(&png[12..29]);
        png[29..33].copy_from_slice(&crc.to_be_bytes());
        assert!(matches!(decode(&png), Err(Error::ImageTooLarge { .. })));
    }

    #[test]
    fn rejects_oversized_files() {
        let mut bytes = encode(1, 1, ImageFormat::Png);
        bytes.resize(usize::try_from(MAX_FILE_BYTES).unwrap() + 1, 0);
        assert!(matches!(decode(&bytes), Err(Error::FileTooLarge { .. })));
    }

    #[test]
    fn makes_small_jpeg_thumbnails() {
        let decoded = decode(&encode(1920, 1080, ImageFormat::Png)).unwrap();
        let thumb = decode(&thumbnail(&decoded.image).unwrap()).unwrap();
        assert_eq!(thumb.kind, ImageKind::Jpeg);
        assert_eq!((thumb.width(), thumb.height()), (480, 270));

        let tiny = decode(&encode(100, 50, ImageFormat::Png)).unwrap();
        let thumb = decode(&thumbnail(&tiny.image).unwrap()).unwrap();
        assert_eq!((thumb.width(), thumb.height()), (100, 50));
    }

    #[test]
    fn converts_webp_for_the_desktop() {
        let webp = encode(8, 8, ImageFormat::WebP);
        let decoded = decode(&webp).unwrap();
        assert_eq!(
            sniff(&desktop_file(&webp, &decoded).unwrap()),
            Some(ImageKind::Png)
        );

        let jpeg = encode(8, 8, ImageFormat::Jpeg);
        let decoded = decode(&jpeg).unwrap();
        assert_eq!(desktop_file(&jpeg, &decoded).unwrap(), jpeg);
    }
}
