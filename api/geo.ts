import { applyCorsHeaders, enforceRateLimit } from './_security.js';

const DISALLOWED_SENTINELS = new Set(['XX', 'ZZ', 'T1', 'A1', 'A2', 'O1']);

function readHeaderValue(
  headers: Record<string, string | string[] | undefined> | undefined,
  key: string
): string {
  if (!headers) return '';
  const raw = headers[key] ?? headers[key.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Extracts a validated ISO 3166-1 alpha-2 country code from server/edge request headers
 * (e.g. Vercel's `x-vercel-ip-country`). Returns `null` when absent or unknown so callers
 * omit `address.countryCode` and let `Paddle.PricePreview()` auto-detect from visitor IP.
 */
export function extractVisitorCountry(
  headers: Record<string, string | string[] | undefined> | undefined
): string | null {
  const candidates = [
    readHeaderValue(headers, 'x-vercel-ip-country'),
    readHeaderValue(headers, 'cf-ipcountry'),
    readHeaderValue(headers, 'x-appengine-country'),
    readHeaderValue(headers, 'x-country-code'),
  ];

  for (const candidate of candidates) {
    const normalized = candidate.toUpperCase();
    if (/^[A-Z]{2}$/.test(normalized) && !DISALLOWED_SENTINELS.has(normalized)) {
      return normalized;
    }
  }

  return null;
}

export default async function handler(req: any, res: any) {
  if (!applyCorsHeaders(req, res, 'GET, OPTIONS')) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!enforceRateLimit(req, res, { bucket: 'geo', max: 120, windowMs: 60_000 })) return;

  res.setHeader('Cache-Control', 'no-store, private');
  res.status(200).json({
    countryCode: extractVisitorCountry(req.headers),
  });
}
