use std::sync::Mutex;
use std::time::Duration;

use souvlaki::{MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig};
use tauri::{AppHandle, Emitter, Manager, State};

pub struct MediaController {
    controls: Mutex<Option<MediaControls>>,
}

impl MediaController {
    pub fn new(app: &AppHandle) -> Self {
        #[cfg(target_os = "windows")]
        let hwnd = app
            .get_webview_window("main")
            .and_then(|w| w.hwnd().ok())
            .map(|h| h.0 as *mut std::ffi::c_void);
        #[cfg(not(target_os = "windows"))]
        let hwnd = None;

        let config = PlatformConfig {
            dbus_name: "ganegan",
            display_name: "GaneGan",
            hwnd,
        };

        let controls = match MediaControls::new(config) {
            Ok(mut mc) => {
                let handle = app.clone();
                if mc
                    .attach(move |event: MediaControlEvent| match event {
                        MediaControlEvent::Play => {
                            let _ = handle.emit("media:play", ());
                        }
                        MediaControlEvent::Pause => {
                            let _ = handle.emit("media:pause", ());
                        }
                        MediaControlEvent::Toggle => {
                            let _ = handle.emit("media:toggle", ());
                        }
                        MediaControlEvent::Next => {
                            let _ = handle.emit("media:next", ());
                        }
                        MediaControlEvent::Previous => {
                            let _ = handle.emit("media:previous", ());
                        }
                        MediaControlEvent::Stop => {
                            let _ = handle.emit("media:stop", ());
                        }
                        MediaControlEvent::SetPosition(pos) => {
                            let _ = handle.emit("media:seek", pos.0.as_secs_f64());
                        }
                        MediaControlEvent::Raise => {
                            if let Some(win) = handle.get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                        MediaControlEvent::Quit => handle.exit(0),
                        _ => {}
                    })
                    .is_ok()
                {
                    Some(mc)
                } else {
                    None
                }
            }
            Err(_) => None,
        };

        Self {
            controls: Mutex::new(controls),
        }
    }
}

#[tauri::command]
pub fn media_set_metadata(
    state: State<'_, MediaController>,
    title: String,
    artist: String,
    album: Option<String>,
    cover_url: Option<String>,
    duration_secs: Option<f64>,
) {
    let Ok(mut guard) = state.controls.lock() else {
        return;
    };
    let Some(mc) = guard.as_mut() else {
        return;
    };
    let duration = duration_secs
        .filter(|d| *d > 0.0)
        .map(Duration::from_secs_f64);
    let _ = mc.set_metadata(MediaMetadata {
        title: Some(title.as_str()),
        artist: Some(artist.as_str()),
        album: album.as_deref(),
        cover_url: cover_url.as_deref(),
        duration,
    });
}

#[tauri::command]
pub fn media_set_playback(
    state: State<'_, MediaController>,
    is_playing: bool,
    position_secs: Option<f64>,
) {
    let Ok(mut guard) = state.controls.lock() else {
        return;
    };
    let Some(mc) = guard.as_mut() else {
        return;
    };
    let progress = position_secs
        .filter(|p| *p >= 0.0)
        .map(|p| MediaPosition(Duration::from_secs_f64(p)));
    let playback = if is_playing {
        MediaPlayback::Playing { progress }
    } else {
        MediaPlayback::Paused { progress }
    };
    let _ = mc.set_playback(playback);
}
