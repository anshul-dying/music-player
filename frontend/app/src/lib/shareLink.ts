export interface ShareToastFn {
  (opts: { title: string; description?: string; variant?: 'default' | 'success' | 'error' }): void;
}

export function buildSongShareUrl(origin: string, videoId: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/?v=${encodeURIComponent(videoId)}`;
}

export function buildPlaylistShareUrl(origin: string, playlistId: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/playlist/${encodeURIComponent(playlistId)}`;
}

export function buildAlbumShareUrl(origin: string, albumId: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/album/${encodeURIComponent(albumId)}`;
}

export function buildYouTubePlaylistShareUrl(ytPlaylistId: string): string {
  const listId = ytPlaylistId.startsWith('VL') ? ytPlaylistId.slice(2) : ytPlaylistId;
  return `https://music.youtube.com/playlist?list=${encodeURIComponent(listId)}`;
}

export interface ShareOrCopyOptions {
  url: string;
  title?: string;
  text?: string;
  toast?: ShareToastFn;
}

/**
 * Shares a deep link using the Web Share API when available, falling back
 * to copying the URL to the clipboard with toast confirmation.
 */
export async function shareOrCopyLink({
  url,
  title,
  text,
  toast,
}: ShareOrCopyOptions): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
      // Fall through to clipboard copy if Web Share fails
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      toast?.({
        title: 'Link copied to clipboard',
        description: title ? `Share "${title}"` : url,
        variant: 'success',
      });
      return 'copied';
    } catch {
      // Fall through to error toast
    }
  }

  toast?.({
    title: 'Unable to copy link',
    description: url,
    variant: 'error',
  });
  return 'failed';
}

export function shareYouTubePlaylist(opts: {
  ytPlaylistId?: string;
  title?: string;
  toast?: ShareToastFn;
}): void {
  if (opts.ytPlaylistId) {
    void shareOrCopyLink({
      url: buildYouTubePlaylistShareUrl(opts.ytPlaylistId),
      title: opts.title,
      toast: opts.toast,
    });
    return;
  }
  opts.toast?.({
    title: 'Share from YouTube',
    description: 'YouTube playlists must be shared directly from YouTube.',
    variant: 'default',
  });
}
