import Foundation

/// Stable, machine-readable reasons a manifest is rejected.
///
/// The codes are shared with the TypeScript (`packages/theme-format`) and Rust
/// (`crates/aether-theme`) implementations and never change between versions.
/// See `docs/THEME_FORMAT.md`.
public enum ThemeIssueCode: String, CaseIterable, Sendable {
    case jsonInvalid = "json.invalid"
    case formatUnsupported = "format.unsupported"
    case schemaInvalid = "schema.invalid"
    case assetPathUnsafe = "asset.path_unsafe"
    case assetDuplicate = "asset.duplicate"
    case assetMediaTypeMismatch = "asset.media_type_mismatch"
    case assetTooLarge = "asset.too_large"
    case assetUndeclared = "asset.undeclared"
}

public struct ThemeIssue: Equatable, Sendable {
    public let code: ThemeIssueCode
    /// JSON Pointer to the offending value; empty when it is the document itself.
    public let path: String
    public let message: String

    public init(code: ThemeIssueCode, path: String, message: String) {
        self.code = code
        self.path = path
        self.message = message
    }
}

/// Every reason a manifest was rejected.
public struct ThemeValidationError: Error, Equatable, Sendable {
    public let issues: [ThemeIssue]

    public init(issues: [ThemeIssue]) {
        self.issues = issues
    }
}

public enum ThemeAssetKind: Sendable {
    case image
    case video
}

public enum ThemeLimits {
    public static let maxAssets = 256
    public static let maxTags = 12
    public static let maxAssetPathLength = 200

    public static func maxBytes(for kind: ThemeAssetKind) -> Int64 {
        switch kind {
        case .image: return 64 * 1024 * 1024
        case .video: return 512 * 1024 * 1024
        }
    }
}

public extension ThemeManifest.MediaType {
    var kind: ThemeAssetKind {
        switch self {
        case .png, .jpeg, .webp: return .image
        case .mp4, .webm: return .video
        }
    }

    /// File extensions a path of this media type may have, in lower case.
    var fileExtensions: [String] {
        switch self {
        case .png: return ["png"]
        case .jpeg: return ["jpg", "jpeg"]
        case .webp: return ["webp"]
        case .mp4: return ["mp4"]
        case .webm: return ["webm"]
        }
    }
}

public extension ThemeManifest {
    /// Parses and fully validates the bytes of a `manifest.json`.
    ///
    /// Applies the same rules as the TypeScript and Rust readers. It never
    /// throws and never executes theme content. Structural problems are
    /// reported on their own; asset problems are looked for only in a
    /// structurally valid manifest and are reported all at once.
    static func parse(_ data: Data) -> Result<ThemeManifest, ThemeValidationError> {
        let value: Any
        do {
            value = try JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed])
        } catch {
            return .failure(
                ThemeValidationError(issues: [
                    ThemeIssue(
                        code: .jsonInvalid,
                        path: "",
                        message: "The manifest is not valid JSON."
                    ),
                ])
            )
        }

        guard let root = value as? [String: Any] else {
            return .failure(
                ThemeValidationError(issues: [
                    ThemeIssue(
                        code: .schemaInvalid,
                        path: "",
                        message: "A manifest must be a JSON object."
                    ),
                ])
            )
        }

        guard (root["format"] as? String) == supportedFormat else {
            return .failure(
                ThemeValidationError(issues: [
                    ThemeIssue(
                        code: .formatUnsupported,
                        path: "/format",
                        message: "Expected format \"\(supportedFormat)\"."
                    ),
                ])
            )
        }
        guard ThemeSchema.integer(root["formatVersion"]) == Int64(supportedFormatVersion) else {
            return .failure(
                ThemeValidationError(issues: [
                    ThemeIssue(
                        code: .formatUnsupported,
                        path: "/formatVersion",
                        message: "This build reads format version \(supportedFormatVersion) only."
                    ),
                ])
            )
        }

        var schema = ThemeSchema()
        schema.checkManifest(root)
        guard schema.issues.isEmpty else {
            return .failure(ThemeValidationError(issues: schema.issues))
        }

        let manifest: ThemeManifest
        do {
            manifest = try JSONDecoder().decode(ThemeManifest.self, from: data)
        } catch {
            // The schema check above mirrors the model, so this is a defect in
            // one of them. Refuse the theme rather than guess.
            return .failure(
                ThemeValidationError(issues: [
                    ThemeIssue(
                        code: .schemaInvalid,
                        path: "",
                        message: "The manifest could not be read."
                    ),
                ])
            )
        }

        let issues = ThemeAssets.issues(in: manifest)
        return issues.isEmpty ? .success(manifest) : .failure(ThemeValidationError(issues: issues))
    }
}

// MARK: - Structure

