//! Wallpaper settings through `IDesktopWallpaper`, the documented COM interface
//! Windows 8 and later provide for per-monitor wallpapers.

use aether_core::desktop::{DesktopBackend, Fit, Monitor, Rect};
use aether_core::{Error, Result};
use windows::core::{HSTRING, PCWSTR, PWSTR};
use windows::Win32::Foundation::{COLORREF, RPC_E_CHANGED_MODE};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_LOCAL_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows::Win32::UI::Shell::{
    DesktopWallpaper, IDesktopWallpaper, DESKTOP_WALLPAPER_POSITION, DSS_ENABLED, DSS_SLIDESHOW,
    DWPOS_CENTER, DWPOS_FILL, DWPOS_FIT, DWPOS_SPAN, DWPOS_STRETCH, DWPOS_TILE,
};

/// Keeps COM initialised on this thread for as long as the value lives.
struct ComApartment {
    owned: bool,
}

impl ComApartment {
    fn enter() -> Result<Self> {
        // SAFETY: plain COM initialisation for the current thread.
        let result = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        if result == RPC_E_CHANGED_MODE {
            // The thread already joined the multithreaded apartment, which also works.
            return Ok(Self { owned: false });
        }
        result.ok().map_err(desktop_error)?;
        Ok(Self { owned: true })
    }
}

impl Drop for ComApartment {
    fn drop(&mut self) {
        if self.owned {
            // SAFETY: balances the successful `CoInitializeEx` in `enter`.
            unsafe { CoUninitialize() };
        }
    }
}

pub struct WindowsDesktop {
    // Field order matters: the interface is released before COM is uninitialised.
    wallpaper: IDesktopWallpaper,
    _apartment: ComApartment,
}

impl WindowsDesktop {
    pub fn open() -> Result<Self> {
        let apartment = ComApartment::enter()?;
        // SAFETY: creates the shell's desktop wallpaper object; COM is initialised above.
        let wallpaper: IDesktopWallpaper =
            unsafe { CoCreateInstance(&DesktopWallpaper, None, CLSCTX_LOCAL_SERVER) }
                .map_err(desktop_error)?;
        Ok(Self {
            wallpaper,
            _apartment: apartment,
        })
    }
}

// Taken by value so it can be passed straight to `map_err`.
#[allow(clippy::needless_pass_by_value)]
fn desktop_error(error: windows::core::Error) -> Error {
    Error::Desktop(format!("{} ({:#010x})", error.message(), error.code().0))
}

/// Converts a string the shell allocated, and frees it.
fn take_string(value: PWSTR) -> Result<String> {
    if value.is_null() {
        return Ok(String::new());
    }
    // SAFETY: the shell returns a valid, NUL-terminated string allocated with
    // `CoTaskMemAlloc`; it is read once and then freed exactly once.
    let text = unsafe { value.to_string() };
    unsafe { CoTaskMemFree(Some(value.0 as *const _)) };
    text.map_err(|error| Error::Desktop(error.to_string()))
}

const fn position_of(fit: Fit) -> DESKTOP_WALLPAPER_POSITION {
    match fit {
        Fit::Fill => DWPOS_FILL,
        Fit::Fit => DWPOS_FIT,
        Fit::Stretch => DWPOS_STRETCH,
        Fit::Center => DWPOS_CENTER,
        Fit::Tile => DWPOS_TILE,
        Fit::Span => DWPOS_SPAN,
    }
}

fn fit_of(position: DESKTOP_WALLPAPER_POSITION) -> Fit {
    [
        Fit::Fill,
        Fit::Fit,
        Fit::Stretch,
        Fit::Center,
        Fit::Tile,
        Fit::Span,
    ]
    .into_iter()
    .find(|fit| position_of(*fit) == position)
    .unwrap_or(Fit::Fill)
}

impl DesktopBackend for WindowsDesktop {
    fn monitors(&self) -> Result<Vec<Monitor>> {
        // SAFETY: calls on a valid interface; strings are handled by `take_string`.
        unsafe {
            let count = self
                .wallpaper
                .GetMonitorDevicePathCount()
                .map_err(desktop_error)?;
            let mut monitors = Vec::new();
            for index in 0..count {
                let id = take_string(
                    self.wallpaper
                        .GetMonitorDevicePathAt(index)
                        .map_err(desktop_error)?,
                )?;
                let wide = HSTRING::from(id.as_str());
                // Monitors that are known but not attached have no rectangle: skip them.
                if let Ok(rect) = self.wallpaper.GetMonitorRECT(PCWSTR(wide.as_ptr())) {
                    monitors.push(Monitor {
                        id,
                        rect: Rect {
                            left: rect.left,
                            top: rect.top,
                            right: rect.right,
                            bottom: rect.bottom,
                        },
                    });
                }
            }
            Ok(monitors)
        }
    }

    fn wallpaper(&self, monitor_id: &str) -> Result<String> {
        let wide = HSTRING::from(monitor_id);
        // SAFETY: valid interface and NUL-terminated argument.
        let value =
            unsafe { self.wallpaper.GetWallpaper(PCWSTR(wide.as_ptr())) }.map_err(desktop_error)?;
        take_string(value)
    }

    fn set_wallpaper(&self, monitor_id: &str, path: &str) -> Result<()> {
        let monitor = HSTRING::from(monitor_id);
        let path = HSTRING::from(path);
        // SAFETY: valid interface and NUL-terminated arguments.
        unsafe {
            self.wallpaper
                .SetWallpaper(PCWSTR(monitor.as_ptr()), PCWSTR(path.as_ptr()))
        }
        .map_err(desktop_error)
    }

    fn fit(&self) -> Result<Fit> {
        // SAFETY: valid interface.
        let position = unsafe { self.wallpaper.GetPosition() }.map_err(desktop_error)?;
        Ok(fit_of(position))
    }

    fn set_fit(&self, fit: Fit) -> Result<()> {
        // SAFETY: valid interface.
        unsafe { self.wallpaper.SetPosition(position_of(fit)) }.map_err(desktop_error)
    }

    fn background_color(&self) -> Result<u32> {
        // SAFETY: valid interface.
        let color = unsafe { self.wallpaper.GetBackgroundColor() }.map_err(desktop_error)?;
        Ok(color.0)
    }

    fn set_background_color(&self, color: u32) -> Result<()> {
        // SAFETY: valid interface.
        unsafe { self.wallpaper.SetBackgroundColor(COLORREF(color)) }.map_err(desktop_error)
    }

    fn slideshow_active(&self) -> Result<bool> {
        // SAFETY: valid interface.
        let status = unsafe { self.wallpaper.GetStatus() }.map_err(desktop_error)?;
        // DSS_ENABLED only says slideshows are allowed; DSS_SLIDESHOW says one is set up.
        let running = DSS_ENABLED.0 | DSS_SLIDESHOW.0;
        Ok(status.0 & running == running)
    }
}
