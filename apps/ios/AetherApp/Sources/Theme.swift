import AetherDesign
import SwiftUI

private struct AetherPaletteKey: EnvironmentKey {
    static let defaultValue = AetherPalette.dark
}

extension EnvironmentValues {
    /// Colours of the app interface for the chosen appearance.
    var aetherPalette: AetherPalette {
        get { self[AetherPaletteKey.self] }
        set { self[AetherPaletteKey.self] = newValue }
    }
}

extension AetherPalette {
    func color(_ token: KeyPath<AetherPalette, UInt32>) -> Color {
        Color(aetherRGBA: self[keyPath: token])
    }
}

/// The canvas behind every screen: a flat colour with two soft glows.
struct AetherBackground: View {
    @Environment(\.aetherPalette) private var palette

    var body: some View {
        ZStack {
            palette.color(\.canvas)
            RadialGradient(
                colors: [palette.color(\.canvasGlowWarm), .clear],
                center: .topLeading,
                startRadius: 0,
                endRadius: 420
            )
            RadialGradient(
                colors: [palette.color(\.canvasGlowCool), .clear],
                center: .bottomTrailing,
                startRadius: 0,
                endRadius: 460
            )
        }
        .ignoresSafeArea()
    }
}

/// A panel of tinted glass. It becomes solid when the user asks the system to
/// reduce transparency.
private struct GlassCard: ViewModifier {
    @Environment(\.aetherPalette) private var palette
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: AetherRadius.card, style: .continuous)
        let fill = reduceTransparency ? palette.color(\.surface) : palette.color(\.glassTint)
        return content
            .padding(AetherSpace.s5)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(fill, in: shape)
            .overlay(shape.strokeBorder(palette.color(\.glassBorder), lineWidth: 1))
    }
}

extension View {
    func glassCard() -> some View {
        modifier(GlassCard())
    }
}
