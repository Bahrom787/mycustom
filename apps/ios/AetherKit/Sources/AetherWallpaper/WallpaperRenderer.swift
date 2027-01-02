import CoreGraphics
import Foundation

/// Draws a built-in wallpaper into an image of any size.
///
/// The thumbnail in the catalogue and the file saved to Photos come from the
/// same code, so the saved wallpaper looks like its preview.
public enum WallpaperRenderer {
    /// Largest width or height, in pixels, that `render` accepts.
    public static let maxDimension = 8192

    /// Returns an opaque sRGB image, or `nil` when the size is out of range
    /// or the design does not have three colours.
    public static func render(_ design: WallpaperDesign, width: Int, height: Int) -> CGImage? {
        guard width > 0, height > 0, width <= maxDimension, height <= maxDimension,
            design.colors.count == 3,
            let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil,
                width: width,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: 0,
                space: space,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
            )
        else { return nil }

        let size = CGSize(width: width, height: height)
        // Core Graphics counts y upwards. Flip it so that y = 0 is the top edge.
        context.translateBy(x: 0, y: size.height)
        context.scaleBy(x: 1, y: -1)

        let painter = Painter(context: context, space: space, size: size)
        switch design.style {
        case .linear: painter.drawLinear(design)
        case .aurora: painter.drawAurora(design)
        case .horizon: painter.drawHorizon(design)
        }
        return context.makeImage()
    }

    /// Unpacks `0xRRGGBB` into an sRGB colour.
    static func color(_ rgb: UInt32, alpha: CGFloat = 1) -> CGColor {
        CGColor(
            srgbRed: CGFloat((rgb >> 16) & 0xFF) / 255,
            green: CGFloat((rgb >> 8) & 0xFF) / 255,
            blue: CGFloat(rgb & 0xFF) / 255,
            alpha: alpha
        )
    }
}

private struct Painter {
    let context: CGContext
    let space: CGColorSpace
    let size: CGSize

    private var width: CGFloat { size.width }
    private var height: CGFloat { size.height }

    private func makeGradient(_ colors: [CGColor]) -> CGGradient? {
        CGGradient(colorsSpace: space, colors: colors as CFArray, locations: nil)
    }

    /// Fills `rect` with `colors` running from its top edge to its bottom edge.
    private func fillVertical(_ colors: [CGColor], in rect: CGRect, slant: CGFloat = 0) {
        guard let gradient = makeGradient(colors) else { return }
        context.saveGState()
        context.clip(to: rect)
        context.drawLinearGradient(
            gradient,
            start: CGPoint(x: rect.minX, y: rect.minY),
            end: CGPoint(x: rect.minX + rect.width * slant, y: rect.maxY),
            options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]
        )
        context.restoreGState()
    }

    /// A soft circle of colour that fades to nothing at `radius`.
    private func glow(_ rgb: UInt32, at center: CGPoint, radius: CGFloat, strength: CGFloat) {
        let colors = [
            WallpaperRenderer.color(rgb, alpha: strength),
            WallpaperRenderer.color(rgb, alpha: 0),
        ]
        guard let gradient = makeGradient(colors) else { return }
        context.drawRadialGradient(
            gradient,
            startCenter: center,
            startRadius: 0,
            endCenter: center,
            endRadius: radius,
            options: []
        )
    }

    private var bounds: CGRect {
        CGRect(origin: .zero, size: size)
    }

    func drawLinear(_ design: WallpaperDesign) {
        fillVertical(design.colors.map { WallpaperRenderer.color($0) }, in: bounds, slant: 0.35)
        glow(
            design.accent,
            at: CGPoint(x: width * 0.85, y: height * 0.9),
            radius: width * 0.9,
            strength: 0.18
        )
    }

    func drawAurora(_ design: WallpaperDesign) {
        fillVertical(
            [WallpaperRenderer.color(design.colors[0]), WallpaperRenderer.color(design.colors[1])],
            in: bounds
        )
        glow(
            design.colors[2],
            at: CGPoint(x: width * 0.18, y: height * 0.3),
            radius: width * 0.95,
            strength: 0.7
        )
        glow(
            design.accent,
            at: CGPoint(x: width * 0.9, y: height * 0.62),
            radius: width * 0.8,
            strength: 0.55
        )
        glow(
            design.colors[1],
            at: CGPoint(x: width * 0.45, y: height * 1.02),
            radius: width * 1.1,
            strength: 0.8
        )
    }

    func drawHorizon(_ design: WallpaperDesign) {
        let horizon = height * 0.62
        let sky = CGRect(x: 0, y: 0, width: width, height: horizon)
        let ground = CGRect(x: 0, y: horizon, width: width, height: height - horizon)

        fillVertical(design.colors.map { WallpaperRenderer.color($0) }, in: sky)

        // The sun sits on the horizon and is cut off by the ground.
        context.saveGState()
        context.clip(to: sky)
        glow(
            design.accent,
            at: CGPoint(x: width * 0.5, y: horizon),
            radius: width * 0.55,
            strength: 0.9
        )
        context.restoreGState()

        fillVertical(
            [WallpaperRenderer.color(design.colors[1]), WallpaperRenderer.color(design.colors[0])],
            in: ground
        )

        // Lines that spread apart towards the viewer give the ground depth.
        context.setStrokeColor(WallpaperRenderer.color(design.accent, alpha: 0.35))
        context.setLineWidth(max(1, width / 400))
        let lineCount = 9
        for index in 0...lineCount {
            let progress = CGFloat(index) / CGFloat(lineCount)
            let y = horizon + ground.height * progress * progress
            context.move(to: CGPoint(x: 0, y: y))
            context.addLine(to: CGPoint(x: width, y: y))
        }
        context.strokePath()
    }
}
