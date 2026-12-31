import type { NextApiRequest, NextApiResponse } from 'next';
import { isSafeExternalUrl, serverProxyFetch } from '@/lib/fetchers/serverProxy';
import { isWordPressJsonEndpoint, isHtmlPayload } from '@/lib/fetchers/wordpressCore';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET' && !req.query?.url) {
    return res.status(200).json({
      status: 'ready',
      usage: 'POST /api/proxy with JSON body { "url": "https://..." }',
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', 'POST, GET');
    return res.status(405).json({
      error: 'Method not allowed',
      message: 'Use POST /api/proxy with { "url": "https://..." }',
      status: 405,
    });
  }

  let rawBody = req.body;
  if (req.method === 'POST' && typeof rawBody === 'string') {
    try {
      rawBody = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({
        error: 'Invalid JSON request body',
        message: 'Request body must be valid JSON containing { "url": "https://..." }',
        status: 400,
      });
    }
  }

  const targetUrl =
    req.method === 'POST'
      ? (rawBody?.url as unknown)
      : (req.query?.url as unknown);

  if (!targetUrl || typeof targetUrl !== 'string' || !targetUrl.trim()) {
    return res.status(400).json({
      error: 'Missing target URL',
      message: 'Provide a valid http or https URL in { "url": "..." }',
      status: 400,
    });
  }

  const cleanUrl = targetUrl.trim();
  if (!isSafeExternalUrl(cleanUrl)) {
    return res.status(400).json({
      error: 'Invalid or restricted target URL',
      message: 'Only public http:// and https:// URLs are permitted.',
      status: 400,
      endpoint: cleanUrl,
    });
  }

  try {
    const result = await serverProxyFetch(cleanUrl);
    const isWpJson = isWordPressJsonEndpoint(cleanUrl);

    if (result.cached) {
      res.setHeader('X-Proxy-Cache', 'HIT');
    } else {
      res.setHeader('X-Proxy-Cache', 'MISS');
    }
    res.setHeader('X-Proxy-Origin', 'internal-api-proxy');
    if (result.profileUsed) {
      res.setHeader('X-Proxy-Profile', result.profileUsed);
    }
    res.setHeader('Cache-Control', 'no-store');

    if (result.status === 200) {
      if (isHtmlPayload(result.contentType, result.body)) {
        const msg = isWpJson
          ? 'Upstream WordPress endpoint returned an HTML block page'
          : 'Upstream API endpoint returned an HTML block page';
        return res.status(502).json({
          error: msg,
          message: msg,
          status: 502,
          endpoint: cleanUrl,
          contentType: result.contentType || 'text/html',
        });
      }

      const contentType = result.contentType || 'application/json; charset=utf-8';
      res.setHeader('Content-Type', contentType);
      return res.status(200).send(result.body);
    }

    // Reject HTML block pages on upstream routes with HTTP 502 JSON
    if (
      result.error === 'Upstream WordPress endpoint returned an HTML block page' ||
      result.error === 'Upstream API endpoint returned an HTML block page'
    ) {
      return res.status(502).json({
        error: result.error,
        message: result.error,
        status: 502,
        endpoint: cleanUrl,
        contentType: result.contentType || 'text/html',
        details: result.body.slice(0, 300),
      });
    }

    // Forward real upstream error status codes as structured JSON
    const safeStatus = result.status >= 400 && result.status <= 599 ? result.status : 502;
    return res.status(safeStatus).json({
      error: result.error || `Upstream request failed with HTTP ${safeStatus}`,
      message: result.error || `Upstream endpoint returned HTTP ${safeStatus}`,
      status: safeStatus,
      endpoint: cleanUrl,
      contentType: result.contentType || 'application/json',
      details: result.body ? result.body.slice(0, 400) : undefined,
    });
  } catch (err: any) {
    return res.status(502).json({
      error: 'Proxy request failed',
      message: err?.message || 'Unexpected error executing proxy request',
      status: 502,
      endpoint: cleanUrl,
      contentType: 'application/json',
    });
  }
}