/// Checks the shape of a parsed JSON document against manifest format version 1.
struct ThemeSchema {
    private(set) var issues: [ThemeIssue] = []

    private static let idPattern =
        #"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"#
    private static let versionPattern = #"(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)"#
    private static let colorPattern = #"#[0-9A-Fa-f]{6}"#
    private static let sha256Pattern = #"[0-9a-f]{64}"#
    private static let licensePattern = #"[A-Za-z0-9][A-Za-z0-9.+-]{0,63}"#
    private static let tagPattern = #"[a-z0-9][a-z0-9-]{0,23}"#
    private static let urlPattern = #"https://\S{1,192}"#

    /// Largest integer a JSON number represents exactly in every implementation.
    private static let maxSafeInteger: Double = 9_007_199_254_740_991

    /// A JSON number that is a whole value; booleans and fractions are refused.
    static func integer(_ value: Any?) -> Int64? {
        guard let number = value as? NSNumber else { return nil }
        if CFGetTypeID(number as CFTypeRef) == CFBooleanGetTypeID() { return nil }
        let double = number.doubleValue
        guard double.isFinite, double == double.rounded(), abs(double) <= maxSafeInteger else {
            return nil
        }
        return number.int64Value
    }

    /// Whether the whole of `value` matches `pattern`.
    private static func matches(_ value: String, _ pattern: String) -> Bool {
        guard let regex = try? NSRegularExpression(pattern: "\\A(?:" + pattern + ")\\z") else {
            return false
        }
        let range = NSRange(value.startIndex..<value.endIndex, in: value)
        return regex.firstMatch(in: value, options: [], range: range) != nil
    }

    private mutating func fail(_ path: String, _ message: String) {
        issues.append(ThemeIssue(code: .schemaInvalid, path: path, message: message))
    }

    /// An object that has no fields other than `allowed`. An unknown field is
    /// reported at the object that holds it, as the TypeScript reader does.
    private mutating func expectObject(
        _ value: Any?,
        at path: String,
        allowed: Set<String>
    ) -> [String: Any]? {
        guard let object = value as? [String: Any] else {
            fail(path, "Expected an object.")
            return nil
        }
        for key in object.keys.sorted() where !allowed.contains(key) {
            fail(path, "Unknown field \"\(key)\".")
        }
        return object
    }

    private mutating func expectString(_ value: Any?, at path: String) -> String? {
        guard let text = value as? String else {
            fail(path, "Expected a string.")
            return nil
        }
        return text
    }

    private mutating func expectPattern(
        _ value: Any?,
        at path: String,
        pattern: String,
        message: String
    ) {
        guard let text = expectString(value, at: path) else { return }
        if !Self.matches(text, pattern) {
            fail(path, message)
        }
    }

    /// Human-readable text: 1–`max` Unicode code points, not blank.
    private mutating func expectText(_ value: Any?, at path: String, max: Int) {
        guard let text = expectString(value, at: path) else { return }
        let isBlank = text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        if isBlank || text.unicodeScalars.count > max {
            fail(path, "Expected 1–\(max) characters.")
        }
    }

    private mutating func expectLocalizedText(_ value: Any?, at path: String, max: Int) {
        guard let object = expectObject(value, at: path, allowed: ["en", "ru"]) else { return }
        expectText(object["en"], at: "\(path)/en", max: max)
        if let russian = object["ru"] {
            expectText(russian, at: "\(path)/ru", max: max)
        }
    }

    private mutating func expectOneOf(_ value: Any?, at path: String, allowed: [String]) {
        guard let text = expectString(value, at: path) else { return }
        if !allowed.contains(text) {
            fail(path, "Expected one of: \(allowed.joined(separator: ", ")).")
        }
    }

    private mutating func expectArray(_ value: Any?, at path: String) -> [Any]? {
        guard let array = value as? [Any] else {
            fail(path, "Expected an array.")
            return nil
        }
        return array
    }

