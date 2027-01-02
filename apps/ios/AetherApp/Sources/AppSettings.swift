import AetherDesign
import SwiftUI

/// Settings of the app itself. Stored on the device and never sent anywhere.
@MainActor
final class AppSettings: ObservableObject {
    enum AppearanceChoice: String, CaseIterable, Identifiable {
        case system
        case light
        case dark
        case amoled

        var id: String { rawValue }

        var titleKey: LocalizedStringKey {
            switch self {
            case .system: return "settings.theme.system"
            case .light: return "settings.theme.light"
            case .dark: return "settings.theme.dark"
            case .amoled: return "settings.theme.amoled"
            }
        }
    }

    /// The key carries the schema version: an incompatible shape gets a new key.
    static let appearanceKey = "aether.settings.v1.appearance"

    private let defaults: UserDefaults

    @Published var appearance: AppearanceChoice {
        didSet {
            defaults.set(appearance.rawValue, forKey: Self.appearanceKey)
        }
    }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        let stored = defaults.string(forKey: Self.appearanceKey)
        appearance = stored.flatMap { AppearanceChoice(rawValue: $0) } ?? .system
    }

    /// The palette to draw with, given what the system currently shows.
    func resolvedAppearance(system: ColorScheme) -> AetherAppearance {
        switch appearance {
        case .system: return system == .dark ? .dark : .light
        case .light: return .light
        case .dark: return .dark
        case .amoled: return .amoled
        }
    }

    /// `nil` follows the system.
    var preferredColorScheme: ColorScheme? {
        switch appearance {
        case .system: return nil
        case .light: return .light
        case .dark, .amoled: return .dark
        }
    }

    func reset() {
        appearance = .system
    }
}
