// swift-tools-version: 5.9
import PackageDescription

// Shared code of the iOS app. It also builds for macOS so that the tests can
// run on a plain CI runner without a simulator.
let package = Package(
    name: "AetherKit",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "AetherDesign", targets: ["AetherDesign"]),
        .library(name: "AetherTheme", targets: ["AetherTheme"]),
        .library(name: "AetherWallpaper", targets: ["AetherWallpaper"]),
    ],
    targets: [
        .target(name: "AetherDesign"),
        .target(name: "AetherTheme"),
        .target(name: "AetherWallpaper", dependencies: ["AetherTheme"]),
        .testTarget(name: "AetherDesignTests", dependencies: ["AetherDesign"]),
        .testTarget(name: "AetherThemeTests", dependencies: ["AetherTheme"]),
        .testTarget(
            name: "AetherWallpaperTests",
            dependencies: ["AetherWallpaper", "AetherTheme"]
        ),
    ]
)
