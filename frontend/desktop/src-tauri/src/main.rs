#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {

    #[cfg(target_os = "linux")]

        std::env::set_var("LC_NUMERIC", "C");

    ganegan_desktop_lib::run()
}
