/**
 * Shared API security utilities for both Vercel serverless functions (/api/*.ts)
 * and the Express server (server.ts):
 * - Origin-restricted CORS (never wildcard '*')
 * - Per-IP in-memory sliding-window rate limiting
 * - Body-size validation (aligned with Vercel's 4.5 MB request limit)
 */

export interface SecurityReqLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  ip?: string;
  body?: unknown;
}

export interface SecurityResLike {
  statusCode?: number;
  setHeader: (name: string, value: string | string[]) => void;
  end?: (body?: string) => void;
  status?: (code: number) => { json?: (data: any) => void; end?: (body?: string) => void };
}

export const DEFAULT_MAX_BODY_BYTES = Math.floor(4.2 * 1024 * 1024); // 4.2 MB safe margin under Vercel's 4.5 MB limit

function readHeader(req: SecurityReqLike, name: string): string {
  const val = req.headers?.[name] ?? req.headers?.[name.toLowerCase()];
  if (Array.isArray(val)) return String(val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

export function getClientIp(req: SecurityReqLike): string {
  const xff = readHeader(req, 'x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = readHeader(req, 'x-real-ip');
  if (realIp) return realIp;
  if (req.ip) return String(req.ip);
  return req.socket?.remoteAddress || 'unknown';
}

function getAllowedOrigins(req: SecurityReqLike): Set<string> {
  const allowed = new Set<string>();

  const envList = [
    process.env.APP_URL,
    process.env.SHARED_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ];

  for (const item of envList) {
    const trimmed = (item || '').trim().replace(/\/+$/, '');
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      allowed.add(parsed.origin.toLowerCase());
    } catch {
      // Ignore malformed env value
    }
  }

  // Same-origin host header (supports reverse proxies & preview environments)
  const host = readHeader(req, 'x-forwarded-host') || readHeader(req, 'host');
  const proto = readHeader(req, 'x-forwarded-proto') || 'https';
  if (host) {
    const cleanHost = host.split(',')[0].trim().toLowerCase();
    allowed.add(`https://${cleanHost}`);
    allowed.add(`http://${cleanHost}`);
    if (proto === 'http' || proto === 'https') {
      allowed.add(`${proto}://${cleanHost}`);
    }
  }

  // Local development origins
  allowed.add('http://localhost:3000');
  allowed.add('http://127.0.0.1:3000');

  return allowed;
}

export function isOriginAllowed(req: SecurityReqLike): { allowed: boolean; origin: string } {
  const origin = readHeader(req, 'origin');
  // Same-origin non-CORS requests or server-to-server requests omit Origin
  if (!origin) return { allowed: true, origin: '' };

  let normalized = '';
  try {
    normalized = new URL(origin).origin.toLowerCase();
  } catch {
    return { allowed: false, origin };
  }

  const allowlist = getAllowedOrigins(req);
  if (allowlist.has(normalized)) {
    return { allowed: true, origin: normalized };
  }

  return { allowed: false, origin: normalized };
}

function sendError(res: SecurityResLike, status: number, payload: Record<string, unknown>) {
  res.setHeader('Content-Type', 'application/json');
  if (typeof res.status === 'function') {
    const s = res.status(status);
    if (typeof s?.json === 'function') {
      s.json(payload);
      return;
    }
    if (typeof s?.end === 'function') {
      s.end(JSON.stringify(payload));
      return;
    }
  }
  res.statusCode = status;
  res.end?.(JSON.stringify(payload));
}

export function applyCorsHeaders(
  req: SecurityReqLike,
  res: SecurityResLike,
  allowedMethods = 'POST, OPTIONS'
): boolean {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Vary', 'Origin');

  const { allowed, origin } = isOriginAllowed(req);
  if (origin && allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', allowedMethods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    if (origin && !allowed) {
      sendError(res, 403, { error: 'Origin not allowed.' });
      return false;
    }
    if (typeof res.status === 'function') {
      const s = res.status(204);
      if (s.end) s.end();
      else res.end?.();
    } else {
      res.statusCode = 204;
      res.end?.();
    }
    return false;
  }

  if (origin && !allowed) {
    sendError(res, 403, { error: 'Cross-origin request blocked by CORS policy.' });
    return false;
  }

  return true;
}

// ── Per-IP Sliding-Window Rate Limiter ───────────────────────────────────────

interface RateBucketEntry {
  timestamps: number[];
}

const rateStore = new Map<string, RateBucketEntry>();
let lastPruneAt = Date.now();

function pruneRateStore(now: number, maxWindowMs: number) {
  if (now - lastPruneAt < 60_000 && rateStore.size < 2000) return;
  lastPruneAt = now;
  const cutoff = now - maxWindowMs;
  for (const [k, entry] of rateStore.entries()) {
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
    if (entry.timestamps.length === 0) rateStore.delete(k);
  }
}

export function enforceRateLimit(
  req: SecurityReqLike,
  res: SecurityResLike,
  opts: { bucket: string; max: number; windowMs: number }
): boolean {
  const now = Date.now();
  pruneRateStore(now, Math.max(opts.windowMs, 120_000));

  const ip = getClientIp(req);
  const key = `${opts.bucket}:${ip}`;
  const cutoff = now - opts.windowMs;

  const entry = rateStore.get(key) || { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  const remaining = Math.max(0, opts.max - entry.timestamps.length);
  res.setHeader('X-RateLimit-Limit', String(opts.max));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining - 1)));

  if (entry.timestamps.length >= opts.max) {
    const oldest = entry.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.setHeader('X-RateLimit-Remaining', '0');
    sendError(res, 429, {
      error: `Too many requests. Please wait ${retryAfterSec}s and try again.`,
      retryAfterSeconds: retryAfterSec,
    });
    return false;
  }

  entry.timestamps.push(now);
  rateStore.set(key, entry);
  return true;
}

// ── Request Body Size Validation ─────────────────────────────────────────────

export function checkContentLength(
  req: SecurityReqLike,
  res: SecurityResLike,
  maxBytes = DEFAULT_MAX_BODY_BYTES
): boolean {
  const rawLen = readHeader(req, 'content-length');
  if (rawLen) {
    const parsed = Number(rawLen);
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
      sendError(res, 413, {
        error: `Request payload is too large (max ${limitMb} MB). Try attaching fewer or smaller images/pages.`,
      });
      return false;
    }
  }
  return true;
}

export async function readBoundedJsonBody<T = Record<string, any>>(
  req: SecurityReqLike & {
    on?: (event: string, listener: (chunk: any) => void) => void;
    destroy?: () => void;
  },
  maxBytes = DEFAULT_MAX_BODY_BYTES
): Promise<T> {
  if (req.body && typeof req.body === 'object') {
    const size = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (size > maxBytes) {
      const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
      const err: any = new Error(`Request payload exceeds ${limitMb} MB limit.`);
      err.statusCode = 413;
      throw err;
    }
    return req.body as T;
  }
  if (typeof req.body === 'string') {
    const size = Buffer.byteLength(req.body, 'utf8');
    if (size > maxBytes) {
      const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
      const err: any = new Error(`Request payload exceeds ${limitMb} MB limit.`);
      err.statusCode = 413;
      throw err;
    }
    return (req.body.trim() ? JSON.parse(req.body) : {}) as T;
  }

  const chunks: Buffer[] = [];
  let total = 0;

  await new Promise<void>((resolve, reject) => {
    if (!req.on) {
      resolve();
      return;
    }
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.byteLength;
      if (total > maxBytes) {
        settled = true;
        const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
        const err: any = new Error(`Request payload exceeds ${limitMb} MB limit.`);
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}
