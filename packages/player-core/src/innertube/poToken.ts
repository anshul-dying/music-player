import { BotGuardClient, getChallenge } from 'bgutils-js/botguard';
import { WebPoMinter } from 'bgutils-js/webpo';
import { buildURL, getHeaders } from 'bgutils-js/utils';
import type { IBotguardClientSideBgChallenge, IntegrityTokenData, WebPoSignalOutput } from 'bgutils-js/shared-types';
import { getCachedSignatureTimestamp } from './signatureCipher';

const WEB_PO_REQUEST_KEY = 'O43z0dpjhgX20SCx4KAo';

interface CachedMinter {
  minter: WebPoMinter;
  expiresAt: number;
}

let cachedMinter: CachedMinter | null = null;
let inFlightMinter: Promise<WebPoMinter | null> | null = null;

function isBrowserDom(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

async function loadInterpreterScript(challenge: IBotguardClientSideBgChallenge): Promise<void> {
  if (challenge.globalName && (globalThis as Record<string, unknown>)[challenge.globalName]) {
    return;
  }

  const inlineCode = challenge.interpreterJavascript?.privateDoNotAccessOrElseSafeScriptWrappedValue;
  if (inlineCode) {
    const script = document.createElement('script');
    script.textContent = inlineCode;
    document.head.appendChild(script);
    return;
  }

  const scriptUrl = challenge.interpreterUrl?.privateDoNotAccessOrElseTrustedResourceUrlWrappedValue;
  if (!scriptUrl) {
    throw new Error('BotGuard challenge missing interpreter script');
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load BotGuard interpreter script'));
    document.head.appendChild(script);
  });
}

async function createMinter(fetchFn: typeof fetch): Promise<WebPoMinter | null> {
  const challenge = await getChallenge({
    requestKey: WEB_PO_REQUEST_KEY,
    fetchFunction: fetchFn,
  });

  if (!challenge.program || !challenge.globalName) {
    return null;
  }

  await loadInterpreterScript(challenge);

  const botguard = await BotGuardClient.create({
    globalObject: globalThis,
    globalName: challenge.globalName,
    program: challenge.program,
  });

  const webPoSignalOutput: WebPoSignalOutput = [];
  const bgResponse = await botguard.snapshot({ webPoSignalOutput });

  const itRes = await fetchFn(buildURL('GenerateIT'), {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify([WEB_PO_REQUEST_KEY, bgResponse]),
  });
  if (!itRes.ok) {
    throw new Error(`WAA GenerateIT failed: ${itRes.status}`);
  }

  const [integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken] =
    (await itRes.json()) as [string, number, number, string];

  const integrityData: IntegrityTokenData = {
    integrityToken,
    estimatedTtlSecs,
    mintRefreshThreshold,
    websafeFallbackToken,
  };

  const minter = await WebPoMinter.create(integrityData, webPoSignalOutput);
  const ttlMs = Math.max(60, (estimatedTtlSecs || 3600) - 60) * 1000;
  cachedMinter = { minter, expiresAt: Date.now() + ttlMs };
  return minter;
}

async function getOrCreateMinter(fetchFn: typeof fetch): Promise<WebPoMinter | null> {
  if (cachedMinter && Date.now() < cachedMinter.expiresAt) {
    return cachedMinter.minter;
  }
  if (!inFlightMinter) {
    inFlightMinter = createMinter(fetchFn)
      .catch(() => null)
      .finally(() => {
        inFlightMinter = null;
      });
  }
  return inFlightMinter;
}

/**
 * Mints a YouTube Web Proof-of-Origin (PO) token in browser environments using BotGuard.
 * Returns null safely in non-browser contexts or if BotGuard initialization fails.
 */
export async function mintPoToken(
  contentBinding: string,
  options: { fetchFn?: typeof fetch } = {}
): Promise<string | null> {
  if (!contentBinding || !isBrowserDom()) {
    return null;
  }
  try {
    const minter = await getOrCreateMinter(options.fetchFn ?? fetch);
    if (!minter) return null;
    return await minter.mintAsWebsafeString(contentBinding);
  } catch {
    return null;
  }
}

export function resetPoTokenCache(): void {
  cachedMinter = null;
  inFlightMinter = null;
  cachedVisitorData = null;
  inFlightVisitorData = null;
}

let cachedVisitorData: string | null = null;
let inFlightVisitorData: Promise<string | undefined> | null = null;

/**
 * Fetches and caches a session visitorData string from InnerTube in browser contexts.
 */
export async function getSessionVisitorData(
  postJson: <T = any>(url: string, body: any, headers?: Record<string, string>) => Promise<T>,
  endpoint: string,
  clientContext: unknown
): Promise<string | undefined> {
  if (!isBrowserDom()) return undefined;
  if (cachedVisitorData) return cachedVisitorData;
  if (!inFlightVisitorData) {
    inFlightVisitorData = postJson<{ responseContext?: { visitorData?: string } }>(endpoint, {
      context: clientContext,
    })
      .then((res) => {
        const vd = res?.responseContext?.visitorData;
        if (vd) cachedVisitorData = vd;
        return vd;
      })
      .catch(() => undefined)
      .finally(() => {
        inFlightVisitorData = null;
      });
  }
  return inFlightVisitorData;
}

const WEBPO_CLIENTS = new Set(['WEB_REMIX', 'WEB', 'MWEB']);

function decodeVisitorData(visitorData: string): string {
  try {
    return decodeURIComponent(visitorData);
  } catch {
    return visitorData;
  }
}

export async function buildPlayerRequestPayload(
  videoId: string,
  baseContext: any,
  webRemixContext: unknown,
  postJson: <T = any>(url: string, body: any, headers?: Record<string, string>) => Promise<T>,
  visitorEndpoint: string
): Promise<Record<string, unknown>> {
  const visitorData = await getSessionVisitorData(postJson, visitorEndpoint, webRemixContext);
  const context = visitorData
    ? { ...baseContext, client: { ...baseContext.client, visitorData } }
    : baseContext;
  const clientName = String(baseContext?.client?.clientName || '').toUpperCase();
  const isWebPoClient = WEBPO_CLIENTS.has(clientName);
  const poToken =
    isWebPoClient && visitorData ? await mintPoToken(decodeVisitorData(visitorData)) : null;

  return {
    context,
    videoId,
    contentCheckOk: true,
    racyCheckOk: true,
    ...(isWebPoClient
      ? {
          playbackContext: {
            contentPlaybackContext: {
              signatureTimestamp: getCachedSignatureTimestamp() ?? 20150,
            },
          },
        }
      : {}),
    ...(poToken ? { serviceIntegrityDimensions: { poToken } } : {}),
  };
}
