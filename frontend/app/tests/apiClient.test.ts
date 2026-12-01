import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiRequestError, parseApiError } from '../src/lib/apiClient';

describe('apiClient', () => {
  it('parses ErrorEnvelope and captures x-request-id', async () => {
    const res = new Response(
      JSON.stringify({
        statusCode: 400,
        error: 'Bad Request',
        code: 'VALIDATION_ERROR',
        message: 'Invalid playlist name',
        requestId: 'req_from_body',
        issues: [{ path: 'name', message: 'Required' }],
      }),
      {
        status: 400,
        headers: {
          'content-type': 'application/json',
          'x-request-id': 'req_from_header',
        },
      },
    );

    const err = await parseApiError(res);
    assert.ok(err instanceof ApiRequestError);
    assert.equal(err.statusCode, 400);
    assert.equal(err.code, 'VALIDATION_ERROR');
    assert.equal(err.message, 'Invalid playlist name');
    assert.equal(err.requestId, 'req_from_body');
    assert.equal(err.isOperational, true);
    assert.equal(err.issues?.length, 1);
  });

  it('falls back to header x-request-id when body is not JSON', async () => {
    const res = new Response('Bad Gateway', {
      status: 502,
      statusText: 'Bad Gateway',
      headers: { 'x-request-id': 'req_hdr_502' },
    });

    const err = await parseApiError(res, 'req_fallback');
    assert.equal(err.statusCode, 502);
    assert.equal(err.requestId, 'req_hdr_502');
    assert.equal(err.isOperational, false);
  });
});
