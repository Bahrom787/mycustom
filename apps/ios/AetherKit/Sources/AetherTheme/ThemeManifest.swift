import Foundation

/// The manifest of an AETHER theme (format version 1). See `docs/THEME_FORMAT.md`.
///
/// This type is the data model only. Read a manifest that comes from outside
/// the app with `ThemeManifest.parse(_:)`, which enforces the same rules as the
/// TypeScript and Rust readers (unknown fields, asset paths, size limits).
public struct ThemeManifest: Decodable, Equatable, Sendable {
    public static let supportedFormat = "aether.theme"
    public static let supportedFormatVersion = 1

    public let format: String
    public let formatVersion: Int
    public let id: String
    public let version: String
    public let name: LocalizedText
    public let description: LocalizedText?
    public let author: Author
    public let license: String
    public let category: Category
    public let tags: [String]?
    public let platforms: [Platform]
    public let appearance: Appearance
    public let palette: Palette
    public let wallpaper: Wallpaper
    public let assets: [Asset]

    public struct LocalizedText: Decodable, Equatable, Sendable {
        public let en: String
        public let ru: String?
    }

    public struct Author: Decodable, Equatable, Sendable {
        public let name: String
        public let url: String?
    }

    public enum Category: String, Decodable, CaseIterable, Sendable {
        case minimalism
        case liquidGlass = "liquid-glass"
        case cyberpunk
        case jdm
        case nature
        case dark
        case productivity
        case retro
        case amoled
    }

    public enum Platform: String, Decodable, CaseIterable, Sendable {
        case windows
        case ios
    }

    public enum Appearance: String, Decodable, CaseIterable, Sendable {
        case light
        case dark
        case amoled
    }

    /// Colours as `#RRGGBB`.
    public struct Palette: Decodable, Equatable, Sendable {
        public let accent: String
        public let background: String
        public let surface: String
        public let text: String
    }

    public enum ImageFit: String, Decodable, Sendable {
        case cover
        case contain
        case stretch
        case center
        case tile
    }

    public enum VideoFit: String, Decodable, Sendable {
        case cover
        case contain
        case stretch
    }

    public enum Wallpaper: Decodable, Equatable, Sendable {
        /// A still image (`"kind": "static"` in the manifest).
        case image(asset: String, fit: ImageFit)
        /// A looping, silent video with a still image shown while it loads.
        case video(asset: String, poster: String, fit: VideoFit)

        private enum CodingKeys: String, CodingKey {
            case kind
            case asset
            case poster
            case fit
        }

        private enum Kind: String, Decodable {
            case image = "static"
            case video
        }

        public init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            let kind = try container.decode(Kind.self, forKey: .kind)
            let asset = try container.decode(String.self, forKey: .asset)
            switch kind {
            case .image:
                let fit = try container.decode(ImageFit.self, forKey: .fit)
                self = .image(asset: asset, fit: fit)
            case .video:
                let poster = try container.decode(String.self, forKey: .poster)
                let fit = try container.decode(VideoFit.self, forKey: .fit)
                self = .video(asset: asset, poster: poster, fit: fit)
            }
        }
    }

    public enum MediaType: String, Decodable, CaseIterable, Sendable {
        case png = "image/png"
        case jpeg = "image/jpeg"
        case webp = "image/webp"
        case mp4 = "video/mp4"
        case webm = "video/webm"
    }

    public struct Asset: Decodable, Equatable, Sendable {
        public let path: String
        public let mediaType: MediaType
        public let bytes: Int64
        public let sha256: String
    }
}

public enum ThemeManifestError: Error, Equatable {
    /// The document is not an AETHER theme, or uses a format version this build cannot read.
    case unsupportedFormat
}

public extension ThemeManifest {
    /// Decodes a `manifest.json`, refusing other formats and format versions.
    ///
    /// This checks the format header only. Use `parse(_:)` for anything that
    /// does not ship with the app.
    static func decode(from data: Data) throws -> ThemeManifest {
        struct Header: Decodable {
            let format: String?
            let formatVersion: Int?
        }
        let decoder = JSONDecoder()
        let header = try decoder.decode(Header.self, from: data)
        guard header.format == supportedFormat, header.formatVersion == supportedFormatVersion
        else {
            throw ThemeManifestError.unsupportedFormat
        }
        return try decoder.decode(ThemeManifest.self, from: data)
    }
}
