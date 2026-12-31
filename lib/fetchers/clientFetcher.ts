import { NewsSource, readableNewsSources } from '@/components/data/newsSources';
import {
  ApiError,
  NormalizedArticle,
  normalizeWordPress,
  isWordPressPostsEndpoint,
  isHtmlPayload,
  isSafeHttpUrl,
  extractPlainText,
  dedupeAndSortArticles,
  createTimeoutSignal,
} from './wordpressCore';
import { buildSourceEndpoint, normalizeFeedData } from './feedParser';

export interface ProxyFetchResponse {
  body: string;
  contentType: string;
  status: number;
  profileUsed?: string;
  cached?: boolean;
}

export interface ClientFetchResult {
  articles: NormalizedArticle[];
  endpoint: string;
  via: 'proxy' | 'direct' | 'aggregate';
  contentType?: string;
}

/**
 * Calls `POST /api/proxy` with `{ url }`.
 * Detects static-host SPA HTML fallbacks (e.g., index.html) and treats them as 404 proxy-unavailable errors.
 */
export async function proxyFetch(finalEndpoint: string): Promise<ProxyFetchResponse> {
  const proxyRoute = '/api/proxy';
  let res: Response;

  try {
    res = await fetch(proxyRoute, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/plain, application/xml, text/xml, */*',
      },
      body: JSON.stringify({ url: finalEndpoint }),
      signal: createTimeoutSignal(26000),
    });
  } catch (err: any) {
    throw new ApiError({
      message: err?.message || 'Unable to reach /api/proxy',
      status: 0,
      endpoint: finalEndpoint,
      method: 'POST',
      contentType: '',
      details: err?.stack || String(err),
      stage: 'proxy',
    });
  }

  const contentType = res.headers.get('content-type') || '';
  const body = await res.text();

  // Detect SPA HTML fallback (static host returning index.html for /api/proxy)
  if (isHtmlPayload(contentType, body)) {
    throw new ApiError({
      message: 'Proxy route /api/proxy returned HTML instead of API data (proxy unavailable on this host).',
      status: 404,
      endpoint: finalEndpoint,
      method: 'POST',
      contentType: contentType || 'text/html',
      details: body.slice(0, 300),
      stage: 'proxy',
    });
  }

  if (!res.ok) {
    let parsedErr: any = null;
    try {
      parsedErr = JSON.parse(body);
    } catch {
      // non-JSON error body
    }

    throw new ApiError({
      message:
        parsedErr?.message ||
        parsedErr?.error ||
        `Proxy request failed with HTTP ${res.status}`,
      status: parsedErr?.status || res.status,
      endpoint: finalEndpoint,
      method: 'POST',
      contentType: parsedErr?.contentType || contentType,
      details: parsedErr?.details || body.slice(0, 400),
      stage: 'proxy',
    });
  }

  return {
    body,
    contentType,
    status: res.status,
    profileUsed: res.headers.get('x-proxy-profile') || undefined,
    cached: res.headers.get('x-proxy-cache') === 'HIT',
  };
}

/**
 * Direct browser fetch with NO custom cache-revalidation headers to avoid strict CORS preflights.
 */
async function directBrowserFetch(finalEndpoint: string): Promise<ProxyFetchResponse> {
  let res: Response;
  try {
    res = await fetch(finalEndpoint, {
      method: 'GET',
      signal: createTimeoutSignal(20000),
    });
  } catch (err: any) {
    throw new ApiError({
      message: err?.message || 'Direct browser request failed (CORS or network error).',
      status: 0,
      endpoint: finalEndpoint,
      method: 'GET',
      contentType: '',
      details: err?.stack || String(err),
      stage: 'direct',
    });
  }

  const contentType = res.headers.get('content-type') || '';
  const body = await res.text();

  if (isHtmlPayload(contentType, body)) {
    throw new ApiError({
      message: 'Upstream API endpoint returned an HTML block page',
      status: 502,
      endpoint: finalEndpoint,
      method: 'GET',
      contentType: contentType || 'text/html',
      details: body.slice(0, 300),
      stage: 'direct',
    });
  }

  if (!res.ok) {
    throw new ApiError({
      message: `Upstream endpoint returned HTTP ${res.status}`,
      status: res.status,
      endpoint: finalEndpoint,
      method: 'GET',
      contentType,
      details: body.slice(0, 400),
      stage: 'direct',
    });
  }

  return {
    body,
    contentType,
    status: res.status,
  };
}

function normalizePayloadForSource(
  body: string,
  source: NewsSource,
  finalEndpoint: string
): NormalizedArticle[] {
  const isWp =
    String(source.format || '').toLowerCase() === 'wp' ||
    isWordPressPostsEndpoint(finalEndpoint);

  if (isWp) {
    return normalizeWordPress(body, {
      sourceId: source.id,
      sourceName: source.sourceName || source.name,
      language: source.language,
      endpoint: finalEndpoint,
      fallbackCategory: source.category,
    });
  }

  const posts = normalizeFeedData(body, finalEndpoint, source.format);
  const mapped: NormalizedArticle[] = posts.map((post) => {
    const rawImg = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;
    const safeImg = rawImg ? isSafeHttpUrl(rawImg) : '';
    const safeLink = post.link ? isSafeHttpUrl(post.link) : '';
    return {
      id: String(post.id),
      title: extractPlainText(post.title?.rendered || 'News Update') || 'News Update',
      description: extractPlainText(post.excerpt?.rendered || post.content?.rendered || ''),
      imageUrl: safeImg || undefined,
      author:
        extractPlainText(post.author || post._embedded?.author?.[0]?.name || 'Staff Reporter') ||
        'Staff Reporter',
      category: extractPlainText(post.category || source.category || 'News') || 'News',
      publishedAt: post.date || new Date().toISOString(),
      articleUrl: safeLink,
      sourceId: source.id,
      sourceName: source.sourceName || source.name,
      language: source.language,
    };
  });

  return dedupeAndSortArticles(mapped);
}

/**
 * Fetches and normalizes articles for ANY single source (WordPress or non-WP):
 * 1. Calls `POST /api/proxy` first via `proxyFetch(finalEndpoint)`.
 * 2. Automatically falls back to direct browser `fetch(finalEndpoint, { signal: timeout(20000) })`
 *    with NO custom headers whenever proxy fails (network, 401/403/404/405/406/429/502/504, or HTML block).
 * 3. Throws a structured `ApiError` combining proxy & direct diagnostics if both fail.
 */
export async function fetchSourceArticles(
  source: NewsSource,
  page: number = 1,
  perPage: number = 10
): Promise<ClientFetchResult> {
  if (!source.endpoint) {
    throw new ApiError({
      message: `No endpoint configured for source "${source.sourceName || source.name}".`,
      status: 400,
      endpoint: '',
      method: 'GET',
      stage: 'config',
    });
  }

  if (source.endpoint.includes('{') && source.endpoint.includes('}')) {
    throw new ApiError({
      message: `Parameterized template URL requires runtime parameters.`,
      status: 400,
      endpoint: source.endpoint,
      method: 'GET',
      stage: 'config',
    });
  }

  const finalEndpoint = buildSourceEndpoint(source.endpoint, page, perPage, source.format);
  let proxyError: ApiError | null = null;

  try {
    const proxyRes = await proxyFetch(finalEndpoint);
    const articles = normalizePayloadForSource(proxyRes.body, source, finalEndpoint);
    return {
      articles,
      endpoint: finalEndpoint,
      via: 'proxy',
      contentType: proxyRes.contentType,
    };
  } catch (err: any) {
    proxyError =
      err instanceof ApiError
        ? err
        : new ApiError({
            message: err?.message || 'Proxy request failed',
            status: 0,
            endpoint: finalEndpoint,
            method: 'POST',
            stage: 'proxy',
            details: String(err),
          });
  }

  if (typeof window !== 'undefined') {
    try {
      const directRes = await directBrowserFetch(finalEndpoint);
      const articles = normalizePayloadForSource(directRes.body, source, finalEndpoint);
      return {
        articles,
        endpoint: finalEndpoint,
        via: 'direct',
        contentType: directRes.contentType,
      };
    } catch (directErr: any) {
      const errObj =
        directErr instanceof ApiError
          ? directErr
          : new ApiError({
              message: directErr?.message || 'Direct browser fetch failed',
              status: 0,
              endpoint: finalEndpoint,
              method: 'GET',
              stage: 'direct',
              details: String(directErr),
            });

      throw new ApiError({
        message: `Unable to fetch from ${source.sourceName || source.name}. Proxy (${proxyError.status || 'network'}): ${proxyError.message} | Direct (${errObj.status || 'CORS'}): ${errObj.message}`,
        status: proxyError.status || errObj.status || 502,
        endpoint: finalEndpoint,
        method: 'GET',
        contentType: errObj.contentType || proxyError.contentType,
        stage: errObj.stage,
        details: JSON.stringify(
          {
            proxyError: proxyError.toJSON(),
            directError: errObj.toJSON(),
          },
          null,
          2
        ),
      });
    }
  }

  throw proxyError;
}

/**
 * Selects a balanced, deduplicated batch of unique readable feeds across WP and non-WP
 * formats for resilient client-side Remix fallback when `/api/posts?source=all` is unavailable.
 */
function pickRemixFallbackSources(limit: number = 18): NewsSource[] {
  const seenEndpoints = new Set<string>();
  const uniqueSources = readableNewsSources.filter((s) => {
    if (s.id === 'all' || !s.endpoint) return false;
    if (s.endpoint.includes('{') && s.endpoint.includes('}')) return false;
    const key = s.endpoint.toLowerCase();
    if (seenEndpoints.has(key)) return false;
    seenEndpoints.add(key);
    return true;
  });

  // Prioritize variety across formats so Remix always blends WP, Quintype, News18, Udayavani, RSS, Tech & Finance
  const priorityIds = [
    '37', // TV9 Kannada (WP)
    '33', // Public TV (WP)
    '115', // Vijayavani (Quintype)
    '117', // Udayavani (UDAYAVANI)
    '140', // News18 State (NEWS18)
    '120', // Kannada Prabha Karnataka (Quintype)
    '118', // NDTV Latest (RSS)
    '104', // TechCrunch (WP)
    '114', // Zerodha Pulse (RSS)
    '15', // Liquide Life (LIQUIDE)
    '116', // Upstox Stories (UPSTOX)
    '107', // Belthangady Suddi (RSS)
    '11', // Hosa Kannada (WP)
    '23', // News Karkala (WP)
    '42', // Udupi Express (WP)
    '105', // Mangalorean (WP)
    '135', // Inc42 (WP)
    'cricket-live', // Cricket (CRICKET)
  ];

  const picked: NewsSource[] = [];
  const pickedIds = new Set<string>();

  for (const id of priorityIds) {
    const found = uniqueSources.find((s) => s.id === id);
    if (found) {
      picked.push(found);
      pickedIds.add(found.id);
    }
    if (picked.length >= limit) return picked;
  }

  for (const s of uniqueSources) {
    if (!pickedIds.has(s.id)) {
      picked.push(s);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}

/**
 * Client-side Remix fallback: runs the exact same `fetchSourceArticles` pipeline
 * (proxy-first + direct browser fallback + full normalization) across a balanced
 * batch of WP and non-WP feeds with bounded concurrency.
 */
async function fetchRemixClientSide(
  page: number,
  searchQuery: string
): Promise<ClientFetchResult> {
  const batch = pickRemixFallbackSources(18);
  const MAX_CONCURRENCY = 6;
  const collected: NormalizedArticle[] = [];
  let nextIdx = 0;
  let lastErr: ApiError | null = null;
  let usedDirect = false;
  let usedProxy = false;

  const workers = Array.from(
    { length: Math.min(MAX_CONCURRENCY, batch.length) },
    async () => {
      while (nextIdx < batch.length) {
        const source = batch[nextIdx++];
        try {
          const res = await fetchSourceArticles(source, page, 6);
          if (res.via === 'direct') usedDirect = true;
          if (res.via === 'proxy') usedProxy = true;
          collected.push(...res.articles);
        } catch (err: any) {
          lastErr =
            err instanceof ApiError
              ? err
              : new ApiError({
                  message: err?.message || `Failed to fetch ${source.name}`,
                  status: 0,
                  endpoint: source.endpoint,
                  method: 'GET',
                  stage: 'upstream',
                });
        }
      }
    }
  );

  await Promise.all(workers);

  if (collected.length === 0) {
    throw (
      lastErr ||
      new ApiError({
        message: 'Unable to load articles from any news source in Remix feed.',
        status: 502,
        endpoint: '/api/posts?source=all',
        method: 'GET',
        stage: 'upstream',
      })
    );
  }

  let articles = dedupeAndSortArticles(collected);
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    articles = articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }

  return {
    articles,
    endpoint: `client-remix:${batch.length}-sources:page-${page}`,
    via: usedProxy ? 'proxy' : usedDirect ? 'direct' : 'aggregate',
    contentType: 'application/json',
  };
}

/**
 * Fetches aggregated feed for the "Remix All" (`all`) multi-source card & reader:
 * 1. Calls `/api/posts?source=all&page=...` first (bounded concurrency server aggregation).
 * 2. Detects HTML SPA fallback, network errors, timeouts, or empty payloads and automatically
 *    falls back to client-side Remix using `fetchSourceArticles` (proxy-first + direct fallback).
 */
export async function fetchAllSourcesArticles(
  page: number = 1,
  searchQuery: string = ''
): Promise<ClientFetchResult> {
  const endpoint = `/api/posts?source=all&page=${page}${
    searchQuery.trim() ? `&search=${encodeURIComponent(searchQuery.trim())}` : ''
  }`;

  let aggregateError: ApiError | null = null;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      signal: createTimeoutSignal(25000),
    });

    const contentType = res.headers.get('content-type') || '';
    const body = await res.text();

    if (isHtmlPayload(contentType, body)) {
      throw new ApiError({
        message: 'Aggregated API route returned HTML instead of JSON.',
        status: 404,
        endpoint,
        method: 'GET',
        contentType,
        stage: 'proxy',
        details: body.slice(0, 300),
      });
    }

    if (!res.ok) {
      let parsedErr: any = null;
      try {
        parsedErr = JSON.parse(body);
      } catch {
        // ignore
      }
      throw new ApiError({
        message: parsedErr?.message || parsedErr?.error || `HTTP ${res.status}`,
        status: parsedErr?.status || res.status,
        endpoint: parsedErr?.endpoint || endpoint,
        method: 'GET',
        contentType,
        stage: parsedErr?.stage || 'upstream',
        details: parsedErr?.details || body.slice(0, 400),
      });
    }

    let rawPosts: any[] = [];
    try {
      const parsed = JSON.parse(body);
      rawPosts = Array.isArray(parsed) ? parsed : [];
    } catch (err: any) {
      throw new ApiError({
        message: 'Invalid JSON returned from /api/posts',
        status: 502,
        endpoint,
        method: 'GET',
        contentType,
        stage: 'normalize',
        details: err?.message || body.slice(0, 300),
      });
    }

    const articles: NormalizedArticle[] = rawPosts
      .map((item): NormalizedArticle | null => {
        if (!item || typeof item !== 'object') return null;
        const rawImg = item._embedded?.['wp:featuredmedia']?.[0]?.source_url;
        const safeImg = rawImg ? isSafeHttpUrl(rawImg) : '';
        const safeLink = item.link ? isSafeHttpUrl(item.link) : '';
        return {
          id: String(item.id),
          title: extractPlainText(item.title?.rendered || item.title || 'News') || 'News',
          description: extractPlainText(item.excerpt?.rendered || item.content?.rendered || ''),
          imageUrl: safeImg || undefined,
          author:
            extractPlainText(item.author || item._embedded?.author?.[0]?.name || 'Staff Reporter') ||
            'Staff Reporter',
          category: extractPlainText(item.category || item.customCategory || 'News') || 'News',
          publishedAt: item.date || new Date().toISOString(),
          articleUrl: safeLink,
          sourceId: String(item.sourceId || item.customSourceId || 'all'),
          sourceName: String(item.sourceName || item.customSourceName || 'NewsPulse'),
          language: String(item.language || 'kn'),
        };
      })
      .filter((a): a is NormalizedArticle => Boolean(a));

    if (articles.length > 0) {
      return {
        articles: dedupeAndSortArticles(articles),
        endpoint,
        via: 'aggregate',
        contentType,
      };
    }

    aggregateError = new ApiError({
      message: 'Aggregated endpoint returned 0 articles.',
      status: 204,
      endpoint,
      method: 'GET',
      contentType,
      stage: 'upstream',
    });
  } catch (err: any) {
    aggregateError =
      err instanceof ApiError
        ? err
        : new ApiError({
            message: err?.message || 'Unable to connect to aggregated news API.',
            status: 0,
            endpoint,
            method: 'GET',
            stage: 'proxy',
            details: String(err),
          });
  }

  // Fallback to client-side Remix using proxy-first + direct browser fetch across WP & non-WP sources
  if (typeof window !== 'undefined') {
    try {
      return await fetchRemixClientSide(page, searchQuery);
    } catch (remixErr: any) {
      const remixApiErr =
        remixErr instanceof ApiError
          ? remixErr
          : new ApiError({
              message: remixErr?.message || 'Client-side Remix fallback failed.',
              status: 502,
              endpoint,
              method: 'GET',
              stage: 'upstream',
              details: String(remixErr),
            });

      throw new ApiError({
        message: `Unable to load Remix All feed. Server (${aggregateError?.status || 'network'}): ${aggregateError?.message} | Client Remix: ${remixApiErr.message}`,
        status: aggregateError?.status || remixApiErr.status || 502,
        endpoint,
        method: 'GET',
        stage: remixApiErr.stage,
        details: JSON.stringify(
          {
            aggregateError: aggregateError?.toJSON(),
            clientRemixError: remixApiErr.toJSON(),
          },
          null,
          2
        ),
      });
    }
  }

  throw aggregateError;
}

export function articleToWordPressPost(article: NormalizedArticle) {
  return {
    id: article.id,
    date: article.publishedAt,
    link: article.articleUrl || '#',
    title: { rendered: article.title },
    excerpt: { rendered: article.description },
    content: { rendered: article.description },
    author: article.author,
    category: article.category,
    sourceId: article.sourceId,
    sourceName: article.sourceName,
    language: article.language,
    customSourceName: article.sourceName,
    customSourceId: article.sourceId,
    customCategory: article.category,
    _embedded: {
      ...(article.imageUrl
        ? { 'wp:featuredmedia': [{ source_url: article.imageUrl }] }
        : {}),
      author: [{ name: article.author }],
      'wp:term': [[{ name: article.category }]],
    },
  };
}
