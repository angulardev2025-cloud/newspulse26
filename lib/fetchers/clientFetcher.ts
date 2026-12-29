import { NewsSource } from '@/components/data/newsSources';
import {
  ApiError,
  NormalizedArticle,
  normalizeWpEndpoint,
  normalizeWordPress,
  isWordPressPostsEndpoint,
  isHtmlPayload,
  extractPlainText,
  dedupeAndSortArticles,
  createTimeoutSignal,
} from './wordpressCore';
import { normalizeFeedData } from './feedParser';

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

function buildClientEndpoint(source: NewsSource, page: number, perPage: number): string {
  const isWp =
    String(source.format || '').toLowerCase() === 'wp' ||
    isWordPressPostsEndpoint(source.endpoint);

  if (isWp) {
    return normalizeWpEndpoint(source.endpoint, { page, perPage });
  }

  if (source.format === 'QUINTYPE' && page > 1) {
    const separator = source.endpoint.includes('?') ? '&' : '?';
    return `${source.endpoint}${separator}offset=${(page - 1) * perPage}&limit=${perPage}`;
  }

  if (
    page > 1 &&
    source.format !== 'RSS' &&
    source.format !== 'NEWS18' &&
    source.format !== 'CRICKET' &&
    source.format !== 'UDAYAVANI' &&
    source.format !== 'UPSTOX' &&
    source.format !== 'LIQUIDE'
  ) {
    const separator = source.endpoint.includes('?') ? '&' : '?';
    return source.endpoint.includes('page=')
      ? source.endpoint.replace(/page=\d+/, `page=${page}`)
      : `${source.endpoint}${separator}page=${page}`;
  }

  return source.endpoint;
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
    const imageUrl = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;
    return {
      id: String(post.id),
      title: extractPlainText(post.title?.rendered || 'News Update') || 'News Update',
      description: extractPlainText(post.excerpt?.rendered || post.content?.rendered || ''),
      imageUrl: imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : undefined,
      author: 'Staff Reporter',
      category: source.category || 'News',
      publishedAt: post.date || new Date().toISOString(),
      articleUrl: post.link && /^https?:\/\//i.test(post.link) ? post.link : '',
      sourceId: source.id,
      sourceName: source.sourceName || source.name,
      language: source.language,
    };
  });

  return dedupeAndSortArticles(mapped);
}

/**
 * Fetches and normalizes articles for a single source:
 * 1. Calls `POST /api/proxy` first via `proxyFetch(finalEndpoint)`.
 * 2. For `format === 'wp'` (or network/404/405 proxy errors), automatically falls back
 *    to direct browser `fetch(finalEndpoint, { signal: timeout(20000) })` with NO custom headers.
 * 3. Throws a structured `ApiError` if both fail.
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

  const finalEndpoint = buildClientEndpoint(source, page, perPage);
  const isWp =
    String(source.format || '').toLowerCase() === 'wp' ||
    isWordPressPostsEndpoint(finalEndpoint);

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

  const shouldTryDirect =
    isWp ||
    proxyError.status === 0 ||
    proxyError.status === 404 ||
    proxyError.status === 405;

  if (shouldTryDirect && typeof window !== 'undefined') {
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
 * Fetches aggregated feed for the "all" multi-source view from `/api/posts`.
 */
export async function fetchAllSourcesArticles(
  page: number = 1,
  searchQuery: string = ''
): Promise<ClientFetchResult> {
  const endpoint = `/api/posts?source=all&page=${page}${
    searchQuery.trim() ? `&search=${encodeURIComponent(searchQuery.trim())}` : ''
  }`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'GET',
      signal: createTimeoutSignal(25000),
    });
  } catch (err: any) {
    throw new ApiError({
      message: err?.message || 'Unable to connect to aggregated news API.',
      status: 0,
      endpoint,
      method: 'GET',
      stage: 'direct',
      details: String(err),
    });
  }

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
      const imageUrl = item._embedded?.['wp:featuredmedia']?.[0]?.source_url;
      return {
        id: String(item.id),
        title: extractPlainText(item.title?.rendered || item.title || 'News') || 'News',
        description: extractPlainText(item.excerpt?.rendered || item.content?.rendered || ''),
        imageUrl: imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : undefined,
        author:
          extractPlainText(item.author || item._embedded?.author?.[0]?.name || 'Staff Reporter') ||
          'Staff Reporter',
        category: extractPlainText(item.category || item.customCategory || 'News') || 'News',
        publishedAt: item.date || new Date().toISOString(),
        articleUrl: item.link && /^https?:\/\//i.test(item.link) ? item.link : '',
        sourceId: String(item.sourceId || item.customSourceId || 'all'),
        sourceName: String(item.sourceName || item.customSourceName || 'NewsPulse'),
        language: String(item.language || 'kn'),
      };
    })
    .filter((a): a is NormalizedArticle => Boolean(a));

  return {
    articles: dedupeAndSortArticles(articles),
    endpoint,
    via: 'aggregate',
    contentType,
  };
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
