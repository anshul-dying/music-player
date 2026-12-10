import { PlayerEngine, type InnerTubeClientName } from '@mp/player-core/native';
import { TauriHttpAdapter } from './http';
import { MpvAudioDriver } from './mpvDriver';

/**
 * mpv needs a stream URL it can download whole. VISIONOS gives one when the request
 * carries visitorData (player-core adds it in a webview). WEB_REMIX only offers SABR,
 * and IOS URLs return 403 after the first MiB, so the desktop app skips both.
 */
export const DESKTOP_CLIENT_PRIORITY: readonly InnerTubeClientName[] = ['VISIONOS'];

export const audioDriver = new MpvAudioDriver();

export const engine = new PlayerEngine({
  networkAdapter: new TauriHttpAdapter(),
  audioDriver,
  clientPriority: DESKTOP_CLIENT_PRIORITY,
});

/** Resolves once the driver listens to Rust audio events. Await before the first play. */
export const engineReady = audioDriver.initialize();
