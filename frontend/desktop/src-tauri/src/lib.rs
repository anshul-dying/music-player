#[cfg(target_os = "macos")]
mod macos;

#[tauri::command]
fn ping() -> String {
    "Rust Backend Connected".to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().invoke_handler(tauri::generate_handler![ping]);

    #[cfg(target_os = "macos")]
    let builder = builder.on_window_event(macos::hide_on_close);

    let app = builder
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    #[cfg(target_os = "macos")]
    app.run(macos::on_run_event);
    #[cfg(not(target_os = "macos"))]
    app.run(|_, _| {});
}
