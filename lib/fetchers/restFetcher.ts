import { buildSourceEndpoint, normalizeFeedData } from './feedParser';
import { serverProxyFetch, isSafeExternalUrl } from './serverProxy';
import { ApiError } from './wordpressCore';
import { FetchOptions } from './wordpressFetcher';

export async function fetchRest(
  endpoint: string,
  page: number,
  options: FetchOptions = {}
) {
  const {
    format,
    perPage = 10,
    sourceId = 'rest',
    sourceName = 'News Feed',
    language = 'en',
    category = 'News',
    timeoutMs,
  } = options;

  if (endpoint.includes('{') && endpoint.includes('}')) {
    throw new ApiError({
      message: `Parameterized template URL (${endpoint}) requires runtime match/innings parameters.`,
      status: 400,
      endpoint,
      method: 'GET',
      stage: 'config',
    });
  }

  const url = buildSourceEndpoint(endpoint, page, perPage, format);
  if (!isSafeExternalUrl(url)) {
    throw new ApiError({
      message: 'Invalid or restricted REST endpoint URL',
      status: 400,
      endpoint: url,
      method: 'GET',
      stage: 'config',
    });
  }

  const result = await serverProxyFetch(url, timeoutMs ? { timeoutMs } : undefined);
  if (result.status !== 200) {
    throw new ApiError({
      message: result.error || `Upstream REST endpoint returned HTTP ${result.status}`,
      status: result.status,
      endpoint: url,
      method: 'GET',
      contentType: result.contentType,
      details: result.body ? result.body.slice(0, 400) : undefined,
      stage: 'proxy',
    });
  }

  const posts = normalizeFeedData(result.body, url, format);
  return posts.map((post) => ({
    ...post,
    author: post.author || post._embedded?.author?.[0]?.name || 'Staff Reporter',
    category: post.category || category || 'News',
    sourceId,
    sourceName,
    language,
  }));
}
