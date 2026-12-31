import {
  isHtmlPayload,
  isWordPressJsonEndpoint,
  stripEmbedParam,
  createTimeoutSignal,
} from './wordpressCore';

export interface ServerProxyResult {
  status: number;
  body: string;
  contentType: string;
  cached?: boolean;
  profileUsed?: string;
  error?: string;
}

interface CacheEntry {
  timestamp: number;
  body: string;
  contentType: string;
}

const CACHE_TTL_MS = 10 * 1000; // 10s TTL
const CACHE_MAX_ENTRIES = 100;
const PRIMARY_TIMEOUT_MS = 22 * 1000; // 22s timeout
const NO_EMBED_TIMEOUT_MS = 12 * 1000; // 12s timeout when retrying without _embed
const TRANSIENT_RETRY_DELAY_MS = 250; // 250ms retry on non-timeout network errors

export interface ServerProxyOptions {
  timeoutMs?: number;
}

const RETRYABLE_STATUSES = new Set([401, 403, 406, 429]);

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<ServerProxyResult>>();

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.startsWith('127.') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getCached(url: string): CacheEntry | null {
  const entry = responseCache.get(url);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(url);
    return null;
  }
  return entry;
}

function setCached(url: string, body: string, contentType: string): void {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(url, {
    timestamp: Date.now(),
    body,
    contentType,
  });
}

function isTimeoutError(err: any): boolean {
  if (!err) return false;
  const name = String(err.name || '');
  const message = String(err.message || '').toLowerCase();
  return (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    message.includes('timeout') ||
    message.includes('aborted')
  );
}

function buildHeaderProfiles(targetUrl: string): Array<{
  name: string;
  headers: Record<string, string>;
}> {
  let origin = 'https://www.google.com';
  try {
    origin = new URL(targetUrl).origin;
  } catch {
    // keep default
  }

  return [
    {
      name: 'primary-clean',
      headers: {
        'User-Agent': 'NewsGridIndia/2.0',
        Accept: 'application/json, application/xml, text/xml, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
      },
    },
    {
      name: 'fallback-browser-waf',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9',
        Origin: origin,
        Referer: `${origin}/`,
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'cross-site',
      },
    },
    {
      name: 'fallback-curl',
      headers: {
        'User-Agent': 'curl/8.5.0',
        Accept: '*/*',
      },
    },
  ];
}

async function fetchWithTransientRetry(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<Response> {
  try {
    return await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'follow',
      signal: createTimeoutSignal(timeoutMs),
    });
  } catch (err: any) {
    if (isTimeoutError(err)) {
      throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS));
    return await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'follow',
      signal: createTimeoutSignal(timeoutMs),
    });
  }
}

function htmlBlockErrorMessage(isWpJson: boolean): string {
  return isWpJson
    ? 'Upstream WordPress endpoint returned an HTML block page'
    : 'Upstream API endpoint returned an HTML block page';
}

