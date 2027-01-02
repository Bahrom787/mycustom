import AetherTheme
import XCTest

@testable import AetherWallpaper

final class WallpaperTests: XCTestCase {
    func testCatalogIdentifiersAreUniqueAndWellFormed() {
        let ids = WallpaperDesign.catalog.map(\.id)
        XCTAssertEqual(Set(ids).count, ids.count)
        for id in ids {
            XCTAssertFalse(id.isEmpty)
            XCTAssertTrue(
                id.unicodeScalars.allSatisfy { scalar in
                    (scalar.value >= 0x61 && scalar.value <= 0x7A) || scalar.value == 0x2D
                },
                id
            )
        }
    }

    func testEveryCategoryHasAWallpaper() {
        let covered = Set(WallpaperDesign.catalog.map(\.category))
        for category in ThemeManifest.Category.allCases {
            XCTAssertTrue(covered.contains(category), category.rawValue)
        }
    }

    func testEveryDesignHasNamesAndThreeColours() {
        for design in WallpaperDesign.catalog {
            XCTAssertFalse(design.nameEN.isEmpty, design.id)
            XCTAssertFalse(design.nameRU.isEmpty, design.id)
            XCTAssertEqual(design.colors.count, 3, design.id)
            XCTAssertTrue(design.colors.allSatisfy { $0 <= 0xFFFFFF }, design.id)
            XCTAssertLessThanOrEqual(design.accent, 0xFFFFFF, design.id)
        }
    }

    func testNameFollowsTheLanguage() throws {
        let design = try XCTUnwrap(WallpaperDesign.catalog.first)
        XCTAssertEqual(design.name(languageCode: "ru"), design.nameRU)
        XCTAssertEqual(design.name(languageCode: "en"), design.nameEN)
        XCTAssertEqual(design.name(languageCode: nil), design.nameEN)
    }

    func testRendersEveryDesignAtTheRequestedSize() throws {
        for design in WallpaperDesign.catalog {
            let image = try XCTUnwrap(
                WallpaperRenderer.render(design, width: 90, height: 195),
                design.id
            )
            XCTAssertEqual(image.width, 90, design.id)
            XCTAssertEqual(image.height, 195, design.id)
        }
    }

    func testRenderingIsRepeatable() throws {
        let design = try XCTUnwrap(WallpaperDesign.catalog.first)
        let first = try XCTUnwrap(WallpaperRenderer.render(design, width: 60, height: 130))
        let second = try XCTUnwrap(WallpaperRenderer.render(design, width: 60, height: 130))
        let firstBytes = try XCTUnwrap(first.dataProvider?.data) as Data
        let secondBytes = try XCTUnwrap(second.dataProvider?.data) as Data
        XCTAssertFalse(firstBytes.isEmpty)
        XCTAssertEqual(firstBytes, secondBytes)
    }

    func testRefusesSizesOutOfRange() throws {
        let design = try XCTUnwrap(WallpaperDesign.catalog.first)
        XCTAssertNil(WallpaperRenderer.render(design, width: 0, height: 100))
        XCTAssertNil(WallpaperRenderer.render(design, width: 100, height: -1))
        XCTAssertNil(
            WallpaperRenderer.render(
                design, width: WallpaperRenderer.maxDimension + 1, height: 100
            )
        )
    }

    func testRefusesADesignWithoutThreeColours() {
        let design = WallpaperDesign(
            id: "broken", nameEN: "Broken", nameRU: "Сломанный",
            category: .dark, appearance: .dark, style: .aurora,
            colors: [0x000000], accent: 0xFFFFFF
        )
        XCTAssertNil(WallpaperRenderer.render(design, width: 10, height: 10))
    }
}
