import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { enforceRateLimit } from './_security.ts';

/**
 * Paddle Billing v2 Webhook Handler (/api/paddle-webhook)
 *
 * Verifies the `Paddle-Signature` header (`ts=<unix>;h1=<hex_hmac_sha256>`)
 * using `process.env.PADDLE_WEBHOOK_SECRET` and timing-safe comparison.
 *
 * Handled events:
 * - subscription.activated / subscription.created / subscription.updated / transaction.completed
 * - subscription.canceled / subscription.past_due / subscription.paused
 *
 * Optional: Configure `PADDLE_WEBHOOK_SECRET` in Vercel / host environment variables.
 */

const MAX_WEBHOOK_BYTES = 512 * 1024; // 512 KB
const SIGNATURE_TOLERANCE_SECONDS = 300; // 5 minutes replay protection

export interface PaddleWebhookVerification {
  valid: boolean;
  reason?: string;
}

export function verifyPaddleSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string
): PaddleWebhookVerification {
  if (!secret) return { valid: false, reason: 'missing-secret' };
  if (!signatureHeader) return { valid: false, reason: 'missing-signature' };

  const parts = signatureHeader.split(';').map((p) => p.trim());
  let ts = '';
  const hashes: string[] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 'ts') ts = val;
    if (key === 'h1' && val) hashes.push(val);
  }

  if (!ts || hashes.length === 0) {
    return { valid: false, reason: 'malformed-signature' };
  }

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, reason: 'invalid-timestamp' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > SIGNATURE_TOLERANCE_SECONDS) {
    return { valid: false, reason: 'timestamp-expired' };
  }

  const signedPayload = `${ts}:${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');

  for (const candidate of hashes) {
    if (!/^[0-9a-fA-F]+$/.test(candidate)) continue;
    const candidateBuf = Buffer.from(candidate, 'hex');
    if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
      return { valid: true };
    }
  }

  return { valid: false, reason: 'signature-mismatch' };
}

export interface NormalizedPaddleEvent {
  eventType: string;
  eventId: string;
  firebaseUid: string | null;
  userEmail: string | null;
  subscriptionId: string | null;
  customerId: string | null;
  tier: 'pro' | 'free';
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'none';
  renewsAt: string | null;
}

export function normalizePaddleEvent(payload: Record<string, any>): NormalizedPaddleEvent {
  const eventType = String(payload?.event_type || 'unknown');
  const eventId = String(payload?.event_id || '');
  const data = (payload?.data || {}) as Record<string, any>;
  const customData = (data?.custom_data || {}) as Record<string, any>;

  const firebaseUid = typeof customData.firebaseUid === 'string' ? customData.firebaseUid.trim() : null;
  const userEmail =
    typeof customData.userEmail === 'string'
      ? customData.userEmail.trim().toLowerCase()
      : typeof data?.customer?.email === 'string'
        ? data.customer.email.trim().toLowerCase()
        : null;

  const subscriptionId =
    typeof data?.subscription_id === 'string'
      ? data.subscription_id
      : eventType.startsWith('subscription.') && typeof data?.id === 'string'
        ? data.id
        : null;

  const customerId = typeof data?.customer_id === 'string' ? data.customer_id : null;
  const renewsAt =
    typeof data?.next_billed_at === 'string'
      ? data.next_billed_at
      : typeof data?.current_billing_period?.ends_at === 'string'
        ? data.current_billing_period.ends_at
        : null;

  let status: NormalizedPaddleEvent['status'] = 'none';
  let tier: 'pro' | 'free' = 'free';

  if (
    eventType === 'subscription.activated' ||
    eventType === 'subscription.created' ||
    eventType === 'transaction.completed' ||
    (eventType === 'subscription.updated' && data?.status === 'active')
  ) {
    status = 'active';
    tier = 'pro';
  } else if (eventType === 'subscription.trialing' || data?.status === 'trialing') {
    status = 'trialing';
    tier = 'pro';
  } else if (eventType === 'subscription.past_due' || data?.status === 'past_due') {
    status = 'past_due';
    tier = 'free';
  } else if (
    eventType === 'subscription.canceled' ||
    eventType === 'subscription.paused' ||
    data?.status === 'canceled'
  ) {
    status = 'canceled';
    tier = 'free';
  }

  return {
    eventType,
    eventId,
    firebaseUid,
    userEmail,
    subscriptionId,
    customerId,
    tier,
    status,
    renewsAt,
  };
}

export async function executePaddleWebhook(
  rawBody: string,
  signatureHeader: string
): Promise<{ status: number; payload: Record<string, unknown> }> {
  const secret = (process.env.PADDLE_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    return {
      status: 503,
      payload: {
        error: 'Paddle webhook secret is not configured on this server yet.',
      },
    };
  }

  const verification = verifyPaddleSignature(rawBody, signatureHeader, secret);
  if (!verification.valid) {
    return {
      status: 401,
      payload: {
        error: `Invalid Paddle webhook signature (${verification.reason || 'failed'}).`,
      },
    };
  }

  let parsed: Record<string, any>;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { status: 400, payload: { error: 'Malformed JSON body.' } };
  }

  const normalized = normalizePaddleEvent(parsed);

  // Event verified & normalized. When deploying with a server-side Firestore worker/sync,
  // update `userSubscriptions/{firebaseUid}` using the normalized fields.
  return {
    status: 200,
    payload: {
      received: true,
      eventId: normalized.eventId,
      eventType: normalized.eventType,
      tier: normalized.tier,
      status: normalized.status,
    },
  };
}

async function readRawBody(req: IncomingMessage & { rawBody?: string; body?: any }): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');

  const chunks: Buffer[] = [];
  let total = 0;

  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      total += buf.byteLength;
      if (total > MAX_WEBHOOK_BYTES) {
        const err: any = new Error('Webhook payload exceeds 512 KB limit.');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve());
    req.on('error', reject);
  });

  if (chunks.length > 0) return Buffer.concat(chunks).toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  return '';
}

export default async function handler(
  req: IncomingMessage & { rawBody?: string; body?: any },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed. Use POST /api/paddle-webhook.' }));
    return;
  }

  if (!enforceRateLimit(req as any, res as any, { bucket: 'paddle-webhook', max: 120, windowMs: 60_000 })) {
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const sigHeader = req.headers['paddle-signature'];
    const signature = Array.isArray(sigHeader) ? sigHeader[0] || '' : sigHeader || '';
    const result = await executePaddleWebhook(rawBody, signature);
    res.statusCode = result.status;
    res.end(JSON.stringify(result.payload));
  } catch (err: any) {
    res.statusCode = err?.statusCode === 413 ? 413 : 400;
    res.end(JSON.stringify({ error: err?.message || 'Unable to process Paddle webhook.' }));
  }
}
