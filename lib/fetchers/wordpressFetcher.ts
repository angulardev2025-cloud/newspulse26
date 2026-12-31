import { NewsSourceFormat } from '@/components/data/newsSources';
import { normalizeFeedData } from './feedParser';
import { serverProxyFetch, isSafeExternalUrl } from './serverProxy';
import {
  normalizeWpEndpoint,
  normalizeWordPress,
  stableNumericId,
  ApiError,
} from './wordpressCore';

export interface FetchOptions {
  format?: NewsSourceFormat;
  perPage?: number;
  sourceId?: string;
  sourceName?: string;
  language?: string;
  category?: string;
  skipDelay?: boolean;
  timeoutMs?: number;
}

export async function fetchWordPress(
  endpoint: string,
  page: number,
  options: FetchOptions = {}
) {
  const {
    perPage = 10,
    sourceId = 'wp',
    sourceName = 'WordPress',
    language = 'kn',
    category = 'News',
    timeoutMs,
  } = options;

  const finalUrl = normalizeWpEndpoint(endpoint, { page, perPage });
  if (!isSafeExternalUrl(finalUrl)) {
    throw new ApiError({
      message: 'Invalid or restricted WordPress endpoint URL',
      status: 400,
      endpoint: finalUrl,
      method: 'GET',
      stage: 'config',
    });
  }

  const result = await serverProxyFetch(finalUrl, timeoutMs ? { timeoutMs } : undefined);

  if (result.status !== 200) {
    throw new ApiError({
      message: result.error || `Upstream WordPress endpoint returned HTTP ${result.status}`,
      status: result.status,
      endpoint: finalUrl,
      method: 'GET',
      contentType: result.contentType,
      details: result.body ? result.body.slice(0, 400) : undefined,
      stage: 'proxy',
    });
  }

  const normalized = normalizeWordPress(result.body, {
    sourceId,
    sourceName,
    language,
    endpoint: finalUrl,
    fallbackCategory: category,
  });

  // Map to legacy WordPressPost shape for existing API routes while preserving normalized metadata
  return normalized.map((article) => ({
    id: stableNumericId(article.id),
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
    _embedded: {
      ...(article.imageUrl
        ? { 'wp:featuredmedia': [{ source_url: article.imageUrl }] }
        : {}),
      author: [{ name: article.author }],
      'wp:term': [[{ name: article.category }]],
    },
  }));
}

export { normalizeFeedData };