    mutating func checkManifest(_ root: [String: Any]) {
        let allowed: Set<String> = [
            "format", "formatVersion", "id", "version", "name", "description", "author",
            "license", "category", "tags", "platforms", "appearance", "palette", "wallpaper",
            "assets",
        ]
        for key in root.keys.sorted() where !allowed.contains(key) {
            fail("", "Unknown field \"\(key)\".")
        }

        expectPattern(
            root["id"], at: "/id", pattern: Self.idPattern,
            message: "Expected a lower-case UUID."
        )
        expectPattern(
            root["version"], at: "/version", pattern: Self.versionPattern,
            message: "Expected MAJOR.MINOR.PATCH."
        )
        expectLocalizedText(root["name"], at: "/name", max: 80)
        if let description = root["description"] {
            expectLocalizedText(description, at: "/description", max: 500)
        }

        if let author = expectObject(root["author"], at: "/author", allowed: ["name", "url"]) {
            expectText(author["name"], at: "/author/name", max: 80)
            if let url = author["url"] {
                expectPattern(
                    url, at: "/author/url", pattern: Self.urlPattern,
                    message: "Expected an https:// address of up to 200 characters."
                )
            }
        }

        expectPattern(
            root["license"], at: "/license", pattern: Self.licensePattern,
            message: "Expected an SPDX-style licence identifier."
        )
        expectOneOf(
            root["category"], at: "/category",
            allowed: ThemeManifest.Category.allCases.map(\.rawValue)
        )

        if let tags = root["tags"] {
            checkTags(tags)
        }
        checkPlatforms(root["platforms"])

        expectOneOf(
            root["appearance"], at: "/appearance",
            allowed: ThemeManifest.Appearance.allCases.map(\.rawValue)
        )

        let colors = ["accent", "background", "surface", "text"]
        if let palette = expectObject(root["palette"], at: "/palette", allowed: Set(colors)) {
            for name in colors {
                expectPattern(
                    palette[name], at: "/palette/\(name)", pattern: Self.colorPattern,
                    message: "Expected a colour as #RRGGBB."
                )
            }
        }

        checkWallpaper(root["wallpaper"])
        checkAssets(root["assets"])
    }

    private mutating func checkTags(_ value: Any) {
        guard let tags = expectArray(value, at: "/tags") else { return }
        if tags.count > ThemeLimits.maxTags {
            fail("/tags", "Expected at most \(ThemeLimits.maxTags) tags.")
        }
        var seen = Set<String>()
        for (index, tag) in tags.enumerated() {
            let path = "/tags/\(index)"
            guard let text = expectString(tag, at: path) else { continue }
            if !Self.matches(text, Self.tagPattern) {
                fail(path, "Expected lower-case letters, digits and hyphens, up to 24 characters.")
            }
            if !seen.insert(text).inserted {
                fail("/tags", "Tags must not repeat.")
            }
        }
    }

    private mutating func checkPlatforms(_ value: Any?) {
        guard let platforms = expectArray(value, at: "/platforms") else { return }
        if platforms.isEmpty {
            fail("/platforms", "Expected at least one platform.")
        }
        let allowed = ThemeManifest.Platform.allCases.map(\.rawValue)
        var seen = Set<String>()
        for (index, platform) in platforms.enumerated() {
            let path = "/platforms/\(index)"
            guard let text = expectString(platform, at: path) else { continue }
            if !allowed.contains(text) {
                fail(path, "Expected one of: \(allowed.joined(separator: ", ")).")
            }
            if !seen.insert(text).inserted {
                fail("/platforms", "Platforms must not repeat.")
            }
        }
    }

    private mutating func checkWallpaper(_ value: Any?) {
        guard let wallpaper = value as? [String: Any] else {
            fail("/wallpaper", "Expected an object.")
            return
        }
        guard let kind = wallpaper["kind"] as? String, kind == "static" || kind == "video" else {
            fail("/wallpaper/kind", "Expected \"static\" or \"video\".")
            return
        }

        let isVideo = kind == "video"
        let allowed: Set<String> =
            isVideo ? ["kind", "asset", "poster", "fit"] : ["kind", "asset", "fit"]
        for key in wallpaper.keys.sorted() where !allowed.contains(key) {
            fail("/wallpaper", "Unknown field \"\(key)\".")
        }

        _ = expectString(wallpaper["asset"], at: "/wallpaper/asset")
        if isVideo {
            _ = expectString(wallpaper["poster"], at: "/wallpaper/poster")
            expectOneOf(
                wallpaper["fit"], at: "/wallpaper/fit",
                allowed: ["cover", "contain", "stretch"]
            )
        } else {
            expectOneOf(
                wallpaper["fit"], at: "/wallpaper/fit",
                allowed: ["cover", "contain", "stretch", "center", "tile"]
            )
        }
    }

    private mutating func checkAssets(_ value: Any?) {
        guard let assets = expectArray(value, at: "/assets") else { return }
        if assets.count > ThemeLimits.maxAssets {
            fail("/assets", "Expected at most \(ThemeLimits.maxAssets) files.")
        }
        let mediaTypes = ThemeManifest.MediaType.allCases.map(\.rawValue)
        for (index, item) in assets.enumerated() {
            let path = "/assets/\(index)"
            guard
                let asset = expectObject(
                    item, at: path, allowed: ["path", "mediaType", "bytes", "sha256"]
                )
            else { continue }

            _ = expectString(asset["path"], at: "\(path)/path")
            expectOneOf(asset["mediaType"], at: "\(path)/mediaType", allowed: mediaTypes)
            if let bytes = Self.integer(asset["bytes"]) {
                if bytes < 1 {
                    fail("\(path)/bytes", "Expected a size of at least 1 byte.")
                }
            } else {
                fail("\(path)/bytes", "Expected a whole number of bytes.")
            }
            expectPattern(
                asset["sha256"], at: "\(path)/sha256", pattern: Self.sha256Pattern,
                message: "Expected 64 lower-case hexadecimal digits."
            )
        }
    }
}

