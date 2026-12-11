use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager, Window, WindowEvent};

static AVAILABLE: AtomicBool = AtomicBool::new(true);

pub fn available() -> bool {
    AVAILABLE.load(Ordering::Relaxed)
}

pub fn show_main(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn handle_menu(app: &AppHandle, id: &str) {
    match id {
        "show" => show_main(app),
        "play_pause" => {
            let _ = app.emit("media:toggle", ());
        }
        "next" => {
            let _ = app.emit("media:next", ());
        }
        "prev" => {
            let _ = app.emit("media:previous", ());
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

#[cfg(target_os = "linux")]
mod imp {
    use std::sync::atomic::Ordering;
    use std::sync::OnceLock;

    use ksni::menu::{MenuItem, StandardItem};
    use ksni::{Handle, Icon, OfflineReason, Tray, TrayMethods};
    use tauri::AppHandle;

    use super::{handle_menu, show_main};

    static HANDLE: OnceLock<Handle<GaneGanTray>> = OnceLock::new();

    struct GaneGanTray {
        app: AppHandle,
        playing: bool,
        icon: Vec<Icon>,
    }

    impl Tray for GaneGanTray {
        fn id(&self) -> String {
            "ganegan".into()
        }

        fn title(&self) -> String {
            "GaneGan".into()
        }

        fn icon_pixmap(&self) -> Vec<Icon> {
            self.icon.clone()
        }

        fn watcher_online(&self) {
            super::AVAILABLE.store(true, Ordering::Relaxed);
        }

        fn watcher_offline(&self, _reason: OfflineReason) -> bool {
            super::AVAILABLE.store(false, Ordering::Relaxed);
            true
        }

        fn activate(&mut self, _x: i32, _y: i32) {
            show_main(&self.app);
        }

        fn menu(&self) -> Vec<MenuItem<Self>> {
            let item = |label: &str, id: &'static str| {
                MenuItem::from(StandardItem {
                    label: label.into(),
                    activate: Box::new(move |t: &mut Self| handle_menu(&t.app, id)),
                    ..Default::default()
                })
            };
            vec![
                item("Show GaneGan", "show"),
                MenuItem::Separator,
                item(if self.playing { "Pause" } else { "Play" }, "play_pause"),
                item("Next Track", "next"),
                item("Previous Track", "prev"),
                MenuItem::Separator,
                item("Quit", "quit"),
            ]
        }
    }

    fn icon_pixmap(img: &tauri::image::Image<'_>) -> Vec<Icon> {
        let mut data = img.rgba().to_vec();
        for px in data.chunks_exact_mut(4) {
            px.rotate_right(1);
        }
        vec![Icon {
            width: img.width() as i32,
            height: img.height() as i32,
            data,
        }]
    }

    pub fn init(app: &AppHandle) -> tauri::Result<()> {
        let icon = app
            .default_window_icon()
            .map(icon_pixmap)
            .unwrap_or_default();
        let tray = GaneGanTray {
            app: app.clone(),
            playing: false,
            icon,
        };
        tauri::async_runtime::spawn(async move {
            match tray.assume_sni_available(true).spawn().await {
                Ok(handle) => {
                    let _ = HANDLE.set(handle);
                }
                Err(_) => {
                    super::AVAILABLE.store(false, Ordering::Relaxed);
                }
            }
        });
        Ok(())
    }

    pub fn set_playing(playing: bool) {
        let Some(handle) = HANDLE.get() else { return };
        tauri::async_runtime::spawn(async move {
            handle.update(|t| t.playing = playing).await;
        });
    }
}

#[cfg(not(target_os = "linux"))]
mod imp {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
    use tauri::AppHandle;

    use super::{handle_menu, show_main};

    pub fn init(app: &AppHandle) -> tauri::Result<()> {
        let show = MenuItem::with_id(app, "show", "Show GaneGan", true, None::<&str>)?;
        let play_pause = MenuItem::with_id(app, "play_pause", "Play / Pause", true, None::<&str>)?;
        let next = MenuItem::with_id(app, "next", "Next Track", true, None::<&str>)?;
        let prev = MenuItem::with_id(app, "prev", "Previous Track", true, None::<&str>)?;
        let sep = PredefinedMenuItem::separator(app)?;
        let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
        let menu = Menu::with_items(app, &[&show, &play_pause, &next, &prev, &sep, &quit])?;

        let mut builder = TrayIconBuilder::new()
            .menu(&menu)
            .tooltip("GaneGan")
            .show_menu_on_left_click(false)
            .on_menu_event(|app, event| handle_menu(app, event.id.as_ref()))
            .on_tray_icon_event(|tray, event| {
                if let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = event
                {
                    show_main(tray.app_handle());
                }
            });

        if let Some(icon) = app.default_window_icon() {
            builder = builder.icon(icon.clone());
        }
        builder.build(app)?;
        Ok(())
    }

    pub fn set_playing(_playing: bool) {}
}

pub use imp::{init as init_tray, set_playing};

#[cfg(not(target_os = "macos"))]
pub fn hide_on_close(window: &Window, event: &WindowEvent) {
    let WindowEvent::CloseRequested { api, .. } = event else {
        return;
    };
    if !available() {
        return;
    }
    api.prevent_close();
    let _ = window.hide();
}
