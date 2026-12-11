mod audio;
#[cfg(target_os = "macos")]
mod macos;
mod media;
mod tray;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            let player = audio::AudioPlayer::new(app.handle().clone())?;
            app.manage(player);
            app.manage(media::MediaController::new(app.handle()));
            tray::init_tray(app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            audio::commands::audio_load,
            audio::commands::audio_play,
            audio::commands::audio_pause,
            audio::commands::audio_seek,
            audio::commands::audio_set_volume,
            audio::commands::audio_set_speed,
            audio::commands::audio_stop,
            audio::commands::audio_set_equalizer,
            audio::commands::audio_set_loudnorm,
            audio::commands::audio_set_gapless,
            media::media_set_metadata,
            media::media_set_duration,
            media::media_set_playback,
        ]);

    #[cfg(target_os = "macos")]
    let builder = builder.on_window_event(macos::hide_on_close);
    #[cfg(not(target_os = "macos"))]
    let builder = builder.on_window_event(tray::hide_on_close);

    let app = builder
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    #[cfg(target_os = "macos")]
    app.run(macos::on_run_event);
    #[cfg(not(target_os = "macos"))]
    app.run(|_, _| {});
}
