import XCTest

@testable import AetherTheme

/// Runs the fixtures shared with the TypeScript and Rust implementations
/// through the full Swift validator.
final class ThemeValidationTests: XCTestCase {
    /// `<repository>/fixtures/theme-manifests`, six levels above this file.
    private static let fixtures: URL = {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<6 {
            url.deleteLastPathComponent()
        }
        return url.appendingPathComponent("fixtures/theme-manifests", isDirectory: true)
    }()

    private func jsonFiles(in directory: String) throws -> [URL] {
        try FileManager.default
            .contentsOfDirectory(
                at: Self.fixtures.appendingPathComponent(directory, isDirectory: true),
                includingPropertiesForKeys: nil
            )
            .filter { $0.pathExtension == "json" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    private func manifest(changing change: (inout [String: Any]) -> Void) throws -> Data {
        let data = try Data(
            contentsOf: Self.fixtures.appendingPathComponent("valid/minimal-static.json")
        )
        var object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: data) as? [String: Any]
        )
        change(&object)
        return try JSONSerialization.data(withJSONObject: object)
    }

    private func codes(_ result: Result<ThemeManifest, ThemeValidationError>) -> [ThemeIssueCode] {
        switch result {
        case .success: return []
        case let .failure(error): return error.issues.map(\.code)
        }
    }

    func testAcceptsEveryValidFixture() throws {
        let files = try jsonFiles(in: "valid")
        XCTAssertFalse(files.isEmpty)
        for file in files {
            let data = try Data(contentsOf: file)
            if case let .failure(error) = ThemeManifest.parse(data) {
                XCTFail("\(file.lastPathComponent) was rejected: \(error.issues)")
            }
        }
    }

    func testRejectsEveryInvalidFixtureWithTheExpectedCode() throws {
        let expectedData = try Data(
            contentsOf: Self.fixtures.appendingPathComponent("invalid.expected.json")
        )
        let expected = try JSONDecoder().decode([String: String].self, from: expectedData)

        let files = try jsonFiles(in: "invalid")
        XCTAssertEqual(
            files.map(\.lastPathComponent),
            expected.keys.sorted(),
            "invalid.expected.json must list exactly the invalid fixtures"
        )

        for file in files {
            let name = file.lastPathComponent
            let code = try XCTUnwrap(expected[name], name)
            let data = try Data(contentsOf: file)
            switch ThemeManifest.parse(data) {
            case .success:
                XCTFail("\(name) was accepted, expected \(code)")
            case let .failure(error):
                XCTAssertTrue(
                    error.issues.contains { $0.code.rawValue == code },
                    "\(name): expected \(code), got \(error.issues)"
                )
            }
        }
    }

    func testIssueCodesMatchTheSpecification() {
        XCTAssertEqual(
            ThemeIssueCode.allCases.map(\.rawValue),
            [
                "json.invalid",
                "format.unsupported",
                "schema.invalid",
                "asset.path_unsafe",
                "asset.duplicate",
                "asset.media_type_mismatch",
                "asset.too_large",
                "asset.undeclared",
            ]
        )
    }

    func testNamesAnUnknownField() throws {
        let data = try manifest { $0["script"] = "run.js" }
        guard case let .failure(error) = ThemeManifest.parse(data) else {
            return XCTFail("A manifest with an unknown field was accepted")
        }
        XCTAssertEqual(error.issues.map(\.path), [""])
        XCTAssertEqual(error.issues.map(\.code), [.schemaInvalid])
        XCTAssertTrue(error.issues[0].message.contains("script"))
    }

    func testRefusesABooleanInPlaceOfANumber() throws {
        let version = try manifest { $0["formatVersion"] = true }
        XCTAssertEqual(codes(ThemeManifest.parse(version)), [.formatUnsupported])

        let bytes = try manifest { object in
            var asset = (object["assets"] as? [[String: Any]])?.first ?? [:]
            asset["bytes"] = true
            object["assets"] = [asset]
        }
        XCTAssertEqual(codes(ThemeManifest.parse(bytes)), [.schemaInvalid])
    }

    func testCountsTextLengthInUnicodeCodePoints() throws {
        let fits = try manifest { $0["name"] = ["en": String(repeating: "я", count: 80)] }
        XCTAssertEqual(codes(ThemeManifest.parse(fits)), [])

        let tooLong = try manifest { $0["name"] = ["en": String(repeating: "я", count: 81)] }
        XCTAssertEqual(codes(ThemeManifest.parse(tooLong)), [.schemaInvalid])
    }

    func testReportsEveryAssetProblemAtOnce() throws {
        let data = try manifest { object in
            object["wallpaper"] = ["kind": "static", "asset": "assets/missing.png", "fit": "cover"]
            let assets: [[String: Any]] = [
                [
                    "path": "assets/Wallpaper.png",
                    "mediaType": "image/png",
                    "bytes": 10,
                    "sha256": String(repeating: "a", count: 64),
                ],
                [
                    "path": "assets/photo.png",
                    "mediaType": "image/jpeg",
                    "bytes": 10,
                    "sha256": String(repeating: "b", count: 64),
                ],
            ]
            object["assets"] = assets
        }
        XCTAssertEqual(
            codes(ThemeManifest.parse(data)),
            [.assetPathUnsafe, .assetMediaTypeMismatch, .assetUndeclared]
        )
    }

    func testAssetPathRules() {
        for path in ["assets/a.png", "assets/video/night-drive.mp4", "assets/0_a-b.c"] {
            XCTAssertTrue(ThemeAssets.isSafePath(path), path)
        }
        for path in [
            "", "assets", "assets/", "/assets/a.png", "assets//a.png", "assets/../a.png",
            "assets/.hidden", "assets/a.", "assets/A.png", "assets\\a.png", "C:/assets/a.png",
            "assets/ä.png", "other/a.png",
        ] {
            XCTAssertFalse(ThemeAssets.isSafePath(path), path)
        }
        XCTAssertFalse(
            ThemeAssets.isSafePath("assets/" + String(repeating: "a", count: 200))
        )
    }
}
