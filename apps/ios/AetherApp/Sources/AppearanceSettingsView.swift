import AetherDesign
import SwiftUI

/// Settings of the app's own look. They do not change the phone.
struct AppearanceSettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @Environment(\.aetherPalette) private var palette

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: AetherSpace.s5) {
                Text("settings.lead")
                    .font(.subheadline)
                    .foregroundStyle(palette.color(\.textSecondary))

                VStack(alignment: .leading, spacing: AetherSpace.s4) {
                    Text("settings.theme.label")
                        .font(.headline)
                        .foregroundStyle(palette.color(\.textPrimary))
                    VStack(spacing: 0) {
                        ForEach(AppSettings.AppearanceChoice.allCases) { choice in
                            ChoiceRow(
                                title: choice.titleKey,
                                isSelected: settings.appearance == choice
                            ) {
                                settings.appearance = choice
                            }
                        }
                    }
                    Text("settings.theme.hint")
                        .font(.footnote)
                        .foregroundStyle(palette.color(\.textSecondary))
                }
                .glassCard()

                VStack(alignment: .leading, spacing: AetherSpace.s4) {
                    Text("preview.title")
                        .font(.headline)
                        .foregroundStyle(palette.color(\.textPrimary))
                    HStack(alignment: .top, spacing: AetherSpace.s4) {
                        Swatch(title: "preview.swatch.canvas", color: palette.color(\.canvas))
                        Swatch(title: "preview.swatch.surface", color: palette.color(\.surface))
                        Swatch(title: "preview.swatch.accent", color: palette.color(\.accent))
                        Swatch(title: "preview.swatch.text", color: palette.color(\.textPrimary))
                    }
                }
                .glassCard()

                Button("settings.reset", role: .destructive) {
                    settings.reset()
                }
                .frame(minHeight: AetherLayout.minTargetSize)
            }
            .padding(AetherSpace.s5)
        }
        .background(AetherBackground())
        .navigationTitle("settings.title")
    }
}

/// One option of a single-choice list. The whole row is the touch target.
private struct ChoiceRow: View {
    let title: LocalizedStringKey
    let isSelected: Bool
    let action: () -> Void

    @Environment(\.aetherPalette) private var palette

    var body: some View {
        Button(action: action) {
            HStack {
                Text(title)
                    .foregroundStyle(palette.color(\.textPrimary))
                Spacer()
                if isSelected {
                    Image(systemName: "checkmark")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(palette.color(\.accentText))
                }
            }
            .frame(minHeight: AetherLayout.minTargetSize)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

private struct Swatch: View {
    let title: LocalizedStringKey
    let color: Color

    @Environment(\.aetherPalette) private var palette

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: AetherRadius.control, style: .continuous)

        VStack(spacing: AetherSpace.s3) {
            shape
                .fill(color)
                .frame(height: 48)
                .overlay(shape.strokeBorder(palette.color(\.controlBorder), lineWidth: 1))
            Text(title)
                .font(.caption)
                .foregroundStyle(palette.color(\.textSecondary))
        }
        .frame(maxWidth: .infinity)
    }
}
