import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AudioDriver,
  AudioDriverEvents,
  AudioPlaybackState,
  SabrStreamConfig,
} from '@mp/player-core/native';
import { pickStream, type PickedStream } from './streamPick';
import { userAgentForStream } from './userAgents';

/** Payload of the Rust `audio` event (`src-tauri/src/audio/events.rs`). */
type AudioEvent =
  | { kind: 'loaded' }
  | { kind: 'position'; seconds: number }
  | { kind: 'duration'; seconds: number }
  | { kind: 'paused'; paused: boolean }
  | { kind: 'buffering'; buffering: boolean }
  | { kind: 'ended' }
  | { kind: 'failed'; message: string };

type Listeners = { [E in keyof AudioDriverEvents]: Set<AudioDriverEvents[E]> };

interface PendingLoad {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

// mpv opens a stream in under a second; a stalled open fails over to the next option sooner.
const LOAD_TIMEOUT_MS = 12_000;

/**
 * AudioDriver backed by libmpv in the Rust process. PlayerEngine drives it exactly like
 * the web player's Shaka driver, so queue, walk and recovery logic stay shared.
 */
export class MpvAudioDriver implements AudioDriver {
  readonly name = 'mpv';

  private listeners: Listeners = {
    timeUpdate: new Set(),
    durationChange: new Set(),
    stateChange: new Set(),
    rateChange: new Set(),
    ended: new Set(),
    error: new Set(),
  };
  private unlisten: UnlistenFn | null = null;
  private pending: PendingLoad | null = null;
  private state: AudioPlaybackState = 'idle';
  private loaded = false;
  private paused = true;
  private currentTime = 0;
  private duration = 0;
  private volume = 1;
  private rate = 1;
  private lastStream: PickedStream | null = null;

  async initialize(): Promise<void> {
    if (this.unlisten) return;
    this.unlisten = await listen<AudioEvent>('audio', (event) => this.handle(event.payload));
  }

  async destroy(): Promise<void> {
    this.unlisten?.();
    this.unlisten = null;
    await invoke('audio_stop').catch(() => {});
  }

  /**
   * Silences whatever mpv still plays. mpv keeps the previous song going while the
   * engine resolves the next one, so a song that fails to start would otherwise
   * leave the old one playing under the new title.
   */
  async stop(): Promise<void> {
    this.loaded = false;
    this.currentTime = 0;
    this.emit('timeUpdate', 0);
    await invoke('audio_stop').catch(() => {});
  }

