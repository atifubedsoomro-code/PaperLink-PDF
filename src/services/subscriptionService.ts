import { doc, getDoc } from 'firebase/firestore';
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

export const PRO_PRICE_USD_YEAR = 2;
export const PRO_PRICE_LABEL = '$2 / year';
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

// ── Paddle.js Client Checkout Helper ─────────────────────────────────────────

declare global {
  interface Window {
    Paddle?: {
      Environment?: { set: (env: 'sandbox' | 'production') => void };
      Initialize: (opts: {
        token: string;
        eventCallback?: (event: any) => void;
      }) => void;
      Checkout: {
        open: (opts: {
          items: Array<{ priceId: string; quantity: number }>;
          customer?: { email?: string };
          customData?: Record<string, string>;
          settings?: {
            displayMode?: 'overlay' | 'inline';
            theme?: 'light' | 'dark';
            locale?: string;
            successUrl?: string;
          };
        }) => void;
      };
    };
  }
}

let paddleLoadedPromise: Promise<boolean> | null = null;
let paddleInitialized = false;

export function getPaddlePublicConfig(): {
  clientToken: string;
  priceId: string;
  environment: 'sandbox' | 'production';
  isConfigured: boolean;
} {
  const clientToken = String((import.meta as any).env?.VITE_PADDLE_CLIENT_TOKEN || '').trim();
  const priceId = String((import.meta as any).env?.VITE_PADDLE_PRICE_ID || '').trim();
  const rawEnv = String((import.meta as any).env?.VITE_PADDLE_ENV || 'sandbox').trim().toLowerCase();
  const environment: 'sandbox' | 'production' = rawEnv === 'production' ? 'production' : 'sandbox';
  return {
    clientToken,
    priceId,
    environment,
    isConfigured: Boolean(clientToken && priceId),
  };
}

export function loadPaddleScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Paddle) return Promise.resolve(true);
  if (paddleLoadedPromise) return paddleLoadedPromise;

  paddleLoadedPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-paddle-js="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Paddle)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.dataset.paddleJs = 'true';
    script.onload = () => resolve(Boolean(window.Paddle));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return paddleLoadedPromise;
}

export async function openPaddleProCheckout(params: {
  userEmail?: string | null;
  userId?: string | null;
  theme?: 'light' | 'dark';
  onCompleted?: () => void;
}): Promise<{ opened: boolean; reason?: 'not-configured' | 'script-failed' }> {
  const cfg = getPaddlePublicConfig();
  if (!cfg.isConfigured) {
    return { opened: false, reason: 'not-configured' };
  }

  const loaded = await loadPaddleScript();
  if (!loaded || !window.Paddle) {
    return { opened: false, reason: 'script-failed' };
  }

  if (!paddleInitialized) {
    if (cfg.environment === 'sandbox' && window.Paddle.Environment?.set) {
      window.Paddle.Environment.set('sandbox');
    }
    window.Paddle.Initialize({
      token: cfg.clientToken,
      eventCallback: (event: any) => {
        if (event?.name === 'checkout.completed') {
          params.onCompleted?.();
        }
      },
    });
    paddleInitialized = true;
  }

  const customData: Record<string, string> = {
    plan: 'paperlink_pro_yearly',
  };
  if (params.userId) customData.firebaseUid = params.userId;
  if (params.userEmail) customData.userEmail = params.userEmail;

  window.Paddle.Checkout.open({
    items: [{ priceId: cfg.priceId, quantity: 1 }],
    customer: params.userEmail ? { email: params.userEmail } : undefined,
    customData,
    settings: {
      displayMode: 'overlay',
      theme: params.theme === 'dark' ? 'dark' : 'light',
      successUrl: `${window.location.origin}/pricing?checkout=success`,
    },
  });

  return { opened: true };
}