async function executeUpstreamFetch(
  targetUrl: string,
  options: ServerProxyOptions = {}
): Promise<ServerProxyResult> {
  const isWpJson = isWordPressJsonEndpoint(targetUrl);
  const hasEmbed = /[?&]_embed(?:[=&]|$)/i.test(targetUrl);
  const profiles = buildHeaderProfiles(targetUrl);
  const requestTimeoutMs =
    typeof options.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : PRIMARY_TIMEOUT_MS;
  const noEmbedTimeoutMs = Math.min(NO_EMBED_TIMEOUT_MS, requestTimeoutMs);

  let lastResult: ServerProxyResult | null = null;
  let lastError: any = null;

  // Step 1: Primary clean headers (22s timeout by default, or caller override for batch aggregation)
  const primary = profiles[0];
  try {
    const res = await fetchWithTransientRetry(targetUrl, primary.headers, requestTimeoutMs);
    const contentType = res.headers.get('content-type') || '';
    const body = await res.text();
    const htmlBlock = isHtmlPayload(contentType, body);

    if (res.ok && !htmlBlock) {
      return {
        status: 200,
        body,
        contentType: contentType || (isWpJson ? 'application/json' : 'text/plain'),
        profileUsed: primary.name,
      };
    }

    lastResult = htmlBlock
      ? {
          status: 502,
          body,
          contentType: contentType || 'text/html',
          profileUsed: primary.name,
          error: htmlBlockErrorMessage(isWpJson),
        }
      : {
          status: res.status,
          body,
          contentType,
          profileUsed: primary.name,
        };

    // If not retryable and not HTML block, return immediately with upstream status
    if (!RETRYABLE_STATUSES.has(res.status) && !htmlBlock) {
      return lastResult;
    }
  } catch (err: any) {
    lastError = err;

    // Step 2: If a slow `_embed` WordPress endpoint times out or drops, retry once (12s) without `_embed`
    if (isWpJson && hasEmbed) {
      const urlWithoutEmbed = stripEmbedParam(targetUrl);
      if (urlWithoutEmbed && urlWithoutEmbed !== targetUrl && isSafeExternalUrl(urlWithoutEmbed)) {
        try {
          const res = await fetch(urlWithoutEmbed, {
            method: 'GET',
            headers: primary.headers,
            cache: 'no-store',
            redirect: 'follow',
            signal: createTimeoutSignal(noEmbedTimeoutMs),
          });
          const contentType = res.headers.get('content-type') || '';
          const body = await res.text();
          const htmlBlock = isHtmlPayload(contentType, body);

          if (res.ok && !htmlBlock) {
            return {
              status: 200,
              body,
              contentType: contentType || 'application/json',
              profileUsed: 'primary-no-embed',
            };
          }

          lastResult = htmlBlock
            ? {
                status: 502,
                body,
                contentType: contentType || 'text/html',
                profileUsed: 'primary-no-embed',
                error: htmlBlockErrorMessage(isWpJson),
              }
            : {
                status: res.status,
                body,
                contentType,
                profileUsed: 'primary-no-embed',
              };
        } catch (noEmbedErr: any) {
          lastError = noEmbedErr;
        }
      }
    }
  }

  // Step 3 & 4: Try Fallback 1 (Chrome WAF/CDN) and Fallback 2 (minimal curl)
  for (const profile of profiles.slice(1)) {
    try {
      const res = await fetchWithTransientRetry(targetUrl, profile.headers, requestTimeoutMs);
      const contentType = res.headers.get('content-type') || '';
      const body = await res.text();
      const htmlBlock = isHtmlPayload(contentType, body);

      if (res.ok && !htmlBlock) {
        return {
          status: 200,
          body,
          contentType: contentType || (isWpJson ? 'application/json' : 'text/plain'),
          profileUsed: profile.name,
        };
      }

      lastResult = htmlBlock
        ? {
            status: 502,
            body,
            contentType: contentType || 'text/html',
            profileUsed: profile.name,
            error: htmlBlockErrorMessage(isWpJson),
          }
        : {
            status: res.status,
            body,
            contentType,
            profileUsed: profile.name,
          };

      if (!RETRYABLE_STATUSES.has(res.status) && !htmlBlock) {
        return lastResult;
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  if (lastResult) {
    return lastResult;
  }

  const timedOut = isTimeoutError(lastError);
  return {
    status: timedOut ? 504 : 502,
    body: '',
    contentType: 'application/json',
    error: lastError?.message || (timedOut ? 'Upstream request timed out' : 'Upstream request failed'),
  };
}

/**
 * Deduplicated, briefly-cached server-side proxy fetch.
 * - 10s TTL, max 100 entries for HTTP 200 responses.
 * - Concurrent identical requests share one in-flight promise.
 */
export async function serverProxyFetch(
  targetUrl: string,
  options: ServerProxyOptions = {}
): Promise<ServerProxyResult> {
  const cached = getCached(targetUrl);
  if (cached) {
    return {
      status: 200,
      body: cached.body,
      contentType: cached.contentType,
      cached: true,
      profileUsed: 'server-cache',
    };
  }

  const existing = inFlightRequests.get(targetUrl);
  if (existing) {
    return existing;
  }

  const promise = executeUpstreamFetch(targetUrl, options)
    .then((result) => {
      if (result.status === 200 && !isHtmlPayload(result.contentType, result.body)) {
        setCached(targetUrl, result.body, result.contentType);
      }
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(targetUrl);
    });

  inFlightRequests.set(targetUrl, promise);
  return promise;
}
