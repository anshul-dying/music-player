use std::sync::mpsc::{channel, Sender};
use std::time::Duration;

use souvlaki::{MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig};
use tauri::{AppHandle, Emitter, Manager, State};

enum MediaUpdate {
    Metadata {
        title: String,
        artist: String,
        album: Option<String>,
        cover: Option<String>,
        duration: Option<f64>,
    },
    Duration(f64),
    Playback {
        playing: bool,
        pos: Option<f64>,
    },
}

pub struct MediaController {
    tx: Option<Sender<MediaUpdate>>,
}

impl MediaController {
    pub fn new(app: &AppHandle) -> Self {
        let (tx, rx) = channel::<MediaUpdate>();
        let handle = app.clone();
        let spawned = std::thread::Builder::new()
            .name("media-controls".into())
            .spawn(move || run_media_thread(handle, rx));
        Self {
            tx: spawned.ok().map(|_| tx),
        }
    }
}

#[allow(unused_assignments)]
fn run_media_thread(app: AppHandle, rx: std::sync::mpsc::Receiver<MediaUpdate>) {
    #[cfg(target_os = "windows")]
    let hwnd = app
        .get_webview_window("main")
        .and_then(|w| w.hwnd().ok())
        .map(|h| h.0 as *mut std::ffi::c_void);
    #[cfg(target_os = "windows")]
    if hwnd.is_none() {
        return;
    }
    #[cfg(not(target_os = "windows"))]
    let hwnd = None;

    let config = PlatformConfig {
        dbus_name: "ganegan",
        display_name: "GaneGan",
        hwnd,
    };

    let Ok(mut controls) = MediaControls::new(config) else {
        return;
    };

    let cb_app = app.clone();
    if controls
        .attach(move |event: MediaControlEvent| match event {
            MediaControlEvent::Play => {
                let _ = cb_app.emit("media:play", ());
            }
            MediaControlEvent::Pause => {
                let _ = cb_app.emit("media:pause", ());
            }
            MediaControlEvent::Toggle => {
                let _ = cb_app.emit("media:toggle", ());
            }
            MediaControlEvent::Next => {
                let _ = cb_app.emit("media:next", ());
            }
            MediaControlEvent::Previous => {
                let _ = cb_app.emit("media:previous", ());
            }
            MediaControlEvent::Stop => {
                let _ = cb_app.emit("media:stop", ());
            }
            MediaControlEvent::SetPosition(pos) => {
                let _ = cb_app.emit("media:seek", pos.0.as_secs_f64());
            }
            MediaControlEvent::Raise => {
                if let Some(win) = cb_app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.unminimize();
                    let _ = win.set_focus();
                }
            }
            MediaControlEvent::Quit => cb_app.exit(0),
            _ => {}
        })
        .is_err()
    {
        return;
    }

    let mut title = String::new();
    let mut artist = String::new();
    let mut album: Option<String> = None;
    let mut cover: Option<String> = None;
    let mut duration: Option<f64> = None;

    while let Ok(update) = rx.recv() {
        match update {
            MediaUpdate::Metadata {
                title: t,
                artist: a,
                album: al,
                cover: c,
                duration: d,
            } => {
                title = t;
                artist = a;
                album = al;
                cover = c;
                duration = d;
                apply_metadata(&mut controls, &title, &artist, &album, &cover, duration);
            }
            MediaUpdate::Duration(secs) => {
                duration = Some(secs);
                if !title.is_empty() {
                    apply_metadata(&mut controls, &title, &artist, &album, &cover, duration);
                }
            }
            MediaUpdate::Playback { playing, pos } => {
                let progress = pos
                    .filter(|p| *p >= 0.0)
                    .map(|p| MediaPosition(Duration::from_secs_f64(p)));
                let state = if playing {
                    MediaPlayback::Playing { progress }
                } else {
                    MediaPlayback::Paused { progress }
                };
                let _ = controls.set_playback(state);
            }
        }
    }
}

fn apply_metadata(
    controls: &mut MediaControls,
    title: &str,
    artist: &str,
    album: &Option<String>,
    cover: &Option<String>,
    duration: Option<f64>,
) {
    let dur = duration.filter(|d| *d > 0.0).map(Duration::from_secs_f64);
    let _ = controls.set_metadata(MediaMetadata {
        title: Some(title),
        artist: Some(artist),
        album: album.as_deref(),
        cover_url: cover.as_deref(),
        duration: dur,
    });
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
    if let Some(ref tx) = state.tx {
        let _ = tx.send(MediaUpdate::Metadata {
            title,
            artist,
            album,
            cover: cover_url,
            duration: duration_secs,
        });
    }
}

#[tauri::command]
pub fn media_set_duration(state: State<'_, MediaController>, duration_secs: f64) {
    if let Some(ref tx) = state.tx {
        let _ = tx.send(MediaUpdate::Duration(duration_secs));
    }
}

#[tauri::command]
pub fn media_set_playback(
    state: State<'_, MediaController>,
    is_playing: bool,
    position_secs: Option<f64>,
) {
    crate::tray::set_playing(is_playing);
    if let Some(ref tx) = state.tx {
        let _ = tx.send(MediaUpdate::Playback {
            playing: is_playing,
            pos: position_secs,
        });
    }
}
