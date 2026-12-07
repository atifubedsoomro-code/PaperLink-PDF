import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  SubscriptionState,
  fetchPaddlePricePreviews,
  fetchServerCountryCode,
  getPaddlePublicConfig,
  openPaddleProCheckout,
  openPaddleTransactionCheckout,
  type PaddleFormattedPrice,
} from '../services/subscriptionService';

interface CheckoutPageProps {
  user: { uid: string; email?: string | null; displayName?: string | null } | null;
  subscription: SubscriptionState;
  theme: 'light' | 'dark';
  onBackToPricing: () => void;
  onOpenStudio: () => void;
  onOpenTools: () => void;
  onLogin: () => void;
  onOpenLegal: (page: 'privacy' | 'terms' | 'refund') => void;
  onCheckoutComplete?: () => void;
  onRefreshSubscription: () => void | Promise<void>;
}

const INCLUDED_HIGHLIGHTS = [
  'Unlimited daily PaperLink AI messages & longer document analysis',
  'One-click AI CV bullet rewriter & ATS score checker',
  'AI LinkedIn Profile Analyzer, Grammar Checker & Document Humanizer',
  'Bulk Assignments Checker (AI-OCR) with rubric grading & CSV export',
  'Document Summarizer, Cover Copywriter & 25+ Language Translator',
  'Smart Google Drive auto-naming & auto-tagging',
  'Unlimited Cover Studio documents with QR card watermark removed',
  'Single & Bulk Certificate Generator (20+ templates, PDF & ZIP)',
];

