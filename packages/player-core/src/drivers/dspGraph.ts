import {
  EQ_FREQUENCIES,
  computeReplayGainFactor,
  equalPowerGains,
  getBiquadFilterType,
  normalizeEqBands,
} from './dspPresets';

const attachedSources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
const attachedContexts = new WeakMap<HTMLMediaElement, AudioContext>();

export interface DspStateSnapshot {
  eqEnabled: boolean;
  eqBands: number[];
  loudnessNormalization: boolean;
  replayGainFactor: number;
  crossfadeGain: number;
}

export class WebAudioDspGraph {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private replayGainNode: GainNode | null = null;
  private crossfadeGainNode: GainNode | null = null;

  private eqEnabled = true;
  private eqBands: number[] = EQ_FREQUENCIES.map(() => 0);
  private loudnessNormalization = true;
  private currentLoudnessDb: number | null = null;
  private replayGainFactor = 1.0;
  private crossfadeGain = 1.0;

  attachMediaElement(element: HTMLMediaElement | null | undefined): boolean {
    if (!element || typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const existingCtx = attachedContexts.get(element);
      const existingSource = attachedSources.get(element);

      if (existingCtx && existingSource) {
        if (this.source === existingSource && this.ctx === existingCtx) {
          return true;
        }
        this.ctx = existingCtx;
        this.source = existingSource;
      } else {
        this.ctx = existingCtx ?? new AudioCtx();
        this.source = this.ctx.createMediaElementSource(element);
        attachedContexts.set(element, this.ctx);
        attachedSources.set(element, this.source);
      }

      this.buildNodes();
      this.syncAll();
      return true;
    } catch {
      return false;
    }
  }

  private buildNodes(): void {
    if (!this.ctx || !this.source) return;

    this.filters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = getBiquadFilterType(idx);
      filter.frequency.value = freq;
      filter.Q.value = 1.4;
      filter.gain.value = 0;
      return filter;
    });

    this.replayGainNode = this.ctx.createGain();
    this.crossfadeGainNode = this.ctx.createGain();

    let prev: AudioNode = this.source;
    for (const filter of this.filters) {
      prev.connect(filter);
      prev = filter;
    }
    prev.connect(this.replayGainNode);
    this.replayGainNode.connect(this.crossfadeGainNode);
    this.crossfadeGainNode.connect(this.ctx.destination);
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
  }

  setEqEnabled(enabled: boolean): void {
    this.eqEnabled = enabled;
    this.syncEq();
  }

  setEqBands(bands: readonly number[]): void {
    this.eqBands = normalizeEqBands(bands);
    this.syncEq();
  }

  setLoudnessNormalization(enabled: boolean): void {
    this.loudnessNormalization = enabled;
    this.replayGainFactor = computeReplayGainFactor(this.currentLoudnessDb, enabled);
    this.syncReplayGain();
  }

  setTrackLoudnessDb(loudnessDb?: number | null): void {
    this.currentLoudnessDb = loudnessDb ?? null;
    this.replayGainFactor = computeReplayGainFactor(
      this.currentLoudnessDb,
      this.loudnessNormalization
    );
    this.syncReplayGain();
  }

  setCrossfadeGain(gain: number): void {
    this.crossfadeGain = Math.max(0, Math.min(1, gain));
    if (this.crossfadeGainNode && this.ctx) {
      this.crossfadeGainNode.gain.cancelScheduledValues(this.ctx.currentTime);
      this.crossfadeGainNode.gain.setValueAtTime(this.crossfadeGain, this.ctx.currentTime);
    }
  }

  scheduleEqualPowerFade(direction: 'in' | 'out', durationSec: number): void {
    if (!this.crossfadeGainNode || !this.ctx) return;
    const dur = Math.max(0.05, durationSec);
    const steps = 16;
    const curve = new Float32Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      const { fadeIn, fadeOut } = equalPowerGains(i / steps);
      curve[i] = direction === 'in' ? fadeIn : fadeOut;
    }
    const now = this.ctx.currentTime;
    this.crossfadeGainNode.gain.cancelScheduledValues(now);
    this.crossfadeGainNode.gain.setValueCurveAtTime(curve, now, dur);
    this.crossfadeGain = direction === 'in' ? 1 : 0;
  }

  getSnapshot(): DspStateSnapshot {
    return {
      eqEnabled: this.eqEnabled,
      eqBands: [...this.eqBands],
      loudnessNormalization: this.loudnessNormalization,
      replayGainFactor: this.replayGainFactor,
      crossfadeGain: this.crossfadeGain,
    };
  }

  private syncAll(): void {
    this.syncEq();
    this.syncReplayGain();
    this.setCrossfadeGain(this.crossfadeGain);
  }

  private syncEq(): void {
    const now = this.ctx?.currentTime ?? 0;
    this.filters.forEach((filter, idx) => {
      const target = this.eqEnabled ? (this.eqBands[idx] ?? 0) : 0;
      filter.gain.setTargetAtTime(target, now, 0.015);
    });
  }

  private syncReplayGain(): void {
    if (this.replayGainNode && this.ctx) {
      this.replayGainNode.gain.setTargetAtTime(this.replayGainFactor, this.ctx.currentTime, 0.02);
    }
  }
}
