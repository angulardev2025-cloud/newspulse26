import type { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';
import https from 'https';

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
  ciphers: 'DEFAULT@SECLEVEL=1:ALL',
});

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const targetUrl =
    req.method === 'POST'
      ? (req.body?.url as string)
      : (req.query?.url as string);

  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(200).json({
      status: 'ready',
      usage: 'POST { "url": "https://..." } or GET ?url=https://...',
      timestamp: new Date().toISOString(),
    });
  }

  if (!isSafeExternalUrl(targetUrl)) {
    return res.status(400).json({
      error: 'Invalid or restricted target URL',
      status: 400,
    });
  }

  try {
    const upstream = await axios.get(targetUrl, {
      httpsAgent,
      timeout: 8000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'application/json, application/xml, text/xml, text/plain, */*',
      },
    });

    res.setHeader('X-Proxy-Origin', 'internal-api-proxy');
    return res.status(200).json(upstream.data);
  } catch (err: any) {
    const status = err.response?.status || 502;
    return res.status(status).json({
      error: 'Proxy request failed',
      status,
      message: err.message || 'Upstream request failed',
      endpoint: targetUrl,
    });
  }
}
