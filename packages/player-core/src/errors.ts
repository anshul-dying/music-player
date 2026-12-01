import { AppError, type AppErrorOptions } from '@mp/observability';

export const PlayerErrorCode = {
  STREAM_EXPIRED: 'STREAM_EXPIRED',
  NETWORK_ERROR: 'NETWORK_ERROR',
  DECODE_ERROR: 'DECODE_ERROR',
  UNSUPPORTED_SOURCE: 'UNSUPPORTED_SOURCE',
} as const;

export type PlayerErrorCode = (typeof PlayerErrorCode)[keyof typeof PlayerErrorCode];

const PLAYER_ERROR_STATUS: Record<PlayerErrorCode, number> = {
  [PlayerErrorCode.STREAM_EXPIRED]: 410,
  [PlayerErrorCode.NETWORK_ERROR]: 502,
  [PlayerErrorCode.DECODE_ERROR]: 422,
  [PlayerErrorCode.UNSUPPORTED_SOURCE]: 415,
};

export interface PlayerErrorOptions extends Omit<AppErrorOptions, 'code'> {
  code: PlayerErrorCode;
}

/** Structured playback error extending AppError with player-specific error codes. */
export class PlayerError extends AppError {
  declare readonly code: PlayerErrorCode;

  constructor(message: string, options: PlayerErrorOptions) {
    super(message, {
      ...options,
      code: options.code,
      statusCode: options.statusCode ?? PLAYER_ERROR_STATUS[options.code],
      isOperational: options.isOperational ?? true,
    });
  }
}

export function isPlayerError(err: unknown): err is PlayerError {
  return err instanceof PlayerError;
}

/** Classifies any thrown/emitted playback error into a structured PlayerError. */
export function toPlayerError(
  err: unknown,
  fallbackCode: PlayerErrorCode = PlayerErrorCode.NETWORK_ERROR,
): PlayerError {
  if (err instanceof PlayerError) return err;

  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Playback error';
  const lower = message.toLowerCase();

  let code: PlayerErrorCode = fallbackCode;
  if (
    lower.includes('403') ||
    lower.includes('410') ||
    lower.includes('expired') ||
    lower.includes('stall')
  ) {
    code = PlayerErrorCode.STREAM_EXPIRED;
  } else if (
    lower.includes('decode') ||
    lower.includes('media_err_decode') ||
    lower.includes('codec')
  ) {
    code = PlayerErrorCode.DECODE_ERROR;
  } else if (
    lower.includes('unsupported') ||
    lower.includes('unplayable') ||
    lower.includes('no audio formats') ||
    lower.includes('not initialized')
  ) {
    code = PlayerErrorCode.UNSUPPORTED_SOURCE;
  } else if (
    lower.includes('network') ||
    lower.includes('http ') ||
    lower.includes('fetch') ||
    lower.includes('timeout') ||
    lower.includes('timed out')
  ) {
    code = PlayerErrorCode.NETWORK_ERROR;
  }

  return new PlayerError(message, { code, cause: err });
}
