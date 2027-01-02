import AetherDesign
import SwiftUI

struct RootView: View {
    @EnvironmentObject private var settings: AppSettings
    @Environment(\.colorScheme) private var systemScheme

    var body: some View {
        let palette = AetherPalette.resolve(settings.resolvedAppearance(system: systemScheme))

        TabView {
            NavigationStack {
                WallpaperCatalogView()
            }
            .tabItem {
                Label("tab.wallpapers", systemImage: "photo.on.rectangle")
            }

            NavigationStack {
                AppearanceSettingsView()
            }
            .tabItem {
                Label("tab.appearance", systemImage: "paintbrush")
            }
        }
        .environment(\.aetherPalette, palette)
        .tint(palette.color(\.accentText))
        .preferredColorScheme(settings.preferredColorScheme)
    }
}
