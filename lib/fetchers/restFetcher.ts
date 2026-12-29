import { NewsSourceFormat } from '@/components/data/newsSources';
import { normalizeFeedData } from './feedParser';
import { serverProxyFetch, isSafeExternalUrl } from './serverProxy';
import { ApiError } from './wordpressCore';
import { FetchOptions } from './wordpressFetcher';

function buildRestUrl(endpoint: string, page: number, format?: NewsSourceFormat): string {
  if (
    format === 'RSS' ||
    format === 'NEWS18' ||
    format === 'CRICKET' ||
    format === 'UDAYAVANI' ||
    format === 'UPSTOX' ||
    format === 'LIQUIDE' ||
    format === 'QUINTYPE'
  ) {
    if (format === 'QUINTYPE' && page > 1) {
      const separator = endpoint.includes('?') ? '&' : '?';
      return `${endpoint}${separator}offset=${(page - 1) * 10}&limit=10`;
    }
    return endpoint;
  }

  if (page <= 1) return endpoint;
  const separator = endpoint.includes('?') ? '&' : '?';
  return endpoint.includes('page=')
    ? endpoint.replace(/page=\d+/, `page=${page}`)
    : `${endpoint}${separator}page=${page}`;
}

export async function fetchRest(
  endpoint: string,
  page: number,
  options: FetchOptions = {}
) {
  const { format } = options;

  if (endpoint.includes('{') && endpoint.includes('}')) {
    throw new ApiError({
      message: `Parameterized template URL (${endpoint}) requires runtime match/innings parameters.`,
      status: 400,
      endpoint,
      method: 'GET',
      stage: 'config',
    });
  }

  const url = buildRestUrl(endpoint, page, format);
  if (!isSafeExternalUrl(url)) {
    throw new ApiError({
      message: 'Invalid or restricted REST endpoint URL',
      status: 400,
      endpoint: url,
      method: 'GET',
      stage: 'config',
    });
  }

  const result = await serverProxyFetch(url);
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

  return normalizeFeedData(result.body, url, format);
}