function readCheckoutQuery(): { ptxn: string | null; isSuccess: boolean } {
  if (typeof window === 'undefined') return { ptxn: null, isSuccess: false };
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTxn = (params.get('_ptxn') || '').trim();
    const ptxn = /^txn_[a-zA-Z0-9_-]{8,80}$/.test(rawTxn) ? rawTxn : null;
    const status = (params.get('status') || params.get('checkout') || '').trim().toLowerCase();
    return { ptxn, isSuccess: status === 'success' };
  } catch {
    return { ptxn: null, isSuccess: false };
  }
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  user,
  subscription,
  theme,
  onBackToPricing,
  onOpenStudio,
  onOpenTools,
  onLogin,
  onOpenLegal,
  onCheckoutComplete,
  onRefreshSubscription,
}) => {
  const paddleCfg = useMemo(() => getPaddlePublicConfig(), []);
  const initialQuery = useMemo(() => readCheckoutQuery(), []);

  const [ptxn] = useState<string | null>(initialQuery.ptxn);
  const [completed, setCompleted] = useState<boolean>(initialQuery.isSuccess);
  const [launching, setLaunching] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(paddleCfg.configError);
  const [preview, setPreview] = useState<PaddleFormattedPrice | null>(null);
  const autoOpenedRef = useRef(false);

  const isPro = subscription.tier === 'pro';

  const handleCompleted = useCallback(() => {
    setCompleted(true);
    setNotice(null);
    void onRefreshSubscription();
    if (onCheckoutComplete) {
      onCheckoutComplete();
    } else if (typeof window !== 'undefined') {
      window.location.assign('/welcome');
    }
  }, [onCheckoutComplete, onRefreshSubscription]);

  // Fetch localized verbatim Paddle price for the default Pro checkout summary
  useEffect(() => {
    if (ptxn || !paddleCfg.isConfigured || !paddleCfg.priceId) return;
    const controller = new AbortController();
    (async () => {
      try {
        const countryCode = await fetchServerCountryCode(controller.signal);
        if (controller.signal.aborted) return;
        const result = await fetchPaddlePricePreviews({
          priceIds: [paddleCfg.priceId],
          countryCode,
        });
        if (!controller.signal.aborted && result.prices[paddleCfg.priceId]) {
          setPreview(result.prices[paddleCfg.priceId]);
        }
      } catch {
        // Keep notice handled by user action / config check
      }
    })();
    return () => controller.abort();
  }, [paddleCfg.isConfigured, paddleCfg.priceId, ptxn]);

  const handleLaunchCheckout = useCallback(async () => {
    if (paddleCfg.configError) {
      setNotice(paddleCfg.configError);
      return;
    }

    setLaunching(true);
    setNotice(null);
    try {
      if (ptxn) {
        const res = await openPaddleTransactionCheckout({
          transactionId: ptxn,
          theme,
          onCompleted: handleCompleted,
        });
        if (!res.opened) {
          setNotice(res.message || 'Could not open Paddle Checkout for this transaction.');
        }
        return;
      }

      const res = await openPaddleProCheckout({
        userEmail: user?.email,
        userId: user?.uid,
        theme,
        onCompleted: handleCompleted,
      });

      if (!res.opened) {
        setNotice(res.message || 'Could not open Paddle Checkout. Please pick a plan on /pricing.');
      }
    } finally {
      setLaunching(false);
    }
  }, [handleCompleted, paddleCfg.configError, ptxn, theme, user?.email, user?.uid]);

  // Auto-open Paddle one-page overlay when arriving from a Paddle Default Payment Link (?_ptxn=txn_...)
  useEffect(() => {
    if (!ptxn || completed || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    if (paddleCfg.hasClientToken && !paddleCfg.configError) {
      void handleLaunchCheckout();
    } else {
      setNotice(
        paddleCfg.configError ||
          'Paddle payment link detected, but Paddle environment variables are not configured yet.'
      );
    }
  }, [completed, handleLaunchCheckout, paddleCfg.configError, paddleCfg.hasClientToken, ptxn]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshSubscription();
    } finally {
      setRefreshing(false);
    }
  };

  const envBadge =
    paddleCfg.environment === 'production'
      ? 'Live'
      : paddleCfg.environment === 'sandbox'
        ? 'Sandbox'
        : 'Unconfigured';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToPricing}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          View all plans
        </button>

        <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Paddle Billing ({envBadge})
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-100">
                <Crown className="h-4 w-4" aria-hidden="true" />
                PaperLink Checkout
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {completed
                  ? 'Thank you for subscribing!'
                  : isPro
                  ? 'Your PaperLink plan is active'
                  : ptxn
                  ? 'Complete your Paddle transaction'
                  : 'Complete your upgrade to PaperLink Pro'}
              </h1>
              <p className="max-w-xl text-sm text-indigo-100">
                {completed
                  ? 'Your payment was received by Paddle. Redirecting you to your welcome workspace.'
                  : ptxn
                  ? 'A Paddle payment link was detected. Use the button below if the one-page checkout overlay did not open automatically.'
                  : 'Localized totals and applicable taxes are provided directly by Paddle Checkout. You can also compare Starter, Pro, and Advanced on the Pricing page.'}
              </p>
            </div>
            {preview && !ptxn && (
              <div className="rounded-2xl bg-white/15 px-5 py-3 text-right backdrop-blur-sm">
                <div className="text-3xl font-extrabold leading-none">
                  {preview.formattedTotals.total}
                </div>
                <div className="mt-1 text-xs font-medium text-indigo-100">
                  {preview.currencyCode} / year
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-5">
          <div className="space-y-5 lg:col-span-3">
            {completed || isPro ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <div className="space-y-2">
                    <h2 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                      {isPro ? 'PaperLink Paid Plan Active' : 'Payment Completed — Syncing Plan'}
                    </h2>
                    <p className="text-sm text-emerald-800 dark:text-emerald-300">
                      {isPro
                        ? subscription.isAdminPreview
                          ? 'Admin Pro Preview mode is currently enabled on your account.'
                          : 'All AI tools, unlimited Cover Studio exports, and the bulk certificate generator are unlocked.'
                        : 'It can take a few seconds for Paddle to confirm via webhook. Click Refresh Status below if needed.'}
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={onOpenStudio}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                      >
                        Open Cover Studio
                      </button>
                      <button
                        type="button"
                        onClick={onOpenTools}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100/60 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                      >
                        Open PDF &amp; AI Tools
                      </button>
                      {!isPro && (
                        <button
                          type="button"
                          onClick={() => void handleRefresh()}
                          disabled={refreshing}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                          Refresh Status
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Highlights
              </h2>
              <ul className="mt-3 space-y-2.5">
                {INCLUDED_HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/60">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Order Summary</h2>

              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <dt>Subtotal</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {preview ? preview.formattedTotals.subtotal : 'Shown in Paddle'}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <dt>Tax / VAT</dt>
                  <dd>{preview ? preview.formattedTotals.tax : 'Calculated by Paddle'}</dd>
                </div>
                {ptxn && (
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <dt>Transaction</dt>
                    <dd className="truncate font-mono">{ptxn}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  <dt>Total</dt>
                  <dd>{preview ? preview.formattedTotals.total : '—'}</dd>
                </div>
              </dl>

              <div className="mt-4 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                {user?.email ? (
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">Account:</span>{' '}
                    <span className="break-all">{user.email}</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <span>Sign in with Google to prefill your email and link your subscription.</span>
                    <button
                      type="button"
                      onClick={onLogin}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      Sign in with Google
                    </button>
                  </div>
                )}
              </div>

              {notice && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  {notice}
                </div>
              )}

              {!isPro && (
                <button
                  type="button"
                  onClick={() => void handleLaunchCheckout()}
                  disabled={launching || Boolean(paddleCfg.configError)}
                  className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {launching ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Opening Checkout…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Open Paddle Checkout
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}

              <div className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>
                  Payments are securely processed by{' '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">Paddle.com</strong>, our Merchant of Record.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="min-h-[44px] px-1 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="min-h-[44px] px-1 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('refund')}
                className="min-h-[44px] px-1 underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                Refund Policy
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
