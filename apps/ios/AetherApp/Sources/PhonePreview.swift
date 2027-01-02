import AetherWallpaper
import SwiftUI

enum PreviewScreen: String, CaseIterable, Identifiable {
    case lock
    case home

    var id: String { rawValue }
}

/// A drawing of an iPhone that shows how a wallpaper looks behind the lock
/// screen or the home screen. It is a picture, not the real system screen.
struct PhonePreview: View {
    let design: WallpaperDesign
    let screen: PreviewScreen

    private var foreground: Color {
        design.prefersLightText ? .white : .black
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 36, style: .continuous)
        let label: LocalizedStringKey =
            screen == .lock ? "preview.lock.accessibility" : "preview.home.accessibility"

        Color.clear
            .aspectRatio(9.0 / 19.5, contentMode: .fit)
            .overlay {
                WallpaperImage(design: design)
            }
            .overlay {
                switch screen {
                case .lock: LockScreenOverlay(foreground: foreground)
                case .home: HomeScreenOverlay(foreground: foreground)
                }
            }
            .clipShape(shape)
            .overlay(shape.strokeBorder(Color.black, lineWidth: 6))
            .overlay(alignment: .top) {
                Capsule()
                    .fill(Color.black)
                    .frame(width: 84, height: 24)
                    .padding(.top, 16)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(label))
    }
}

private struct LockScreenOverlay: View {
    let foreground: Color

    var body: some View {
        VStack(spacing: 2) {
            TimelineView(.periodic(from: .now, by: 30)) { context in
                VStack(spacing: 2) {
                    Text(context.date, format: .dateTime.weekday(.wide).day().month(.wide))
                        .font(.system(size: 15, weight: .medium))
                    Text(context.date, format: .dateTime.hour().minute())
                        .font(.system(size: 60, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                }
            }
            .padding(.top, 64)

            Spacer()

            HStack {
                LockScreenButton(systemImage: "flashlight.off.fill", foreground: foreground)
                Spacer()
                LockScreenButton(systemImage: "camera.fill", foreground: foreground)
            }
            .padding(.horizontal, 30)
            .padding(.bottom, 34)
        }
        .foregroundStyle(foreground)
    }
}

private struct LockScreenButton: View {
    let systemImage: String
    let foreground: Color

    var body: some View {
        Image(systemName: systemImage)
            .font(.system(size: 16))
            .frame(width: 40, height: 40)
            .background(foreground.opacity(0.22), in: Circle())
    }
}

private struct HomeScreenOverlay: View {
    let foreground: Color

    private let columns = Array(repeating: GridItem(.flexible(), spacing: 16), count: 4)

    var body: some View {
        VStack(spacing: 0) {
            LazyVGrid(columns: columns, spacing: 20) {
                ForEach(0..<20, id: \.self) { _ in
                    IconPlaceholder(foreground: foreground)
                }
            }
            .padding(.top, 64)

            Spacer()

            HStack(spacing: 16) {
                ForEach(0..<4, id: \.self) { _ in
                    IconPlaceholder(foreground: foreground)
                }
            }
            .padding(12)
            .background(
                foreground.opacity(0.18),
                in: RoundedRectangle(cornerRadius: 26, style: .continuous)
            )
            .padding(.bottom, 14)
        }
        .padding(.horizontal, 22)
    }
}

/// Stands in for an app icon. Icon sets arrive later in stage 6.
private struct IconPlaceholder: View {
    let foreground: Color

    var body: some View {
        RoundedRectangle(cornerRadius: 12, style: .continuous)
            .fill(foreground.opacity(0.28))
            .aspectRatio(1, contentMode: .fit)
    }
}
