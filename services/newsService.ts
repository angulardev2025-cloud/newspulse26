import {
  WordPressPost,
  ApiErrorInfo,
  NormalizedArticle,
  ApiError,
} from '@/components/data/newsTypes';
import { findNewsSource } from '@/components/data/newsSources';
import {
  fetchSourceArticles,
  fetchAllSourcesArticles,
  articleToWordPressPost,
} from '@/lib/fetchers/clientFetcher';
import { dedupeAndSortArticles } from '@/lib/fetchers/wordpressCore';

const CACHE_PREFIX = 'np_news_cache_v2_';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL

interface CachePayload {
  timestamp: number;
  articles: NormalizedArticle[];
  endpoint?: string;
  via?: 'proxy' | 'direct' | 'aggregate';
}

const pruneCache = () => {
  if (typeof window === 'undefined') return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) keys.push(key);
    }

    const now = Date.now();
    keys.forEach((key) => {
      try {
        const item = localStorage.getItem(key);
        if (item) {
          const parsed: CachePayload = JSON.parse(item);
          if (now - parsed.timestamp > CACHE_TTL_MS * 4) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        localStorage.removeItem(key);
      }
    });
  } catch {
    // ignore storage errors
  }
};

export interface FetchNewsResult {
  articles: NormalizedArticle[];
  posts: WordPressPost[];
  via?: 'proxy' | 'direct' | 'aggregate' | 'cache';
  endpoint?: string;
  error?: ApiErrorInfo | null;
}

function toApiErrorInfo(err: unknown, sourceId: string, sourceName: string, fallbackEndpoint: string): ApiErrorInfo {
  if (err instanceof ApiError) {
    const statusText =
      err.status === 404
        ? 'Not Found'
        : err.status === 403
        ? 'Forbidden'
        : err.status === 401
        ? 'Unauthorized'
        : err.status === 429
        ? 'Too Many Requests'
        : err.status === 502
        ? 'Bad Gateway'
        : err.status === 504
        ? 'Gateway Timeout'
        : err.status === 0
        ? 'Network / CORS Error'
        : 'API Error';
    return {
      status: err.status,
      statusText,
      message: err.message,
      endpoint: err.endpoint || fallbackEndpoint,
      method: err.method,
      contentType: err.contentType,
      stage: err.stage,
      sourceId,
      sourceName,
      timestamp: new Date().toISOString(),
      details: err.details,
    };
  }

  const anyErr = err as any;
  return {
    status: anyErr?.status || 502,
    statusText: 'API Error',
    message: anyErr?.message || 'Unable to connect to server.',
    endpoint: anyErr?.endpoint || fallbackEndpoint,
    method: anyErr?.method || 'GET',
    contentType: anyErr?.contentType || '',
    stage: anyErr?.stage || 'upstream',
    sourceId,
    sourceName,
    timestamp: new Date().toISOString(),
    details: anyErr?.details || anyErr?.stack,
  };
}

/**
 * Primary client news fetcher using:
 * 1. Short-TTL localStorage cache (optional via forceRefresh).
 * 2. POST `/api/proxy` first with direct browser fallback for WP / proxy-unavailable errors.
 * 3. Unified `NormalizedArticle[]` + legacy `WordPressPost[]` adapter.
 */
export const fetchNewsFeed = async (
  sourceId: string,
  searchQuery: string = '',
  page: number = 1,
  forceRefresh: boolean = false,
  perPage: number = 10
): Promise<FetchNewsResult> => {
  const source = findNewsSource(sourceId);
  const sourceName = source?.sourceName || source?.name || sourceId;
  const cacheKey = `${CACHE_PREFIX}${sourceId}_p${page}_pp${perPage}_q${searchQuery.trim().toLowerCase()}`;

  if (typeof window !== 'undefined' && !forceRefresh) {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed: CachePayload = JSON.parse(cached);
        const age = Date.now() - parsed.timestamp;
        if (age < CACHE_TTL_MS && Array.isArray(parsed.articles) && parsed.articles.length > 0) {
          return {
            articles: parsed.articles,
            posts: parsed.articles.map(articleToWordPressPost),
            via: 'cache',
            endpoint: parsed.endpoint,
            error: null,
          };
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }

  try {
    const result =
      sourceId === 'all' || !source || !source.endpoint
        ? await fetchAllSourcesArticles(page, searchQuery)
        : await fetchSourceArticles(source, page, perPage);

    let articles = dedupeAndSortArticles(result.articles);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      articles = articles.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      );
    }

    if (typeof window !== 'undefined' && articles.length > 0) {
      try {
        const payload: CachePayload = {
          timestamp: Date.now(),
          articles,
          endpoint: result.endpoint,
          via: result.via,
        };
        localStorage.setItem(cacheKey, JSON.stringify(payload));
        pruneCache();
      } catch {
        // ignore quota errors
      }
    }

    return {
      articles,
      posts: articles.map(articleToWordPressPost),
      via: result.via,
      endpoint: result.endpoint,
      error: null,
    };
  } catch (err: unknown) {
    const apiError = toApiErrorInfo(
      err,
      sourceId,
      sourceName,
      source?.endpoint || `/api/posts?source=${sourceId}&page=${page}`
    );

    // Offline / transient fallback: return stale cache alongside error
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed: CachePayload = JSON.parse(cached);
          if (Array.isArray(parsed.articles) && parsed.articles.length > 0) {
            return {
              articles: parsed.articles,
              posts: parsed.articles.map(articleToWordPressPost),
              via: 'cache',
              endpoint: parsed.endpoint,
              error: apiError,
            };
          }
        }
      } catch {
        // ignore
      }
    }

    return {
      articles: [],
      posts: [],
      endpoint: apiError.endpoint,
      error: apiError,
    };
  }
};
