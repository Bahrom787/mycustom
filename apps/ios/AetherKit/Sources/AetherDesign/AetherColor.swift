import SwiftUI

/// The channels of a design token colour, each in 0...1.
public struct AetherColorComponents: Equatable, Sendable {
    public let red: Double
    public let green: Double
    public let blue: Double
    public let opacity: Double

    /// Unpacks a token colour stored as `0xRRGGBBAA`.
    public init(rgba: UInt32) {
        red = Double((rgba >> 24) & 0xFF) / 255
        green = Double((rgba >> 16) & 0xFF) / 255
        blue = Double((rgba >> 8) & 0xFF) / 255
        opacity = Double(rgba & 0xFF) / 255
    }
}

public extension Color {
    /// Creates a colour from a design token stored as `0xRRGGBBAA`, in sRGB.
    init(aetherRGBA rgba: UInt32) {
        let components = AetherColorComponents(rgba: rgba)
        self.init(
            .sRGB,
            red: components.red,
            green: components.green,
            blue: components.blue,
            opacity: components.opacity
        )
    }
}
