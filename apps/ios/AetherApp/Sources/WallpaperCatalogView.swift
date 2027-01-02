import AetherDesign
import AetherTheme
import AetherWallpaper
import SwiftUI

extension ThemeManifest.Category {
    /// Key of the category name in `Localizable.strings`.
    var titleKey: LocalizedStringKey {
        LocalizedStringKey("category." + rawValue)
    }
}

/// The built-in wallpapers, filtered by category.
struct WallpaperCatalogView: View {
    @Environment(\.aetherPalette) private var palette
    @State private var category: ThemeManifest.Category?

    private let columns = [GridItem(.adaptive(minimum: 150), spacing: AetherSpace.s5)]

    private var designs: [WallpaperDesign] {
        guard let category else { return WallpaperDesign.catalog }
        return WallpaperDesign.catalog.filter { $0.category == category }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: AetherSpace.s5) {
                Text("catalog.lead")
                    .font(.subheadline)
                    .foregroundStyle(palette.color(\.textSecondary))

                categoryFilter

                LazyVGrid(columns: columns, spacing: AetherSpace.s5) {
                    ForEach(designs) { design in
                        NavigationLink {
                            WallpaperDetailView(design: design)
                        } label: {
                            WallpaperCard(design: design)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding(AetherSpace.s5)
        }
        .background(AetherBackground())
        .navigationTitle("catalog.title")
    }

    private var categoryFilter: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: AetherSpace.s3) {
                FilterChip(title: "category.all", isSelected: category == nil) {
                    category = nil
                }
                ForEach(ThemeManifest.Category.allCases, id: \.self) { item in
                    FilterChip(title: item.titleKey, isSelected: category == item) {
                        category = item
                    }
                }
            }
        }
    }
}

private struct FilterChip: View {
    let title: LocalizedStringKey
    let isSelected: Bool
    let action: () -> Void

    @Environment(\.aetherPalette) private var palette

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(
                    isSelected ? palette.color(\.onAccent) : palette.color(\.textPrimary)
                )
                .padding(.horizontal, AetherSpace.s5)
                .frame(minHeight: AetherLayout.minTargetSize)
                .background(
                    isSelected ? palette.color(\.accent) : palette.color(\.surfaceRaised),
                    in: Capsule()
                )
                .overlay(Capsule().strokeBorder(palette.color(\.glassBorder), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

private struct WallpaperCard: View {
    let design: WallpaperDesign

    @Environment(\.aetherPalette) private var palette
    @Environment(\.locale) private var locale

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: AetherRadius.card, style: .continuous)

        VStack(alignment: .leading, spacing: AetherSpace.s3) {
            Color.clear
                .aspectRatio(9.0 / 19.5, contentMode: .fit)
                .overlay {
                    WallpaperImage(design: design)
                }
                .clipShape(shape)
                .overlay(shape.strokeBorder(palette.color(\.glassBorder), lineWidth: 1))

            Text(design.name(languageCode: locale.language.languageCode?.identifier))
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(palette.color(\.textPrimary))
            Text(design.category.titleKey)
                .font(.caption)
                .foregroundStyle(palette.color(\.textSecondary))
        }
        .accessibilityElement(children: .combine)
    }
}
