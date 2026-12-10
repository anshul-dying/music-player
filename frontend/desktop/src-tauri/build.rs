fn main() {
    // Homebrew installs libmpv outside the default linker path on macOS:
    // /opt/homebrew on Apple Silicon, /usr/local on Intel.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        for dir in ["/opt/homebrew/lib", "/usr/local/lib"] {
            if std::path::Path::new(dir).join("libmpv.dylib").exists() {
                println!("cargo:rustc-link-search=native={dir}");
            }
        }
    }
    tauri_build::build()
}
