use std::sync::Arc;
use std::thread;

use libmpv2::events::{Event, PropertyData};
use libmpv2::{mpv_end_file_reason, Format, Mpv};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

/// Name of the Tauri event the webview listens to.
const EVENT_NAME: &str = "audio";

/// mpv reports `time-pos` many times a second. The UI only needs a few updates.
const POSITION_STEP_SECONDS: f64 = 0.25;

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum AudioEvent {
    Loaded,
    Position { seconds: f64 },
    Duration { seconds: f64 },
    Paused { paused: bool },
    Buffering { buffering: bool },
    Ended,
    Failed { message: String },
}

pub fn spawn(mpv: Arc<Mpv>, app: AppHandle) -> libmpv2::Result<()> {
    mpv.disable_deprecated_events()?;
    mpv.observe_property("time-pos", Format::Double, 1)?;
    mpv.observe_property("duration", Format::Double, 2)?;
    mpv.observe_property("pause", Format::Flag, 3)?;
    mpv.observe_property("paused-for-cache", Format::Flag, 4)?;

    thread::Builder::new()
        .name("mpv-events".into())
        .spawn(move || run(&mpv, &app))
        .expect("failed to start the mpv event thread");
    Ok(())
}

fn run(mpv: &Mpv, app: &AppHandle) {
    let mut last_position = f64::NEG_INFINITY;
    loop {
        let Some(result) = mpv.wait_event(-1.0) else {
            continue;
        };
        let event = match result {
            Ok(Event::Shutdown) => break,
            Ok(Event::FileLoaded) => {
                last_position = f64::NEG_INFINITY;
                AudioEvent::Loaded
            }
            Ok(Event::EndFile(reason)) if reason == mpv_end_file_reason::Eof => AudioEvent::Ended,
            Ok(Event::PropertyChange { name, change, .. }) => match (name, change) {
                ("time-pos", PropertyData::Double(seconds)) => {
                    if (seconds - last_position).abs() < POSITION_STEP_SECONDS {
                        continue;
                    }
                    last_position = seconds;
                    AudioEvent::Position { seconds }
                }
                ("duration", PropertyData::Double(seconds)) => AudioEvent::Duration { seconds },
                ("pause", PropertyData::Flag(paused)) => AudioEvent::Paused { paused },
                ("paused-for-cache", PropertyData::Flag(buffering)) => {
                    AudioEvent::Buffering { buffering }
                }
                _ => continue,
            },
            // libmpv2 turns an EndFile that carries an error into Err.
            Err(err) => AudioEvent::Failed {
                message: err.to_string(),
            },
            Ok(_) => continue,
        };
        let _ = app.emit(EVENT_NAME, event);
    }
}
