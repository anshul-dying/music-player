import type { InnerTubeClientName } from '../types';
import type { NetworkAdapter } from '../adapters/network';
import { INNERTUBE_CONTEXTS, INNERTUBE_PUBLIC_KEY } from './contexts';

export interface SearchSuggestion {
  text: string;
  query: string;
  type: 'query' | 'entity';
  subtitle?: string;
  thumbnail?: string;
  route?: string;
  videoId?: string;
}

function joinRuns(runs: Array<{ text?: string }> | undefined): string {
  if (!Array.isArray(runs)) return '';
  return runs.map((r) => r?.text ?? '').join('').trim();
}

function resolveEntityTarget(nav: any): { route?: string; videoId?: string; query?: string } {
  if (!nav) return {};
  if (nav.watchEndpoint?.videoId) {
    return { videoId: nav.watchEndpoint.videoId };
  }
  if (nav.searchEndpoint?.query) {
    return { query: nav.searchEndpoint.query };
  }
  const browseId: string | undefined = nav.browseEndpoint?.browseId;
  if (!browseId) return {};
  if (browseId.startsWith('UC') || browseId.startsWith('FEmusic_library_corpus')) {
    return { route: `/artist/${encodeURIComponent(browseId)}` };
  }
  if (browseId.startsWith('MPRE') || browseId.startsWith('OLAK')) {
    return { route: `/album/${encodeURIComponent(browseId)}` };
  }
  if (browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('RD')) {
    return { route: `/playlist/${encodeURIComponent(browseId)}` };
  }
  return {};
}

export function parseSearchSuggestions(data: any): SearchSuggestion[] {
  const sections: any[] = Array.isArray(data?.contents) ? data.contents : [];
  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const section of sections) {
    const items: any[] = section?.searchSuggestionsSectionRenderer?.contents ?? [];
    for (const item of items) {
      const ssr = item?.searchSuggestionRenderer;
      if (ssr) {
        const text = joinRuns(ssr.suggestion?.runs) || ssr.navigationEndpoint?.searchEndpoint?.query || '';
        const query = ssr.navigationEndpoint?.searchEndpoint?.query || text;
        if (text && !seen.has(`q:${query.toLowerCase()}`)) {
          seen.add(`q:${query.toLowerCase()}`);
          results.push({ text, query, type: 'query' });
        }
        continue;
      }

      const mli = item?.musicResponsiveListItemRenderer;
      if (mli) {
        const cols: any[] = mli.flexColumns ?? [];
        const title = joinRuns(cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);
        const subtitle = joinRuns(cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);
        const thumbs: any[] = mli.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];
        const thumbnail = thumbs[thumbs.length - 1]?.url;
        const target = resolveEntityTarget(mli.navigationEndpoint);
        if (title) {
          results.push({
            text: title,
            query: target.query || title,
            type: 'entity',
            subtitle: subtitle || undefined,
            thumbnail: thumbnail || undefined,
            route: target.route,
            videoId: target.videoId,
          });
        }
      }
    }
  }

  return results;
}

export async function fetchSearchSuggestions(
  network: NetworkAdapter,
  baseUrl: string,
  input: string,
  clientName: InnerTubeClientName = 'WEB_REMIX'
): Promise<SearchSuggestion[]> {
  const trimmed = input.trim();
  if (!trimmed) return [];
  const context = INNERTUBE_CONTEXTS[clientName];
  const endpoint = `${baseUrl}/youtubei/v1/music/get_search_suggestions?key=${INNERTUBE_PUBLIC_KEY}&prettyPrint=false`;
  const resp = await network.postJson<any>(
    endpoint,
    { context, input: trimmed },
    {
      'Content-Type': 'text/plain',
      'X-YouTube-Client-Name': context.client.clientName,
      'X-YouTube-Client-Version': context.client.clientVersion,
    }
  );
  return parseSearchSuggestions(resp);
}