  async load(src: string, startTime = 0, sabrConfig?: SabrStreamConfig): Promise<void> {
    const stream = pickStream(src);
    if (!stream) {
      throw new Error(
        sabrConfig
          ? 'This client only offers a SABR stream, which mpv cannot play'
          : 'No playable audio URL in the stream manifest',
      );
    }
    this.lastStream = stream;

    this.failPending(new DOMException('Superseded by a newer track', 'AbortError'));
    this.loaded = false;
    // audio_load unpauses. mpv only reports pause when it changes, so assume it here.
    this.paused = false;
    this.currentTime = startTime;
    this.setState('loading');

    const loadedPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = null;
        reject(new Error('mpv did not open the stream in time'));
      }, LOAD_TIMEOUT_MS);
      this.pending = { resolve, reject, timer };
    });

    await invoke('audio_load', {
      url: stream.url,
      start: startTime,
      userAgent: userAgentForStream(stream.url) ?? null,
    });
    await loadedPromise;
  }

  async play(): Promise<void> {
    await invoke('audio_play');
  }

  async pause(): Promise<void> {
    await invoke('audio_pause');
  }

  async seek(time: number): Promise<void> {
    this.currentTime = Math.max(0, time);
    if (!this.loaded) return;
    await invoke('audio_seek', { seconds: this.currentTime });
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    invoke('audio_set_volume', { volume: this.volume }).catch(() => {});
  }

  getVolume(): number {
    return this.volume;
  }

  setPlaybackRate(rate: number): void {
    this.rate = rate;
    invoke('audio_set_speed', { rate }).catch(() => {});
    this.emit('rateChange', rate);
  }

  getPlaybackRate(): number {
    return this.rate;
  }

  setEqualizer(enabled: boolean, bands: number[]): void {
    invoke('audio_set_equalizer', { enabled, bands }).catch((err) => {
      console.warn('[mpvDriver] setEqualizer failed:', err);
    });
  }

  setLoudnorm(enabled: boolean): void {
    invoke('audio_set_loudnorm', { enabled }).catch((err) => {
      console.warn('[mpvDriver] setLoudnorm failed:', err);
    });
  }

  setGapless(enabled: boolean): void {
    invoke('audio_set_gapless', { enabled }).catch((err) => {
      console.warn('[mpvDriver] setGapless failed:', err);
    });
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  getDuration(): number {
    return this.duration;
  }

  getStreamDiagnostics(): {
    codec: string;
    activeItag: number;
    bitrate: number;
    sampleRate: number;
    activeClient: string;
    pipeline: string;
  } {
    const itag = this.lastStream?.itag ?? 251;
    const isOpus = this.lastStream?.codecs?.includes('opus') || itag === 251;
    return {
      codec: isOpus ? `Opus (itag ${itag})` : `AAC (itag ${itag})`,
      activeItag: itag,
      bitrate: this.lastStream?.bandwidth || (isOpus ? 160000 : 128000),
      sampleRate: isOpus ? 48000 : 44100,
      activeClient: 'VISIONOS',
      pipeline: 'Direct Native (libmpv)',
    };
  }

  isPaused(): boolean {
    return this.paused;
  }

  getState(): AudioPlaybackState {
    return this.state;
  }

  hasLoadedStream(): boolean {
    return this.loaded;
  }

  on<E extends keyof AudioDriverEvents>(event: E, listener: AudioDriverEvents[E]): () => void {
    this.listeners[event].add(listener);
    return () => this.off(event, listener);
  }

  off<E extends keyof AudioDriverEvents>(event: E, listener: AudioDriverEvents[E]): void {
    this.listeners[event].delete(listener);
  }

  private emit<E extends keyof AudioDriverEvents>(event: E, ...args: Parameters<AudioDriverEvents[E]>): void {
    for (const listener of this.listeners[event]) {
      (listener as (...a: Parameters<AudioDriverEvents[E]>) => void)(...args);
    }
  }

  private setState(state: AudioPlaybackState): void {
    if (this.state === state) return;
    this.state = state;
    this.emit('stateChange', state);
  }

  private failPending(error: Error): boolean {
    if (!this.pending) return false;
    clearTimeout(this.pending.timer);
    this.pending.reject(error);
    this.pending = null;
    return true;
  }

  private handle(event: AudioEvent): void {
    switch (event.kind) {
      case 'loaded':
        this.loaded = true;
        this.setState(this.paused ? 'paused' : 'playing');
        if (this.pending) {
          clearTimeout(this.pending.timer);
          this.pending.resolve();
          this.pending = null;
        }
        break;
      case 'position':
        this.currentTime = event.seconds;
        this.emit('timeUpdate', event.seconds);
        break;
      case 'duration':
        this.duration = event.seconds;
        this.emit('durationChange', event.seconds);
        break;
      case 'paused':
        this.paused = event.paused;
        if (this.loaded) this.setState(event.paused ? 'paused' : 'playing');
        break;
      case 'buffering':
        if (this.loaded) this.setState(event.buffering ? 'loading' : this.paused ? 'paused' : 'playing');
        break;
      case 'ended':
        this.loaded = false;
        this.emit('ended');
        break;
      case 'failed': {
        const error = new Error(`mpv: ${event.message}`);
        if (this.failPending(error)) break;
        this.loaded = false;
        this.setState('error');
        this.emit('error', error);
        break;
      }
    }
  }
}
