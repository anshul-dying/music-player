import type { Track } from '@mp/player-core/native';
import { audioDriver, engine } from '../lib/engine';
import { isSongTwin, mergeTwin, searchQueryFor } from '../lib/songTwin';

/** The engine wraps every failure to start a track in this prefix. */
const START_FAILURE = '[PlayerEngine] Failed to play track';
/** Stop skipping after this many songs in a row fail, so a dead network can't loop. */
const MAX_SKIPS_IN_A_ROW = 3;

/** A blocked videoId and the upload that plays in its place, or null when it has none. */
const twins = new Map<string, Track | null>();
/** Uploads already playing in place of another. If one fails too, give up instead of searching again. */
const standIns = new Set<string>();
let skipsInARow = 0;

async function findTwin(track: Track): Promise<Track | null> {
  const { songs } = await engine.searchCategorized(searchQueryFor(track));
  return songs.find((candidate) => isSongTwin(track, candidate)) ?? null;
}

/** Swaps the failed song for its other upload. Returns false when there is none. */
async function playTwin(track: Track): Promise<boolean> {
  if (standIns.has(track.videoId)) return false;
  let twin = twins.get(track.videoId);
  if (twin === undefined) {
    try {
      twin = await findTwin(track);
      twins.set(track.videoId, twin);
    } catch {
      twin = null; // A failed search is not remembered, so the next try searches again.
    }
  }
  // The user moved on while we searched: nothing left to fix or report.
  if (engine.getCurrentTrack()?.videoId !== track.videoId) return true;
  if (!twin) return false;
  standIns.add(twin.videoId);
  const queue = [...engine.getQueue()];
  const index = engine.getCurrentIndex();
  queue[index] = mergeTwin(track, twin);
  engine.setQueue(queue, index, true);
  return true;
}

/**
 * When a song can't start, tries its other upload, then skips to the next song.
 * `report` gets a message for the user each time a song is given up on.
 */
export function bindPlaybackRecovery(report: (message: string) => void): void {
  engine.on('stateChange', (state) => {
    if (state === 'playing') skipsInARow = 0;
  });

  engine.on('error', async (error: Error) => {
    const track = engine.getCurrentTrack();
    if (!track || !error.message.startsWith(START_FAILURE)) {
      report(error.message);
      return;
    }
    console.warn(error.message);
    await audioDriver.stop();
    if (await playTwin(track)) return;

    report(`YouTube won't stream "${track.title}" to this app.`);
    const hasNext = engine.getCurrentIndex() < engine.getQueue().length - 1;
    if (hasNext && skipsInARow < MAX_SKIPS_IN_A_ROW) {
      skipsInARow += 1;
      engine.next().catch(() => {});
    }
  });
}
