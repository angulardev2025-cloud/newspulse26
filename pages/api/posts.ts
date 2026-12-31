import { NextApiRequest, NextApiResponse } from 'next';
import {
  readableNewsSources,
  findNewsSource,
  extractDomainBadge,
} from '../../components/data/newsSources';
import { fetchWordPress } from '../../lib/fetchers/wordpressFetcher';
import { fetchRest } from '../../lib/fetchers/restFetcher';

// Server-side in-memory cache to optimize API hits across all requests
const SERVER_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const postsCache = new Map<string, { timestamp: number; data: any[] }>();

function getCachedPosts(key: string): any[] | null {
  const cached = postsCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.timestamp > SERVER_CACHE_TTL_MS) {
    postsCache.delete(key);
    return null;
  }
  return cached.data;
}

function setCachedPosts(key: string, data: any[]) {
  if (postsCache.size > 120) {
    const oldestKey = postsCache.keys().next().value;
    if (oldestKey) postsCache.delete(oldestKey);
  }
  postsCache.set(key, { timestamp: Date.now(), data });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { source = 'all', page = '1', search = '', refresh = 'false' } = req.query;
  const pageNum = parseInt(page as string, 10) || 1;
  const searchQuery = (search as string).trim().toLowerCase();
  const isForceRefresh = refresh === 'true';

  const cacheKey = `posts_${source}_p${pageNum}_q${searchQuery}`;

  // 1. Return from Server Memory Cache if fresh and not force-refreshed
  if (!isForceRefresh) {
    const cachedData = getCachedPosts(cacheKey);
    if (cachedData && cachedData.length > 0) {
      res.setHeader('X-Data-Source', 'Server-Cache');
      return res.status(200).json(cachedData);
    }
  }

  const targetSource = findNewsSource(String(source));

  try {
    let posts: any[] = [];

    if (targetSource && targetSource.endpoint) {
      if (targetSource.format === 'POST-JSON' && targetSource.endpoint === '/api/proxy') {
        return res.status(200).json([
          {
            id: 999001,
            date: new Date().toISOString(),
            link: '/api/proxy',
            title: { rendered: 'Internal CORS Proxy Route Ready' },
            excerpt: {
              rendered: 'Endpoint /api/proxy accepts GET ?url=... or POST { "url": "..." } requests.',
            },
            content: {
              rendered: 'Internal proxy route operational.',
            },
            customSourceName: targetSource.name,
            customSourceId: targetSource.id,
            customCategory: targetSource.category,
            customDomainBadge: 'INTERNAL',
          },
        ]);
      }

      const fetched =
        targetSource.type === 'wordpress'
          ? await fetchWordPress(targetSource.endpoint, pageNum, {
              format: targetSource.format,
              perPage: 10,
              sourceId: targetSource.id,
              sourceName: targetSource.sourceName || targetSource.name,
              language: targetSource.language,
              category: targetSource.category,
            })
          : await fetchRest(targetSource.endpoint, pageNum, {
              format: targetSource.format,
              perPage: 10,
              sourceId: targetSource.id,
              sourceName: targetSource.sourceName || targetSource.name,
              language: targetSource.language,
              category: targetSource.category,
            });

      posts = (fetched || []).map((item: any) => ({
        ...item,
        author: item.author || item._embedded?.author?.[0]?.name || 'Staff Reporter',
        category: item.category || targetSource.category || 'News',
        sourceId: targetSource.id,
        sourceName: targetSource.sourceName || targetSource.name,
        language: targetSource.language,
        customSourceName: targetSource.kannadaName || targetSource.name,
        customSourceId: targetSource.id,
        customSourceLogo: targetSource.logo,
        customCategory: targetSource.category,
        customDomainBadge: extractDomainBadge(targetSource.endpoint || item.link),
      }));
    } else {
      // Aggregate from all unique readable endpoints without duplicate endpoint hits
      const seenEndpoints = new Set<string>();
      const activeSources = readableNewsSources.filter((s) => {
        if (s.id === 'all' || !s.endpoint) return false;
        if (s.endpoint.includes('{') && s.endpoint.includes('}')) return false;
        const normalizedKey = s.endpoint.toLowerCase();
        if (seenEndpoints.has(normalizedKey)) return false;
        seenEndpoints.add(normalizedKey);
        return true;
      });

      const PER_SOURCE_TIMEOUT_MS = 6000;
      const PER_SOURCE_DEADLINE_MS = 7000;
      const OVERALL_DEADLINE_MS = 16000;
      const MAX_CONCURRENCY = 12;

      const deadlineAt = Date.now() + OVERALL_DEADLINE_MS;
      const allFetched: any[] = [];
      let totalFailed = 0;
      let totalAttempted = 0;
      let lastErr: any = null;
      let nextIdx = 0;

      const runSource = async (s: (typeof activeSources)[number]) => {
        totalAttempted++;
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const fetchPromise =
            s.type === 'wordpress'
              ? fetchWordPress(s.endpoint, pageNum, {
                  format: s.format,
                  perPage: 10,
                  sourceId: s.id,
                  sourceName: s.sourceName || s.name,
                  language: s.language,
                  category: s.category,
                  timeoutMs: PER_SOURCE_TIMEOUT_MS,
                })
              : fetchRest(s.endpoint, pageNum, {
                  format: s.format,
                  perPage: 10,
                  sourceId: s.id,
                  sourceName: s.sourceName || s.name,
                  language: s.language,
                  category: s.category,
                  timeoutMs: PER_SOURCE_TIMEOUT_MS,
                });

          const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error(`Source ${s.id} timed out after ${PER_SOURCE_DEADLINE_MS}ms`)),
              PER_SOURCE_DEADLINE_MS
            );
          });

          const fetched = await Promise.race([fetchPromise, timeoutPromise]);
          if (!Array.isArray(fetched)) return;

          for (const item of fetched) {
            if (!item || !item.date || !item.title?.rendered) continue;
            allFetched.push({
              ...item,
              author: item.author || item._embedded?.author?.[0]?.name || 'Staff Reporter',
              category: item.category || s.category || 'News',
              sourceId: s.id,
              sourceName: s.sourceName || s.name,
              language: s.language,
              customSourceName: s.kannadaName || s.name,
              customSourceId: s.id,
              customSourceLogo: s.logo,
              customCategory: s.category,
              customDomainBadge: extractDomainBadge(s.endpoint || item.link),
            });
          }
        } catch (err: any) {
          totalFailed++;
          lastErr = err;
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      const workerCount = Math.min(MAX_CONCURRENCY, activeSources.length);
      const workers = Array.from({ length: workerCount }, async () => {
        while (nextIdx < activeSources.length && Date.now() < deadlineAt) {
          const current = activeSources[nextIdx++];
          await runSource(current);
        }
      });

      await Promise.all(workers);

      if (allFetched.length === 0 && totalAttempted > 0 && totalFailed === totalAttempted && lastErr) {
        throw lastErr;
      }

      const seenArticles = new Set<string>();
      posts = allFetched
        .filter((item) => {
          const key = item.link && item.link !== '#' ? item.link : `${item.sourceId}:${item.id}`;
          if (seenArticles.has(key)) return false;
          seenArticles.add(key);
          return true;
        })
        .sort((a, b) => {
          const timeA = new Date(a.date).getTime() || 0;
          const timeB = new Date(b.date).getTime() || 0;
          return timeB - timeA;
        });
    }

    if (searchQuery) {
      posts = posts.filter((item) => {
        const titleText = (item.title?.rendered || '').toLowerCase();
        const excerptText = (item.excerpt?.rendered || '').toLowerCase();
        return titleText.includes(searchQuery) || excerptText.includes(searchQuery);
      });
    }

    if (posts.length > 0) {
      setCachedPosts(cacheKey, posts);
    }

    res.setHeader('X-Data-Source', 'Live-API');
    return res.status(200).json(posts || []);
  } catch (error: any) {
    const status = error.response?.status || (error.status ? parseInt(error.status, 10) : 500);
    const statusText =
      error.response?.statusText ||
      (status === 400
        ? 'Bad Request'
        : status === 404
        ? 'Not Found'
        : status === 403
        ? 'Forbidden'
        : status === 401
        ? 'Unauthorized'
        : status === 429
        ? 'Too Many Requests'
        : status === 502
        ? 'Bad Gateway'
        : status === 504
        ? 'Gateway Timeout'
        : 'Internal Server Error');
    const message =
      error.response?.data?.message ||
      error.message ||
      `API fetch failed with HTTP status ${status}.`;
    console.error(`API Fetch Error (${status} - ${statusText}):`, message);

    const staleData = postsCache.get(cacheKey)?.data;
    if (staleData && staleData.length > 0) {
      res.setHeader('X-Data-Source', 'Stale-Cache');
      return res.status(200).json(staleData);
    }

    return res.status(status).json({
      error: 'Failed to fetch news',
      status,
      statusText,
      message,
      endpoint: error.endpoint || targetSource?.endpoint || `/api/posts?source=${source}&page=${page}`,
      method: error.method || 'GET',
      contentType: error.contentType || 'application/json',
      stage: error.stage || 'upstream',
      sourceId: String(source),
      timestamp: new Date().toISOString(),
      details: error.details || (error.response?.data
        ? JSON.stringify(error.response.data)
        : error.message),
    });
  }
}
