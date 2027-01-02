import AetherWallpaper
import Photos
import UIKit

/// Saves a wallpaper to the user's photo library.
///
/// The app asks for add-only access: it can put an image into Photos but cannot
/// read the library. iOS does not let an app set the wallpaper, so the user
/// picks the saved image in Settings.
enum PhotoSaver {
    enum SaveError: Error {
        case renderFailed
        case accessDenied
    }

    static func save(_ design: WallpaperDesign, width: Int, height: Int) async throws {
        guard let image = WallpaperRenderer.render(design, width: width, height: height),
            let data = UIImage(cgImage: image).pngData()
        else {
            throw SaveError.renderFailed
        }

        let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard status == .authorized || status == .limited else {
            throw SaveError.accessDenied
        }

        try await PHPhotoLibrary.shared().performChanges {
            // PNG data keeps the gradients free of compression artefacts.
            let request = PHAssetCreationRequest.forAsset()
            request.addResource(with: .photo, data: data, options: nil)
        }
    }
}
