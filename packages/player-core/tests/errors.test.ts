import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '@mp/observability';
import { PlayerError, PlayerErrorCode, isPlayerError, toPlayerError } from '../src/errors';

describe('PlayerError', () => {
  it('extends AppError with player error codes', () => {
    const err = new PlayerError('Stream expired', { code: PlayerErrorCode.STREAM_EXPIRED });
    assert.ok(err instanceof AppError);
    assert.ok(isPlayerError(err));
    assert.equal(err.code, 'STREAM_EXPIRED');
    assert.equal(err.statusCode, 410);
    assert.equal(err.isOperational, true);
  });

  it('classifies raw errors into structured PlayerError codes', () => {
    assert.equal(toPlayerError(new Error('HTTP 403 forbidden')).code, PlayerErrorCode.STREAM_EXPIRED);
    assert.equal(toPlayerError(new Error('Failed to decode audio codec')).code, PlayerErrorCode.DECODE_ERROR);
    assert.equal(toPlayerError(new Error('No audio formats found, unsupported')).code, PlayerErrorCode.UNSUPPORTED_SOURCE);
    assert.equal(toPlayerError(new Error('Network request timed out')).code, PlayerErrorCode.NETWORK_ERROR);
  });
});
