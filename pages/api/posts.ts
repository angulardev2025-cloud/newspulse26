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
              skipDelay: false,
            })
          : await fetchRest(targetSource.endpoint, pageNum, {
              format: targetSource.format,
              skipDelay: false,
            });

      posts = (fetched || []).map((item: any) => ({
        ...item,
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
        if (seenEndpoints.has(s.endpoint)) return false;
        seenEndpoints.add(s.endpoint);
        return true;
      });

      let totalFailed = 0;
      let lastErr: any = null;

      const results = await Promise.all(
        activeSources.map(async (s) => {
          try {
            const fetched =
              s.type === 'wordpress'
                ? await fetchWordPress(s.endpoint, pageNum, {
                    format: s.format,
                    skipDelay: true,
                  })
                : await fetchRest(s.endpoint, pageNum, {
                    format: s.format,
                    skipDelay: true,
                  });

            if (!Array.isArray(fetched)) return [];

            return fetched.map((item: any) => ({
              ...item,
              customSourceName: s.kannadaName || s.name,
              customSourceId: s.id,
              customSourceLogo: s.logo,
              customCategory: s.category,
              customDomainBadge: extractDomainBadge(s.endpoint || item.link),
            }));
          } catch (err: any) {
            totalFailed++;
            lastErr = err;
            return [];
          }
        })
      );

      const allFetched = results
        .flat()
        .filter((item): item is any => Boolean(item && item.date && item.title?.rendered));

      if (allFetched.length === 0 && totalFailed === activeSources.length && lastErr) {
        throw lastErr;
      }

      posts = allFetched.sort((a, b) => {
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
      endpoint: targetSource?.endpoint || `/api/posts?source=${source}&page=${page}`,
      sourceId: String(source),
      timestamp: new Date().toISOString(),
      details: error.response?.data
        ? JSON.stringify(error.response.data)
        : error.stack || error.message,
    });
  }
}
