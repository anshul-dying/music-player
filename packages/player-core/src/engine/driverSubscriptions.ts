import { AudioDriver } from '../drivers/audio';
import { InnerTubeClient } from '../innertube/client';
import { NetworkAdapter } from '../adapters/network';
import {
  invalidateStreamCache,
  isStreamCached,
  prefetchAudioWarmup,
  prefetchStream,
  VerdictCache,
} from '../walk/clientWalk';
import { InnerTubeClientName, PlaybackState } from '../types';
import { fetchSponsorBlockSegments, findSponsorSkipTarget, type SponsorSegment } from '../innertube/audioFirst';
import { QueueManager } from './queueManager';

export interface DriverCoordinatorDeps {
  audioDriver: AudioDriver;
  innerTube: InnerTubeClient;
  verdictCache: VerdictCache;
  networkAdapter: NetworkAdapter;
  queueManager: QueueManager;
  onStateChange: (state: PlaybackState) => void;
  onTimeUpdate: (time: number) => void;
  onRateChange: (rate: number) => void;
  onDurationChange: (duration: number) => void;
  onEnded: () => void;
  onError: (err: Error) => void;
  getActiveClient: () => InnerTubeClientName | null;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlaybackRate: () => number;
  getCrossfadeSeconds?: () => number;
  getSponsorBlockEnabled?: () => boolean;
  onCrossfadeOut?: (durationSec: number) => void;
  play: (index?: number, startTime?: number) => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  next: () => Promise<void>;
}

export function attachDriverCoordinator(deps: DriverCoordinatorDeps): {
  resetPrefetch: () => void;
  resetRecovery: () => void;
} {
  let prefetchedTrackId: string | null = null;
  let crossfadedTrackId: string | null = null;
  let sponsorTrackId: string | null = null;
  let sponsorSegments: SponsorSegment[] = [];
  const skippedSegments = new Set<string>();
  let errorRecoveryAttempts = 0;
  const MAX_RECOVERY_ATTEMPTS = 3;

  const { audioDriver, innerTube, verdictCache, networkAdapter, queueManager } = deps;

  audioDriver.on('stateChange', (state) => deps.onStateChange(state));

  audioDriver.on('timeUpdate', (time) => {
    deps.onTimeUpdate(time);
    const duration = deps.getDuration();
    const cfSec = Math.max(0, Math.min(12, deps.getCrossfadeSeconds?.() ?? 0));
    const prefetchLead = Math.max(10, cfSec + 4);
    const currentTrack = queueManager.getCurrentTrack();

    if (duration > 0 && time >= duration - prefetchLead) {
      const nextTrack = queueManager.getNextUpcomingTrack();
      if (nextTrack?.videoId && prefetchedTrackId !== nextTrack.videoId && !isStreamCached(nextTrack.videoId)) {
        prefetchedTrackId = nextTrack.videoId;
        prefetchStream(nextTrack.videoId, innerTube, verdictCache);
        prefetchAudioWarmup(nextTrack, networkAdapter, verdictCache).catch(() => {});
      }
    }

    if (
      cfSec > 0 &&
      duration > cfSec + 2 &&
      time >= duration - cfSec &&
      queueManager.hasNext() &&
      currentTrack?.videoId &&
      crossfadedTrackId !== currentTrack.videoId
    ) {
      crossfadedTrackId = currentTrack.videoId;
      deps.onCrossfadeOut?.(Math.max(0.2, duration - time));
    }

    if (deps.getSponsorBlockEnabled?.() && currentTrack?.videoId) {
      if (sponsorTrackId !== currentTrack.videoId) {
        sponsorTrackId = currentTrack.videoId;
        sponsorSegments = [];
        skippedSegments.clear();
        fetchSponsorBlockSegments(currentTrack.videoId)
          .then((segs) => {
            if (sponsorTrackId === currentTrack.videoId) sponsorSegments = segs;
          })
          .catch(() => {});
      } else if (sponsorSegments.length > 0) {
        const target = findSponsorSkipTarget(sponsorSegments, time);
        if (target !== null) {
          const seg = sponsorSegments.find((s) => Math.abs(s.end - target) < 0.01);
          if (seg && !skippedSegments.has(seg.uuid)) {
            skippedSegments.add(seg.uuid);
            deps.seek(target).catch(() => {});
          }
        }
      }
    }
  });

  if (typeof (audioDriver as any).on === 'function') {
    audioDriver.on('rateChange', (rate: number) => {
      if (typeof rate === 'number' && deps.getPlaybackRate() !== rate) {
        deps.onRateChange(rate);
      }
    });
  }

  audioDriver.on('durationChange', (dur) => deps.onDurationChange(dur));

  audioDriver.on('ended', () => {
    deps.onEnded();
    if (queueManager.getRepeatMode() === 'one') {
      deps.seek(0).then(() => deps.play()).catch(deps.onError);
    } else if (queueManager.hasNext()) {
      deps.next().catch(deps.onError);
    } else if (queueManager.getRepeatMode() === 'all' && queueManager.getLength() > 0) {
      deps.play(0).catch(deps.onError);
    } else {
      deps.onStateChange('ended');
    }
  });

  audioDriver.on('error', (err) => {
    const currentTrack = queueManager.getCurrentTrack();
    const resumeTime = Math.max(0, deps.getCurrentTime());
    const activeClient = deps.getActiveClient();

    if (activeClient) {
      verdictCache.bench(activeClient, `mid-stream chunk stall/403: ${err.message}`);
    }
    if (currentTrack?.videoId) invalidateStreamCache(currentTrack.videoId);

    if (currentTrack?.videoId && errorRecoveryAttempts < MAX_RECOVERY_ATTEMPTS) {
      errorRecoveryAttempts++;
      deps.onStateChange('buffering');
      deps.play(undefined, resumeTime).catch((recErr) => {
        deps.onStateChange('error');
        deps.onError(recErr || err);
      });
      return;
    }

    deps.onStateChange('error');
    deps.onError(err);
  });

  return {
    resetPrefetch: () => {
      prefetchedTrackId = null;
      crossfadedTrackId = null;
    },
    resetRecovery: () => { errorRecoveryAttempts = 0; },
  };
}
