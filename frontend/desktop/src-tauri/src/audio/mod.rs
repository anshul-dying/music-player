//! Native audio through libmpv. The webview never plays audio itself: the TypeScript
//! `MpvAudioDriver` calls the commands in `commands.rs` and listens to the `audio` event
//! that `events.rs` emits.

pub mod commands;
mod events;

use std::sync::Arc;

use libmpv2::Mpv;
use tauri::AppHandle;

pub struct AudioPlayer {
    mpv: Arc<Mpv>,
}

impl AudioPlayer {
    pub fn new(app: AppHandle) -> Result<Self, String> {
        let mpv = Mpv::with_initializer(|init| {
            // Audio only: no video track, no window, no cover art "video".
            init.set_option("vid", "no")?;
            init.set_option("vo", "null")?;
            init.set_option("audio-display", "no")?;
            // The engine resolves streams itself; mpv must not call yt-dlp.
            init.set_option("ytdl", "no")?;
            init.set_option("idle", "yes")?;
            // Start paused so the first load's unpause is a real change and the
            // webview gets a pause event, even if it starts listening late.
            init.set_option("pause", "yes")?;
            init.set_option("keep-open", "no")?;
            init.set_option("input-default-bindings", "no")?;
            init.set_option("cache", "yes")?;
            init.set_option("demuxer-max-bytes", "64MiB")?;
            init.set_option("audio-client-name", "GaneGan")?;
            Ok(())
        })
        .map_err(|e| format!("libmpv failed to start: {e}"))?;

        let mpv = Arc::new(mpv);
        events::spawn(Arc::clone(&mpv), app).map_err(|e| format!("libmpv events: {e}"))?;
        Ok(Self { mpv })
    }

    fn mpv(&self) -> &Mpv {
        &self.mpv
    }
}
