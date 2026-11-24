import axios from 'axios';
import https from 'https';
import { NewsSourceFormat } from '@/components/data/newsSources';
import { normalizeFeedData } from './feedParser';

// Custom HTTPS Agent to handle legacy SSL ciphers and prevent EPROTO / SSL alert 80 errors
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
  ciphers: 'DEFAULT@SECLEVEL=1:ALL',
});

export interface FetchOptions {
  format?: NewsSourceFormat;
  skipDelay?: boolean;
}

function buildWordPressUrl(endpoint: string, page: number): string {
  try {
    const parsed = new URL(endpoint);
    if (!parsed.searchParams.has('per_page')) {
      parsed.searchParams.set('per_page', '15');
    }
    parsed.searchParams.set('page', String(page));
    if (!parsed.searchParams.has('_embed')) {
      parsed.searchParams.set('_embed', 'true');
    }
    return parsed.toString();
  } catch {
    if (endpoint.includes('?')) {
      let url = endpoint;
      if (!url.includes('per_page=')) url += '&per_page=15';
      if (!url.includes('page=')) url += `&page=${page}`;
      else url = url.replace(/page=\d+/, `page=${page}`);
      return url;
    }
    return `${endpoint}?per_page=15&page=${page}&_embed=true`;
  }
}

export async function fetchWordPress(
  endpoint: string,
  page: number,
  options: FetchOptions = {}
) {
  const url = buildWordPressUrl(endpoint, page);
  const { format = 'WP', skipDelay = false } = options;

  let data: any = null;

  // 1. Try direct axios request
  try {
    const res = await axios.get(url, {
      httpsAgent,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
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
          'WordPress feed request failed.';
        const fetchError: any = new Error(errMsg);
        fetchError.status = errStatus;
        fetchError.response = error.response || proxyErr1.response || proxyErr2.response;
        throw fetchError;
      }
    }
  }

  return normalizeFeedData(data, endpoint, format);
}
