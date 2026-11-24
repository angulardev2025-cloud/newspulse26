import axios from 'axios';
import https from 'https';
import { NewsSourceFormat } from '@/components/data/newsSources';
import { normalizeFeedData } from './feedParser';
import { FetchOptions } from './wordpressFetcher';

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
  ciphers: 'DEFAULT@SECLEVEL=1:ALL',
});

function buildRestUrl(endpoint: string, page: number, format?: NewsSourceFormat): string {
  // RSS, News18, Cricket, Udayavani, Upstox, Liquide endpoints have exact query structures that shouldn't be mutated with ?page=1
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
      return `${endpoint}${separator}offset=${(page - 1) * 15}&limit=15`;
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
  const { format, skipDelay = false } = options;

  // Handle parameterized template URLs gracefully
  if (endpoint.includes('{') && endpoint.includes('}')) {
    const templateError: any = new Error(
      `Parameterized template URL (${endpoint}) requires runtime match/innings parameters.`
    );
    templateError.status = 400;
    throw templateError;
  }

  const url = buildRestUrl(endpoint, page, format);
  let data: any = null;

  try {
    const res = await axios.get(url, {
      httpsAgent,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'application/json, application/xml, text/xml, text/plain, */*',
      },
      timeout: 5500,
    });
    data = res.data;
  } catch (error: any) {
    // Smartly handle 403/errors: wait 3s before attempting proxy fallback unless skipped in aggregate batches
    if (!skipDelay) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }

    // 2. Fallback to Proxy 1 (AllOrigins)
    try {
      const proxyUrl1 = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
      const proxyRes1 = await axios.get(proxyUrl1, { timeout: 7000 });
      data = proxyRes1.data;
    } catch (proxyErr1: any) {
      // 3. Fallback to Proxy 2 (CorsProxy.io)
      try {
        const proxyUrl2 = `https://corsproxy.io/?${encodeURIComponent(url)}`;
        const proxyRes2 = await axios.get(proxyUrl2, { timeout: 7000 });
        data = proxyRes2.data;
      } catch (proxyErr2: any) {
        const errStatus =
          error.response?.status ||
          proxyErr1.response?.status ||
          proxyErr2.response?.status ||
          (error.code === 'ECONNABORTED' ? 504 : 502);
        const errMsg =
          error.response?.data?.message ||
          error.message ||
          proxyErr1.message ||
          proxyErr2.message ||
          'REST API feed request failed.';
        const fetchError: any = new Error(errMsg);
        fetchError.status = errStatus;
        fetchError.response = error.response || proxyErr1.response || proxyErr2.response;
        throw fetchError;
      }
    }
  }

  return normalizeFeedData(data, endpoint, format);
}
