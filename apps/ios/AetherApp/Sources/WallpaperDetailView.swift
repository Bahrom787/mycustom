import AetherDesign
import AetherWallpaper
import SwiftUI
import UIKit

/// One wallpaper: a preview on a drawn iPhone and saving to Photos.
struct WallpaperDetailView: View {
    let design: WallpaperDesign

    private enum SaveState: Equatable {
        case idle
        case saving
        case saved
        case denied
        case failed
    }

    @Environment(\.aetherPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.openURL) private var openURL
    @State private var screen = PreviewScreen.lock
    @State private var saveState = SaveState.idle

    var body: some View {
        ScrollView {
            VStack(spacing: AetherSpace.s6) {
                Picker("preview.screen", selection: $screen) {
                    Text("preview.lock").tag(PreviewScreen.lock)
                    Text("preview.home").tag(PreviewScreen.home)
                }
                .pickerStyle(.segmented)

                PhonePreview(design: design, screen: screen)
                    .frame(maxWidth: 280)

                saveSection
                howToSection
            }
            .padding(AetherSpace.s5)
        }
        .background(AetherBackground())
        .navigationTitle(design.name(languageCode: locale.language.languageCode?.identifier))
        .navigationBarTitleDisplayMode(.inline)
    }

    private var saveSection: some View {
        VStack(alignment: .leading, spacing: AetherSpace.s4) {
            Button {
                save()
            } label: {
                Text(saveState == .saving ? "detail.saving" : "detail.save")
                    .font(.headline)
                    .frame(maxWidth: .infinity, minHeight: AetherLayout.minTargetSize)
            }
            .buttonStyle(.borderedProminent)
            .tint(palette.color(\.accent))
            .foregroundStyle(palette.color(\.onAccent))
            .disabled(saveState == .saving)

            switch saveState {
            case .idle, .saving:
                EmptyView()
            case .saved:
                statusText("detail.saved", color: palette.color(\.textPrimary))
            case .failed:
                statusText("detail.failed", color: palette.color(\.danger))
            case .denied:
                statusText("detail.denied", color: palette.color(\.danger))
                Button("detail.openSettings") {
                    if let url = URL(string: UIApplication.openSettingsURLString) {
                        openURL(url)
                    }
                }
                .frame(minHeight: AetherLayout.minTargetSize)
            }
        }
        .glassCard()
    }

    private var howToSection: some View {
        VStack(alignment: .leading, spacing: AetherSpace.s3) {
            Text("detail.howto.title")
                .font(.headline)
                .foregroundStyle(palette.color(\.textPrimary))
            Text("detail.howto.lead")
            Text("detail.howto.step1")
            Text("detail.howto.step2")
            Text("detail.howto.step3")
        }
        .font(.subheadline)
        .foregroundStyle(palette.color(\.textSecondary))
        .glassCard()
    }

    private func statusText(_ key: LocalizedStringKey, color: Color) -> some View {
        Text(key)
            .font(.subheadline)
            .foregroundStyle(color)
    }

    private func save() {
        Task { @MainActor in
            saveState = .saving
            // The size of this device's screen in pixels, in portrait.
            let pixels = UIScreen.main.nativeBounds.size
            do {
                try await PhotoSaver.save(
                    design, width: Int(pixels.width), height: Int(pixels.height)
                )
                saveState = .saved
            } catch PhotoSaver.SaveError.accessDenied {
                saveState = .denied
            } catch {
                saveState = .failed
            }
        }
    }
}
