import { doc, getDoc } from 'firebase/firestore';
import {
  initializePaddle,
  type Environments as PaddleEnvironment,
  type Paddle,
  type PaddleEventData,
  type PricePreviewParams,
} from '@paddle/paddle-js';
import { PRICING_TIERS, isValidPaddlePriceId } from '../constants/pricingTiers';
import { db } from '../firebase';

export type PlanTier = 'free' | 'pro';

export interface SubscriptionState {
  tier: PlanTier;
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'none';
  priceLabel: string;
  renewsAt?: string | null;
  paddleSubscriptionId?: string | null;
  paddleCustomerId?: string | null;
  isAdminPreview?: boolean;
  source: 'firestore' | 'admin-preview' | 'default';
}

/**
 * Master toggle for Paddle paid tiers & free-tier gates.
 * Set to `true` when ready to enable live Paddle billing again.
 */
export const BILLING_ENABLED = false;

export const PRO_PRICE_USD_YEAR = 2;
export const PRO_PRICE_LABEL = BILLING_ENABLED ? '$2 / year' : 'Free';
export const FREE_DAILY_AI_CHAT_LIMIT = 3;
export const FREE_COVER_STUDIO_DOC_LIMIT = 3;

export const ADMIN_EMAIL = 'atifubedsoomro@gmail.com';

const CHAT_QUOTA_KEY = 'paperlink_ai_chat_quota_v1';
const STUDIO_GEN_KEY = 'paperlink_studio_gen_count_v1';
const ADMIN_PREVIEW_KEY = 'paperlink_admin_pro_preview_v1';

