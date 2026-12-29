import XCTest

@testable import AetherDesign

final class TokensTests: XCTestCase {
    func testEveryAppearanceResolvesToItsPalette() {
        XCTAssertEqual(AetherPalette.resolve(.light), .light)
        XCTAssertEqual(AetherPalette.resolve(.dark), .dark)
        XCTAssertEqual(AetherPalette.resolve(.amoled), .amoled)
        XCTAssertEqual(AetherAppearance.allCases.count, 3)
    }

    func testAmoledCanvasIsTrueBlack() {
        XCTAssertEqual(AetherPalette.amoled.canvas, 0x0000_00FF)
    }

    func testAccentIsSharedByAllAppearances() {
        for appearance in AetherAppearance.allCases {
            XCTAssertEqual(AetherPalette.resolve(appearance).accent, 0xFFB1_4AFF)
        }
    }

    func testColorComponentsAreUnpackedFromRGBA() {
        let accent = AetherColorComponents(rgba: 0xFFB1_4AFF)
        XCTAssertEqual(accent.red, 1, accuracy: 0.0001)
        XCTAssertEqual(accent.green, 177.0 / 255, accuracy: 0.0001)
        XCTAssertEqual(accent.blue, 74.0 / 255, accuracy: 0.0001)
        XCTAssertEqual(accent.opacity, 1, accuracy: 0.0001)

        let hairline = AetherColorComponents(rgba: 0x0E13_201F)
        XCTAssertEqual(hairline.opacity, 31.0 / 255, accuracy: 0.0001)
    }

    func testTouchTargetsMeetTheHumanInterfaceMinimum() {
        XCTAssertGreaterThanOrEqual(AetherLayout.minTargetSize, 44)
    }
}
