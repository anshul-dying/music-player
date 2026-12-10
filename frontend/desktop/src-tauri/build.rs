fn main() {
    let target_os = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();

    // Homebrew installs libmpv outside the default linker path on macOS:
    // /opt/homebrew on Apple Silicon, /usr/local on Intel.
    if target_os == "macos" {
        for dir in ["/opt/homebrew/lib", "/usr/local/lib"] {
            if std::path::Path::new(dir).join("libmpv.dylib").exists() {
                println!("cargo:rustc-link-search=native={dir}");
            }
        }
    }

    if target_os == "windows" {
        println!("cargo:rerun-if-env-changed=MPV_LIB_DIR");
        if let Ok(dir) = std::env::var("MPV_LIB_DIR") {
            println!("cargo:rustc-link-search=native={dir}");
        } else {
            let vendor = std::path::Path::new("vendor/mpv");
            if vendor.join("mpv.lib").exists() {
                println!("cargo:rustc-link-search=native={}", vendor.display());
            }
        }
    }

    tauri_build::build()
}