interface DailyQuotaRecord {
  date: string; // YYYY-MM-DD (UTC)
  used: number;
}

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export function getAdminProPreview(email?: string | null): boolean {
  if (!isAdminEmail(email)) return false;
  try {
    return window.localStorage.getItem(ADMIN_PREVIEW_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAdminProPreview(email: string | null | undefined, enabled: boolean): void {
  if (!isAdminEmail(email)) return;
  try {
    if (enabled) {
      window.localStorage.setItem(ADMIN_PREVIEW_KEY, 'true');
    } else {
      window.localStorage.removeItem(ADMIN_PREVIEW_KEY);
    }
    window.dispatchEvent(new CustomEvent('paperlink:subscription-changed'));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export async function fetchUserSubscription(
  uid?: string | null,
  email?: string | null
): Promise<SubscriptionState> {
  if (!BILLING_ENABLED) {
    return {
      tier: 'pro',
      status: 'active',
      priceLabel: 'Free',
      source: 'default',
    };
  }

  if (isAdminEmail(email) && getAdminProPreview(email)) {
    return {
      tier: 'pro',
      status: 'active',
      priceLabel: PRO_PRICE_LABEL,
      isAdminPreview: true,
      source: 'admin-preview',
    };
  }

  if (uid) {
    try {
      const snap = await getDoc(doc(db, 'userSubscriptions', uid));
      if (snap.exists()) {
        const data = snap.data() as Record<string, any>;
        const rawStatus = String(data.status || 'none');
        const active =
          (data.tier === 'pro' || data.plan === 'pro') &&
          (rawStatus === 'active' || rawStatus === 'trialing');
        return {
          tier: active ? 'pro' : 'free',
          status: (rawStatus as SubscriptionState['status']) || 'none',
          priceLabel: PRO_PRICE_LABEL,
          renewsAt: typeof data.renewsAt === 'string' ? data.renewsAt : null,
          paddleSubscriptionId:
            typeof data.paddleSubscriptionId === 'string' ? data.paddleSubscriptionId : null,
          paddleCustomerId:
            typeof data.paddleCustomerId === 'string' ? data.paddleCustomerId : null,
          source: 'firestore',
        };
      }
    } catch {
      // Fall back gracefully to free if rules/offline deny read
    }
  }

  return {
    tier: 'free',
    status: 'none',
    priceLabel: PRO_PRICE_LABEL,
    source: 'default',
  };
}

// ── Daily PaperLink AI Chat Quota (3 free messages/day) ──────────────────────

export function getDailyAiChatUsage(): { used: number; limit: number; remaining: number; date: string } {
  const today = getTodayUtcKey();
  try {
    const raw = window.localStorage.getItem(CHAT_QUOTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyQuotaRecord;
      if (parsed && parsed.date === today && typeof parsed.used === 'number' && parsed.used >= 0) {
        const used = Math.floor(parsed.used);
        return {
          used,
          limit: FREE_DAILY_AI_CHAT_LIMIT,
          remaining: Math.max(0, FREE_DAILY_AI_CHAT_LIMIT - used),
          date: today,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    used: 0,
    limit: FREE_DAILY_AI_CHAT_LIMIT,
    remaining: FREE_DAILY_AI_CHAT_LIMIT,
    date: today,
  };
}

export function incrementDailyAiChatUsage(): { used: number; remaining: number } {
  const current = getDailyAiChatUsage();
  const nextUsed = current.used + 1;
  try {
    window.localStorage.setItem(
      CHAT_QUOTA_KEY,
      JSON.stringify({ date: current.date, used: nextUsed } satisfies DailyQuotaRecord)
    );
  } catch {
    // Ignore storage errors
  }
  return {
    used: nextUsed,
    remaining: Math.max(0, FREE_DAILY_AI_CHAT_LIMIT - nextUsed),
  };
}

// ── Cover Studio Free Document Quota (3 documents in Free version) ───────────

export function getCoverStudioGenCount(savedDocCount = 0): number {
  let localCount = 0;
  try {
    const raw = window.localStorage.getItem(STUDIO_GEN_KEY);
    const parsed = Number(raw || 0);
    if (Number.isFinite(parsed) && parsed > 0) localCount = Math.floor(parsed);
  } catch {
    // Ignore storage errors
  }
  return Math.max(localCount, Math.max(0, savedDocCount));
}

export function incrementCoverStudioGenCount(): number {
  const next = getCoverStudioGenCount(0) + 1;
  try {
    window.localStorage.setItem(STUDIO_GEN_KEY, String(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function canUseCoverStudioGeneration(isPro: boolean, savedDocCount = 0): {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
} {
  const used = getCoverStudioGenCount(savedDocCount);
  if (isPro) {
    return { allowed: true, used, limit: Infinity, remaining: Infinity };
  }
  return {
    allowed: used < FREE_COVER_STUDIO_DOC_LIMIT,
    used,
    limit: FREE_COVER_STUDIO_DOC_LIMIT,
    remaining: Math.max(0, FREE_COVER_STUDIO_DOC_LIMIT - used),
  };
}

// ── @paddle/paddle-js Client Checkout & PricePreview Helpers ───────────────

export interface PaddlePublicConfig {
  clientToken: string;
  priceId: string;
  environment: PaddleEnvironment | null;
  rawEnvironment: string;
  isConfigured: boolean;
  hasClientToken: boolean;
  configError: string | null;
}

export interface PaddleFormattedPrice {
  priceId: string;
  currencyCode: string;
  formattedTotals: {
    subtotal: string;
    discount: string;
    tax: string;
    total: string;
  };
  taxRate: string;
}

let paddleInstancePromise: Promise<Paddle> | null = null;
let activeCheckoutCompletedCb: (() => void) | null = null;

/**
 * Reads Paddle public configuration from Vite env vars.
 * Never silently defaults `VITE_PADDLE_ENV` — surfaces an explicit `configError` if unset or mismatched.
 */
export function getPaddlePublicConfig(): PaddlePublicConfig {
  const env = ((import.meta as any).env || {}) as Record<string, string | undefined>;
  const clientToken = String(env.VITE_PADDLE_CLIENT_TOKEN || '').trim();
  const proTier = PRICING_TIERS.find((t) => t.name === 'Pro');
  const priceId = String(
    env.VITE_PADDLE_PRICE_PRO_YEAR || env.VITE_PADDLE_PRICE_ID || proTier?.priceId.year || ''
  ).trim();
  const rawEnvironment = String(env.VITE_PADDLE_ENV || '').trim().toLowerCase();

  let environment: PaddleEnvironment | null = null;
  let configError: string | null = null;

  if (!rawEnvironment) {
    configError =
      'VITE_PADDLE_ENV is not set. Set VITE_PADDLE_ENV="production" (for live) or "sandbox" in your environment variables.';
  } else if (rawEnvironment === 'production' || rawEnvironment === 'sandbox') {
    environment = rawEnvironment;
  } else {
    configError = `Invalid VITE_PADDLE_ENV "${rawEnvironment}". Expected "production" or "sandbox".`;
  }

  if (!configError && !clientToken) {
    configError =
      environment === 'production'
        ? 'VITE_PADDLE_CLIENT_TOKEN is not set. Add your live client-side token (prefixed "live_") in your environment variables.'
        : 'VITE_PADDLE_CLIENT_TOKEN is not set. Add your sandbox client-side token (prefixed "test_") in your environment variables.';
  } else if (!configError && environment === 'production' && !clientToken.startsWith('live_')) {
    configError =
      'VITE_PADDLE_ENV is "production", so VITE_PADDLE_CLIENT_TOKEN must be a live token prefixed with "live_".';
  } else if (!configError && environment === 'sandbox' && !clientToken.startsWith('test_')) {
    configError =
      'VITE_PADDLE_ENV is "sandbox", so VITE_PADDLE_CLIENT_TOKEN must be a sandbox token prefixed with "test_".';
  }

  const hasClientToken = Boolean(clientToken && environment && !configError);

  return {
    clientToken,
    priceId,
    environment,
    rawEnvironment,
    isConfigured: Boolean(hasClientToken && isValidPaddlePriceId(priceId)),
    hasClientToken,
    configError,
  };
}

export async function getPaddleClient(onCompleted?: () => void): Promise<Paddle> {
  const cfg = getPaddlePublicConfig();
  if (cfg.configError || !cfg.environment || !cfg.clientToken) {
    throw new Error(cfg.configError || 'Paddle client is not configured.');
  }

  if (onCompleted) {
    activeCheckoutCompletedCb = onCompleted;
  }

  if (!paddleInstancePromise) {
    paddleInstancePromise = initializePaddle({
      environment: cfg.environment,
      token: cfg.clientToken,
      eventCallback: (event: PaddleEventData) => {
        if (event?.name === 'checkout.completed') {
          activeCheckoutCompletedCb?.();
        }
      },
    }).then((instance) => {
      if (!instance) {
        paddleInstancePromise = null;
        throw new Error('Paddle.js failed to initialize. Check your connection or script blockers.');
      }
      return instance;
    }).catch((err) => {
      paddleInstancePromise = null;
      throw err;
    });
  }

  return paddleInstancePromise;
}

/**
 * Fetches visitor's ISO 3166-1 alpha-2 country code detected server-side from request headers
 * (e.g. `x-vercel-ip-country`). Returns `null` when absent so callers omit `address` and let
 * `Paddle.PricePreview()` auto-detect from visitor IP.
 */
export async function fetchServerCountryCode(signal?: AbortSignal): Promise<string | null> {
  try {
    const resp = await fetch('/api/geo', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { countryCode?: unknown };
    const code = typeof data?.countryCode === 'string' ? data.countryCode.trim().toUpperCase() : '';
    return /^[A-Z]{2}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/**
 * Queries `Paddle.PricePreview()` for country-localized prices and returns Paddle's
 * verbatim `formattedTotals` strings (no frontend math, no Intl.NumberFormat, no rounding).
 */
export async function fetchPaddlePricePreviews(params: {
  priceIds: string[];
  countryCode?: string | null;
}): Promise<{
  prices: Record<string, PaddleFormattedPrice>;
  currencyCode: string | null;
  resolvedCountryCode: string | null;
}> {
  const validIds = Array.from(new Set(params.priceIds.map((id) => id.trim()).filter(isValidPaddlePriceId)));
  if (validIds.length === 0) {
    return { prices: {}, currencyCode: null, resolvedCountryCode: null };
  }

  const paddle = await getPaddleClient();

  const request: PricePreviewParams = {
    items: validIds.map((priceId) => ({ priceId, quantity: 1 })),
  };

  // Only pass address.countryCode when a real 2-letter ISO code was detected server-side.
  // Never pass sentinel strings like 'OTHERS'; omitting `address` lets Paddle auto-detect by IP.
  const cc = typeof params.countryCode === 'string' ? params.countryCode.trim().toUpperCase() : '';
  if (/^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'ZZ' && cc !== 'T1') {
    request.address = { countryCode: cc };
  }

  const response = await paddle.PricePreview(request);
  const prices: Record<string, PaddleFormattedPrice> = {};

  for (const line of response.data.details.lineItems) {
    const id = line.price?.id;
    if (!id) continue;
    prices[id] = {
      priceId: id,
      currencyCode: response.data.currencyCode,
      formattedTotals: {
        subtotal: line.formattedTotals.subtotal,
        discount: line.formattedTotals.discount,
        tax: line.formattedTotals.tax,
        total: line.formattedTotals.total,
      },
      taxRate: line.taxRate,
    };
  }

  return {
    prices,
    currencyCode: response.data.currencyCode || null,
    resolvedCountryCode: response.data.address?.countryCode || null,
  };
}

export async function openPaddleCheckoutForPrice(params: {
  priceId: string;
  tierName?: string;
  billingCycle?: 'month' | 'year';
  userEmail?: string | null;
  userId?: string | null;
  theme?: 'light' | 'dark';
  onCompleted?: () => void;
}): Promise<{ opened: boolean; reason?: 'not-configured' | 'script-failed' | 'invalid-price'; message?: string }> {
  const priceId = params.priceId.trim();
  if (!isValidPaddlePriceId(priceId)) {
    return {
      opened: false,
      reason: 'invalid-price',
      message: 'This plan does not have a valid Paddle Price ID (pri_...) configured yet.',
    };
  }

  const cfg = getPaddlePublicConfig();
  if (cfg.configError || !cfg.hasClientToken) {
    return {
      opened: false,
      reason: 'not-configured',
      message: cfg.configError || 'Paddle checkout is not configured.',
    };
  }

  try {
    const paddle = await getPaddleClient(params.onCompleted);
    const customData: Record<string, string> = {};
    if (params.tierName) customData.tier = params.tierName.toLowerCase();
    if (params.billingCycle) customData.billingCycle = params.billingCycle;
    if (params.tierName && params.billingCycle) {
      customData.plan = `paperlink_${params.tierName.toLowerCase()}_${params.billingCycle}`;
    }
    if (params.userId) customData.firebaseUid = params.userId;
    if (params.userEmail) customData.userEmail = params.userEmail;

    paddle.Checkout.open({
      items: [{ priceId, quantity: 1 }],
      customer: params.userEmail ? { email: params.userEmail } : undefined,
      customData: Object.keys(customData).length > 0 ? customData : undefined,
      settings: {
        displayMode: 'overlay',
        variant: 'one-page',
        theme: params.theme === 'dark' ? 'dark' : 'light',
        successUrl: `${window.location.origin}/welcome`,
      },
    });

    return { opened: true };
  } catch (err: any) {
    return {
      opened: false,
      reason: 'script-failed',
      message: err?.message || 'Could not initialize Paddle Checkout.',
    };
  }
}

export async function openPaddleTransactionCheckout(params: {
  transactionId: string;
  theme?: 'light' | 'dark';
  onCompleted?: () => void;
}): Promise<{ opened: boolean; reason?: 'not-configured' | 'script-failed' | 'invalid-txn'; message?: string }> {
  const txn = params.transactionId.trim();
  if (!/^txn_[a-zA-Z0-9_-]{8,80}$/.test(txn)) {
    return { opened: false, reason: 'invalid-txn', message: 'The Paddle transaction ID in the URL is invalid.' };
  }
  const cfg = getPaddlePublicConfig();
  if (cfg.configError || !cfg.hasClientToken) {
    return {
      opened: false,
      reason: 'not-configured',
      message: cfg.configError || 'Paddle checkout is not configured.',
    };
  }

  try {
    const paddle = await getPaddleClient(params.onCompleted);
    paddle.Checkout.open({
      transactionId: txn,
      settings: {
        displayMode: 'overlay',
        variant: 'one-page',
        theme: params.theme === 'dark' ? 'dark' : 'light',
        successUrl: `${window.location.origin}/welcome`,
      },
    });
    return { opened: true };
  } catch (err: any) {
    return {
      opened: false,
      reason: 'script-failed',
      message: err?.message || 'Could not initialize Paddle Checkout.',
    };
  }
}

export async function openPaddleProCheckout(params: {
  userEmail?: string | null;
  userId?: string | null;
  theme?: 'light' | 'dark';
  onCompleted?: () => void;
}): Promise<{ opened: boolean; reason?: 'not-configured' | 'script-failed' | 'invalid-price'; message?: string }> {
  const cfg = getPaddlePublicConfig();
  if (cfg.configError || !cfg.hasClientToken) {
    return {
      opened: false,
      reason: 'not-configured',
      message: cfg.configError || 'Paddle checkout is not configured.',
    };
  }
  return openPaddleCheckoutForPrice({
    priceId: cfg.priceId,
    tierName: 'Pro',
    billingCycle: 'year',
    userEmail: params.userEmail,
    userId: params.userId,
    theme: params.theme,
    onCompleted: params.onCompleted,
  });
}

