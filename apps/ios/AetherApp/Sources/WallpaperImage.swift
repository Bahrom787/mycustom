import AetherWallpaper
import SwiftUI

/// Keeps rendered wallpapers so that scrolling the catalogue does not redraw them.
private final class WallpaperImageCache {
    static let shared = WallpaperImageCache()

    private let cache = NSCache<NSString, CGImage>()

    private init() {
        cache.countLimit = 64
    }

    func image(for design: WallpaperDesign, width: Int, height: Int) -> CGImage? {
        let key = "\(design.id)@\(width)x\(height)" as NSString
        if let cached = cache.object(forKey: key) {
            return cached
        }
        guard let image = WallpaperRenderer.render(design, width: width, height: height) else {
            return nil
        }
        cache.setObject(image, forKey: key)
        return image
    }
}

/// A built-in wallpaper that fills the space it is given.
struct WallpaperImage: View {
    let design: WallpaperDesign
    /// Size of the drawn image in pixels. The view scales it to fit.
    var pixelWidth = 360
    var pixelHeight = 780

    var body: some View {
        if let image = WallpaperImageCache.shared.image(
            for: design, width: pixelWidth, height: pixelHeight
        ) {
            Image(decorative: image, scale: 1)
                .resizable()
                .scaledToFill()
        } else {
            Color.black
        }
    }
}
