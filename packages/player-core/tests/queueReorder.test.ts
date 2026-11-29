import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueueManager } from '../src/engine/queueManager';
import type { Track } from '../src/types';

const mkTrack = (id: string): Track => ({
  id,
  videoId: id,
  title: `Track ${id}`,
  artist: 'Artist',
  duration: 180,
  thumbnail: '',
});

describe('QueueManager.moveQueueItem (#99)', () => {
  it('reorders upcoming tracks after currentIndex without shifting currentIndex', () => {
    const qm = new QueueManager();
    qm.setQueue([mkTrack('a'), mkTrack('b'), mkTrack('c'), mkTrack('d')], 0);
    const res = qm.moveQueueItem(3, 1);
    assert.equal(res.moved, true);
    assert.equal(res.currentIndex, 0);
    assert.deepEqual(qm.getQueue().map((t) => t.id), ['a', 'd', 'b', 'c']);
  });

  it('updates currentIndex when moving across currentIndex or moving currentIndex itself', () => {
    const qm = new QueueManager();
    qm.setQueue([mkTrack('a'), mkTrack('b'), mkTrack('c'), mkTrack('d')], 1);

    // Move item from after currentIndex to before currentIndex
    const r1 = qm.moveQueueItem(3, 0);
    assert.equal(r1.currentIndex, 2);
    assert.equal(qm.getCurrentTrack()?.id, 'b');

    // Move item from before currentIndex to after currentIndex
    const r2 = qm.moveQueueItem(0, 3);
    assert.equal(r2.currentIndex, 1);
    assert.equal(qm.getCurrentTrack()?.id, 'b');

    // Move currentIndex itself
    const r3 = qm.moveQueueItem(1, 2);
    assert.equal(r3.currentIndex, 2);
    assert.equal(qm.getCurrentTrack()?.id, 'b');
  });

  it('no-ops on invalid indices or same index', () => {
    const qm = new QueueManager();
    qm.setQueue([mkTrack('a'), mkTrack('b')], 0);
    assert.equal(qm.moveQueueItem(-1, 1).moved, false);
    assert.equal(qm.moveQueueItem(0, 0).moved, false);
    assert.equal(qm.moveQueueItem(0, 5).moved, false);
  });
});
