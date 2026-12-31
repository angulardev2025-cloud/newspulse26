import { NextApiRequest, NextApiResponse } from 'next';
import { readableNewsSources } from '../../components/data/newsSources';
import { fetchWordPress } from '../../lib/fetchers/wordpressFetcher';
import { fetchRest } from '../../lib/fetchers/restFetcher';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const seenEndpoints = new Set<string>();
    const activeSources = readableNewsSources.filter((s) => {
      if (s.id === 'all' || !s.endpoint) return false;
      if (s.endpoint.includes('{') && s.endpoint.includes('}')) return false;
      const key = s.endpoint.toLowerCase();
      if (seenEndpoints.has(key)) return false;
      seenEndpoints.add(key);
      return true;
    });

    const latestPosts: Array<{ sourceId: string; latestPost: any | null }> = [];
    const MAX_CONCURRENCY = 12;
    const PER_SOURCE_TIMEOUT_MS = 6000;
    const deadlineAt = Date.now() + 16000;
    let nextIdx = 0;

    const workers = Array.from({ length: Math.min(MAX_CONCURRENCY, activeSources.length) }, async () => {
      while (nextIdx < activeSources.length && Date.now() < deadlineAt) {
        const source = activeSources[nextIdx++];
        try {
          const posts =
            source.type === 'wordpress'
              ? await fetchWordPress(source.endpoint, 1, {
                  format: source.format,
                  perPage: 10,
                  sourceId: source.id,
                  sourceName: source.sourceName || source.name,
                  language: source.language,
                  category: source.category,
                  timeoutMs: PER_SOURCE_TIMEOUT_MS,
                })
              : await fetchRest(source.endpoint, 1, {
                  format: source.format,
                  perPage: 10,
                  sourceId: source.id,
                  sourceName: source.sourceName || source.name,
                  language: source.language,
                  category: source.category,
                  timeoutMs: PER_SOURCE_TIMEOUT_MS,
                });

          latestPosts.push({
            sourceId: source.id,
            latestPost: posts.length > 0 ? posts[0] : null,
          });
        } catch (error: any) {
          console.error(`Fetch failed for ${source.id}: ${error.message}`);
          latestPosts.push({
            sourceId: source.id,
            latestPost: null,
          });
        }
      }
    });

    await Promise.all(workers);

    return res.status(200).json(latestPosts);
  } catch (error: any) {
    const status = error.response?.status || 500;
    console.error('Sources Latest API Error:', error.message || error);
    return res.status(status).json({
      error: 'Failed to fetch latest posts',
      status,
      statusText: 'Internal Server Error',
      message: error.message || 'An unexpected error occurred while querying latest source posts.',
      endpoint: '/api/sources-latest',
      timestamp: new Date().toISOString(),
    });
  }
}
