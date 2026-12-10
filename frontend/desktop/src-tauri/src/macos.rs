//! macOS window lifecycle, matching Apple Music: the close button and Cmd+W
//! hide the window and keep the app running, a Dock click shows it again,
//! and Cmd+Q quits through the default app menu.

use tauri::{AppHandle, Manager, RunEvent, Window, WindowEvent};

pub fn hide_on_close(window: &Window, event: &WindowEvent) {
    let WindowEvent::CloseRequested { api, .. } = event else {
        return;
    };
    api.prevent_close();
    // Hiding a full-screen window leaves an empty black Space behind,
    // so the first close only leaves full screen.
    if window.is_fullscreen().unwrap_or(false) {
        let _ = window.set_fullscreen(false);
    } else {
        let _ = window.hide();
    }
}

pub fn on_run_event(app: &AppHandle, event: RunEvent) {
    if let RunEvent::Reopen {
        has_visible_windows: false,
        ..
    } = event
    {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}
