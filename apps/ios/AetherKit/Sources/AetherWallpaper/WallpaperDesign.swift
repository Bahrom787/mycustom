import AetherTheme
import Foundation

/// A wallpaper that ships with the app. It is drawn from a few colours by
/// `WallpaperRenderer`, so it has no image file and fits any screen size.
public struct WallpaperDesign: Identifiable, Hashable, Sendable {
    public enum Style: String, CaseIterable, Sendable {
        /// A smooth gradient from the first colour to the last.
        case linear
        /// A dark base with soft glows of colour.
        case aurora
        /// A sky, a low sun and a ground with receding lines.
        case horizon
    }

    /// Stable identifier, lower-case with hyphens.
    public let id: String
    public let nameEN: String
    public let nameRU: String
    public let category: ThemeManifest.Category
    public let appearance: ThemeManifest.Appearance
    public let style: Style
    /// Three colours as `0xRRGGBB`, from the top of the screen to the bottom.
    public let colors: [UInt32]
    /// Highlight colour as `0xRRGGBB`.
    public let accent: UInt32

    public init(
        id: String,
        nameEN: String,
        nameRU: String,
        category: ThemeManifest.Category,
        appearance: ThemeManifest.Appearance,
        style: Style,
        colors: [UInt32],
        accent: UInt32
    ) {
        self.id = id
        self.nameEN = nameEN
        self.nameRU = nameRU
        self.category = category
        self.appearance = appearance
        self.style = style
        self.colors = colors
        self.accent = accent
    }

    /// The name in Russian when `languageCode` is `ru`, in English otherwise.
    public func name(languageCode: String?) -> String {
        languageCode == "ru" ? nameRU : nameEN
    }

    /// Whether text drawn over the wallpaper should be light.
    public var prefersLightText: Bool {
        appearance != .light
    }
}

public extension WallpaperDesign {
    /// The built-in catalogue: at least one wallpaper for every theme category.
    static let catalog: [WallpaperDesign] = [
        WallpaperDesign(
            id: "quiet-morning", nameEN: "Quiet Morning", nameRU: "Тихое утро",
            category: .minimalism, appearance: .light, style: .linear,
            colors: [0xE9EDF4, 0xF3E3D0, 0xFFC98A], accent: 0xFFB14A
        ),
        WallpaperDesign(
            id: "glass-tide", nameEN: "Glass Tide", nameRU: "Стеклянный прилив",
            category: .liquidGlass, appearance: .dark, style: .aurora,
            colors: [0x0E1320, 0x14284A, 0x7FC4FF], accent: 0xFFB14A
        ),
        WallpaperDesign(
            id: "neon-rain", nameEN: "Neon Rain", nameRU: "Неоновый дождь",
            category: .cyberpunk, appearance: .dark, style: .aurora,
            colors: [0x0A0014, 0x2A0A6B, 0xF72585], accent: 0x4CC9F0
        ),
        WallpaperDesign(
            id: "night-drive", nameEN: "Night Drive", nameRU: "Ночная трасса",
            category: .jdm, appearance: .amoled, style: .horizon,
            colors: [0x05060A, 0x1A1033, 0xFF3D5A], accent: 0xFFB14A
        ),
        WallpaperDesign(
            id: "pine-mist", nameEN: "Pine Mist", nameRU: "Сосновый туман",
            category: .nature, appearance: .dark, style: .linear,
            colors: [0x0F2A22, 0x2F6B4F, 0xCFE8D5], accent: 0xE8F5C8
        ),
        WallpaperDesign(
            id: "polar-light", nameEN: "Polar Light", nameRU: "Полярный свет",
            category: .nature, appearance: .dark, style: .aurora,
            colors: [0x03121F, 0x0B3D4E, 0x7CF5C4], accent: 0xB8A4FF
        ),
        WallpaperDesign(
            id: "graphite", nameEN: "Graphite", nameRU: "Графит",
            category: .dark, appearance: .dark, style: .linear,
            colors: [0x0E1320, 0x171E30, 0x2A3350], accent: 0xAEB7CC
        ),
        WallpaperDesign(
            id: "deep-sea", nameEN: "Deep Sea", nameRU: "Глубина",
            category: .dark, appearance: .dark, style: .linear,
            colors: [0x020B1A, 0x06304F, 0x0E7C8B], accent: 0x7FD6FF
        ),
        WallpaperDesign(
            id: "paper-desk", nameEN: "Paper Desk", nameRU: "Бумажный стол",
            category: .productivity, appearance: .light, style: .linear,
            colors: [0xF6F8FB, 0xE3E8F0, 0xC9D2E0], accent: 0x1456C8
        ),
        WallpaperDesign(
            id: "sunset-tape", nameEN: "Sunset Tape", nameRU: "Закатная кассета",
            category: .retro, appearance: .dark, style: .horizon,
            colors: [0x2B1055, 0xD53369, 0xFFB14A], accent: 0xFFE29A
        ),
        WallpaperDesign(
            id: "dune", nameEN: "Dune", nameRU: "Дюна",
            category: .retro, appearance: .light, style: .horizon,
            colors: [0xF4D9B0, 0xE9A86A, 0x8A4B2A], accent: 0xFFF1D6
        ),
        WallpaperDesign(
            id: "ember", nameEN: "Ember", nameRU: "Уголёк",
            category: .amoled, appearance: .amoled, style: .aurora,
            colors: [0x000000, 0x000000, 0x3A1400], accent: 0xFF6A00
        ),
    ]
}
