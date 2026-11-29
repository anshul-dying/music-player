import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EQ_FREQUENCIES,
  EQ_PRESETS,
  REPLAY_GAIN_MAX_LINEAR,
  REPLAY_GAIN_MIN_LINEAR,
  WebAudioDspGraph,
  clampEqGainDb,
  computeReplayGainFactor,
  equalPowerGains,
  getBiquadFilterType,
  normalizeEqBands,
  PlayerEngine,
} from '../src/index';

describe('DSP: Equalizer, ReplayGain & Crossfade', () => {
  it('defines 10 EQ bands (32Hz–16kHz) with proper filter types and presets', () => {
    assert.equal(EQ_FREQUENCIES.length, 10);
    assert.equal(EQ_FREQUENCIES[0], 32);
    assert.equal(EQ_FREQUENCIES[9], 16000);
    assert.equal(getBiquadFilterType(0), 'lowshelf');
    assert.equal(getBiquadFilterType(4), 'peaking');
    assert.equal(getBiquadFilterType(9), 'highshelf');

    assert.equal(clampEqGainDb(24), 12);
    assert.equal(clampEqGainDb(-24), -12);
    assert.equal(clampEqGainDb(Number.NaN), 0);

    for (const preset of Object.values(EQ_PRESETS)) {
      assert.equal(preset.length, 10);
    }
    const normalized = normalizeEqBands([15, -15, 3]);
    assert.equal(normalized.length, 10);
    assert.equal(normalized[0], 12);
    assert.equal(normalized[1], -12);
    assert.equal(normalized[2], 3);
    assert.equal(normalized[9], 0);
  });

  it('computes peak-safe ReplayGain linear factor from loudnessDb', () => {
    assert.equal(computeReplayGainFactor(0, true), 1);
    assert.equal(computeReplayGainFactor(null, true), 1);
    assert.equal(computeReplayGainFactor(undefined, true), 1);
    assert.equal(computeReplayGainFactor(-6, false), 1);

    const attenuated = computeReplayGainFactor(6, true);
    assert.ok(attenuated > 0.49 && attenuated < 0.51);

    const boosted = computeReplayGainFactor(-6, true);
    assert.ok(boosted > 1.99 && boosted <= REPLAY_GAIN_MAX_LINEAR);

    assert.equal(computeReplayGainFactor(-30, true), REPLAY_GAIN_MAX_LINEAR);
    assert.equal(computeReplayGainFactor(30, true), REPLAY_GAIN_MIN_LINEAR);
  });

  it('computes equal-power crossfade gains with constant power sum', () => {
    const start = equalPowerGains(0);
    assert.equal(start.fadeOut, 1);
    assert.equal(start.fadeIn, 0);

    const mid = equalPowerGains(0.5);
    const powerSum = mid.fadeOut ** 2 + mid.fadeIn ** 2;
    assert.ok(Math.abs(powerSum - 1) < 1e-9);

    const end = equalPowerGains(1);
    assert.ok(Math.abs(end.fadeOut) < 1e-9);
    assert.equal(end.fadeIn, 1);
  });

  it('tracks DSP graph state and PlayerEngine crossfade clamping', () => {
    const graph = new WebAudioDspGraph();
    graph.setEqBands([...EQ_PRESETS['Bass Boost']]);
    graph.setEqEnabled(false);
    graph.setTrackLoudnessDb(6);
    graph.setLoudnessNormalization(true);
    const snap = graph.getSnapshot();
    assert.equal(snap.eqEnabled, false);
    assert.equal(snap.eqBands[0], 6);
    assert.ok(snap.replayGainFactor < 0.55);

    const engine = new PlayerEngine();
    engine.setCrossfadeSeconds(15);
    assert.equal(engine.getCrossfadeSeconds(), 12);
    engine.setCrossfadeSeconds(-3);
    assert.equal(engine.getCrossfadeSeconds(), 0);
    engine.setCrossfadeSeconds(6);
    assert.equal(engine.getCrossfadeSeconds(), 6);
  });
});
