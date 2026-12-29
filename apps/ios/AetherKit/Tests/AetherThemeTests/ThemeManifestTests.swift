import XCTest

@testable import AetherTheme

/// Decodes the fixtures shared with the TypeScript and Rust implementations.
final class ThemeManifestTests: XCTestCase {
    /// `<repository>/fixtures/theme-manifests`, six levels above this file.
    private static let fixtures: URL = {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<6 {
            url.deleteLastPathComponent()
        }
        return url.appendingPathComponent("fixtures/theme-manifests", isDirectory: true)
    }()

    private func fixture(_ relativePath: String) throws -> Data {
        try Data(contentsOf: Self.fixtures.appendingPathComponent(relativePath))
    }

    func testDecodesEveryValidFixture() throws {
        let directory = Self.fixtures.appendingPathComponent("valid", isDirectory: true)
        let files = try FileManager.default
            .contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }
        XCTAssertFalse(files.isEmpty)
        for file in files {
            XCTAssertNoThrow(
                try ThemeManifest.decode(from: Data(contentsOf: file)),
                file.lastPathComponent
            )
        }
    }

    func testDecodesAStaticWallpaperTheme() throws {
        let manifest = try ThemeManifest.decode(from: fixture("valid/minimal-static.json"))
        XCTAssertEqual(manifest.name.en, "Quiet Morning")
        XCTAssertNil(manifest.name.ru)
        XCTAssertNil(manifest.description)
        XCTAssertEqual(manifest.category, .minimalism)
        XCTAssertEqual(manifest.platforms, [.windows])
        XCTAssertEqual(manifest.wallpaper, .image(asset: "assets/wallpaper.png", fit: .cover))
        XCTAssertEqual(manifest.assets.first?.mediaType, .png)
        XCTAssertEqual(manifest.assets.first?.bytes, 482_113)
    }

    func testDecodesAVideoWallpaperTheme() throws {
        let manifest = try ThemeManifest.decode(from: fixture("valid/full-video.json"))
        XCTAssertEqual(manifest.name.ru, "Ночная трасса")
        XCTAssertEqual(manifest.category, .jdm)
        XCTAssertEqual(manifest.appearance, .amoled)
        XCTAssertEqual(manifest.platforms, [.windows, .ios])
        XCTAssertEqual(
            manifest.wallpaper,
            .video(
                asset: "assets/video/night-drive.mp4",
                poster: "assets/video/night-drive.poster.jpg",
                fit: .cover
            )
        )
        XCTAssertEqual(manifest.assets.count, 3)
    }

    func testRefusesOtherFormatsAndVersions() throws {
        for name in ["wrong-format.json", "future-version.json"] {
            XCTAssertThrowsError(
                try ThemeManifest.decode(from: fixture("invalid/\(name)")),
                name
            ) { error in
                XCTAssertEqual(error as? ThemeManifestError, .unsupportedFormat, name)
            }
        }
    }

    func testRefusesUnknownEnumValuesAndMissingFields() throws {
        for name in ["executable-media-type.json", "missing-assets.json", "not-json.json"] {
            XCTAssertThrowsError(try ThemeManifest.decode(from: fixture("invalid/\(name)")), name)
        }
    }

    func testCategoriesMatchTheSpecification() {
        XCTAssertEqual(
            ThemeManifest.Category.allCases.map(\.rawValue),
            [
                "minimalism", "liquid-glass", "cyberpunk", "jdm", "nature", "dark",
                "productivity", "retro", "amoled",
            ]
        )
    }
}
