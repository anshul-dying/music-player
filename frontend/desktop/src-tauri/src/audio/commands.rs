use tauri::State;

use super::AudioPlayer;

type CommandResult = Result<(), String>;

fn to_message(err: libmpv2::Error) -> String {
    err.to_string()
}

/// Replaces whatever is playing with `url` and starts playback at `start` seconds.
/// `user_agent` must match the InnerTube client that minted the URL, or googlevideo
/// can refuse the request.
#[tauri::command]
pub fn audio_load(
    player: State<'_, AudioPlayer>,
    url: String,
    start: Option<f64>,
    user_agent: Option<String>,
) -> CommandResult {
    let mpv = player.mpv();
    mpv.set_property("user-agent", user_agent.as_deref().unwrap_or(""))
        .map_err(to_message)?;
    let options = format!("start={}", start.unwrap_or(0.0).max(0.0));
    mpv.command("loadfile", &[&url, "replace", "-1", &options])
        .map_err(to_message)?;
    mpv.set_property("pause", false).map_err(to_message)
}

#[tauri::command]
pub fn audio_play(player: State<'_, AudioPlayer>) -> CommandResult {
    player
        .mpv()
        .set_property("pause", false)
        .map_err(to_message)
}

#[tauri::command]
pub fn audio_pause(player: State<'_, AudioPlayer>) -> CommandResult {
    player.mpv().set_property("pause", true).map_err(to_message)
}

#[tauri::command]
pub fn audio_seek(player: State<'_, AudioPlayer>, seconds: f64) -> CommandResult {
    let target = seconds.max(0.0).to_string();
    player
        .mpv()
        .command("seek", &[&target, "absolute"])
        .map_err(to_message)
}

/// `volume` is 0 to 1, as in the web player. mpv's own scale is 0 to 100.
#[tauri::command]
pub fn audio_set_volume(player: State<'_, AudioPlayer>, volume: f64) -> CommandResult {
    let percent = (volume.clamp(0.0, 1.0) * 100.0).round();
    player
        .mpv()
        .set_property("volume", percent)
        .map_err(to_message)
}

#[tauri::command]
pub fn audio_set_speed(player: State<'_, AudioPlayer>, rate: f64) -> CommandResult {
    player
        .mpv()
        .set_property("speed", rate.clamp(0.25, 4.0))
        .map_err(to_message)
}

#[tauri::command]
pub fn audio_stop(player: State<'_, AudioPlayer>) -> CommandResult {
    player.mpv().command("stop", &[]).map_err(to_message)
}

#[tauri::command]
pub fn audio_set_equalizer(
    player: State<'_, AudioPlayer>,
    enabled: bool,
    bands: Vec<f64>,
) -> CommandResult {
    player.set_equalizer(enabled, &bands)
}

#[tauri::command]
pub fn audio_set_loudnorm(player: State<'_, AudioPlayer>, enabled: bool) -> CommandResult {
    player.set_loudnorm(enabled)
}

#[tauri::command]
pub fn audio_set_gapless(player: State<'_, AudioPlayer>, enabled: bool) -> CommandResult {
    let value = if enabled { "yes" } else { "no" };
    player
        .mpv()
        .set_property("gapless-audio", value)
        .map_err(to_message)
}