// MARK: - Assets

/// Checks the files a structurally valid manifest declares and refers to.
enum ThemeAssets {
    /// An asset path is a lower-case, forward-slash path under `assets/`. This
    /// rules out absolute paths, drive letters, `..`, hidden files and names
    /// that collide on case-insensitive file systems.
    static func isSafePath(_ path: String) -> Bool {
        guard path.utf16.count <= ThemeLimits.maxAssetPathLength else { return false }
        let parts = path.split(separator: "/", omittingEmptySubsequences: false)
        guard parts.count > 1, parts[0] == "assets" else { return false }
        return parts.dropFirst().allSatisfy { isSafeSegment($0) }
    }

    private static func isLowerAlphanumeric(_ scalar: Unicode.Scalar) -> Bool {
        let value = scalar.value
        return (value >= 0x61 && value <= 0x7A) || (value >= 0x30 && value <= 0x39)
    }

    private static func isSafeSegment(_ segment: Substring) -> Bool {
        let scalars = segment.unicodeScalars
        guard let first = scalars.first, let last = scalars.last else { return false }
        guard isLowerAlphanumeric(first), last.value != 0x2E else { return false }
        return scalars.allSatisfy { scalar in
            // Lower-case letters, digits, ".", "_" and "-".
            isLowerAlphanumeric(scalar)
                || scalar.value == 0x2E || scalar.value == 0x5F || scalar.value == 0x2D
        }
    }

    private static func fileExtension(of path: String) -> String {
        guard let name = path.split(separator: "/", omittingEmptySubsequences: false).last,
            let dot = name.lastIndex(of: ".")
        else { return "" }
        return String(name[name.index(after: dot)...])
    }

    static func issues(in manifest: ThemeManifest) -> [ThemeIssue] {
        var issues: [ThemeIssue] = []
        var declared: [String: ThemeAssetKind] = [:]

        for (index, asset) in manifest.assets.enumerated() {
            let at = "/assets/\(index)"
            guard isSafePath(asset.path) else {
                issues.append(
                    ThemeIssue(
                        code: .assetPathUnsafe,
                        path: "\(at)/path",
                        message: "\"\(asset.path)\" is not a safe path under assets/."
                    )
                )
                continue
            }
            guard declared[asset.path] == nil else {
                issues.append(
                    ThemeIssue(
                        code: .assetDuplicate,
                        path: "\(at)/path",
                        message: "\"\(asset.path)\" is declared more than once."
                    )
                )
                continue
            }

            let kind = asset.mediaType.kind
            declared[asset.path] = kind
            if !asset.mediaType.fileExtensions.contains(fileExtension(of: asset.path)) {
                issues.append(
                    ThemeIssue(
                        code: .assetMediaTypeMismatch,
                        path: "\(at)/mediaType",
                        message:
                            "\"\(asset.path)\" does not have a \(asset.mediaType.rawValue) file extension."
                    )
                )
            }
            if asset.bytes > ThemeLimits.maxBytes(for: kind) {
                issues.append(
                    ThemeIssue(
                        code: .assetTooLarge,
                        path: "\(at)/bytes",
                        message: "\"\(asset.path)\" exceeds the size limit for its media type."
                    )
                )
            }
        }

        let references: [(path: String, value: String, kind: ThemeAssetKind)]
        switch manifest.wallpaper {
        case let .image(asset, _):
            references = [("/wallpaper/asset", asset, .image)]
        case let .video(asset, poster, _):
            references = [
                ("/wallpaper/asset", asset, .video),
                ("/wallpaper/poster", poster, .image),
            ]
        }

        for reference in references {
            guard isSafePath(reference.value) else {
                issues.append(
                    ThemeIssue(
                        code: .assetPathUnsafe,
                        path: reference.path,
                        message: "\"\(reference.value)\" is not a safe path under assets/."
                    )
                )
                continue
            }
            guard let kind = declared[reference.value] else {
                issues.append(
                    ThemeIssue(
                        code: .assetUndeclared,
                        path: reference.path,
                        message: "\"\(reference.value)\" is not listed in assets."
                    )
                )
                continue
            }
            if kind != reference.kind {
                let expected = reference.kind == .image ? "an image" : "a video"
                issues.append(
                    ThemeIssue(
                        code: .assetMediaTypeMismatch,
                        path: reference.path,
                        message: "\"\(reference.value)\" must be \(expected)."
                    )
                )
            }
        }

        return issues
    }
}
