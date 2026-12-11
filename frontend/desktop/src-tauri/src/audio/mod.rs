//! Native audio through libmpv. The webview never plays audio itself: the TypeScript
//! `MpvAudioDriver` calls the commands in `commands.rs` and listens to the `audio` event
//! that `events.rs` emits.

pub mod commands;
mod events;

use std::sync::{Arc, Mutex};

use libmpv2::Mpv;
use tauri::AppHandle;

const EQ_FREQUENCIES: [u32; 10] = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

#[derive(Default)]
struct DspState {
    eq_filter: Option<String>,
    loudnorm: bool,
}

pub struct AudioPlayer {
    mpv: Arc<Mpv>,
    dsp: Mutex<DspState>,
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
        Ok(Self {
            mpv,
            dsp: Mutex::new(DspState::default()),
        })
    }

    fn mpv(&self) -> &Mpv {
        &self.mpv
    }

    /// Updates the 10-band equalizer filter and reapplies the combined `af` chain.
    pub fn set_equalizer(&self, enabled: bool, bands: &[f64]) -> Result<(), String> {
        let eq_filter = if enabled {
            build_eq_filter(bands)
        } else {
            None
        };
        let mut dsp = self.dsp.lock().map_err(|e| e.to_string())?;
        dsp.eq_filter = eq_filter;
        self.apply_af(&dsp)
    }

    /// Toggles loudness normalization and reapplies the combined `af` chain.
    pub fn set_loudnorm(&self, enabled: bool) -> Result<(), String> {
        let mut dsp = self.dsp.lock().map_err(|e| e.to_string())?;
        dsp.loudnorm = enabled;
        self.apply_af(&dsp)
    }

    fn apply_af(&self, dsp: &DspState) -> Result<(), String> {
        let mut stages: Vec<String> = Vec::new();
        if let Some(ref eq) = dsp.eq_filter {
            stages.push(eq.clone());
        }
        if dsp.loudnorm {
            stages.push("loudnorm=I=-16:TP=-1.5:LRA=11".to_string());
        }
        if stages.is_empty() {
            self.mpv
                .command("af", &["clr", ""])
                .map_err(|e| e.to_string())
        } else {
            let af_value = format!("lavfi=[{}]", stages.join(","));
            self.mpv
                .command("af", &["set", af_value.as_str()])
                .map_err(|e| e.to_string())
        }
    }
}

fn build_eq_filter(bands: &[f64]) -> Option<String> {
    let stages: Vec<String> = EQ_FREQUENCIES
        .iter()
        .enumerate()
        .filter_map(|(i, &freq)| {
            let raw = bands.get(i).copied().unwrap_or(0.0);
            let gain = if raw.is_finite() {
                raw.clamp(-24.0, 24.0)
            } else {
                0.0
            };
            if gain.abs() < 0.01 {
                None
            } else {
                Some(format!("equalizer=f={freq}:t=o:w=1:g={gain:.2}"))
            }
        })
        .collect();

    if stages.is_empty() {
        None
    } else {
        Some(stages.join(","))
    }
}
