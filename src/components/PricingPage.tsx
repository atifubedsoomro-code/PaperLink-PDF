import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bot,
  Briefcase,
  Check,
  Crown,
  FileCheck2,
  FolderGit2,
  Globe2,
  HardDrive,
  Linkedin,
  Loader2,
  Minus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  PRICING_TIERS,
  getAllConfiguredPriceIds,
  isValidPaddlePriceId,
  type BillingCycle,
  type Tier,
} from '../constants/pricingTiers';
import {
  FREE_COVER_STUDIO_DOC_LIMIT,
  FREE_DAILY_AI_CHAT_LIMIT,
  SubscriptionState,
  fetchPaddlePricePreviews,
  fetchServerCountryCode,
  getPaddlePublicConfig,
  isAdminEmail,
  openPaddleCheckoutForPrice,
  setAdminProPreview,
  type PaddleFormattedPrice,
} from '../services/subscriptionService';
import { triggerRobotToast } from '../services/robotToast';

interface PricingPageProps {
  user: User | null;
  subscription: SubscriptionState;
  theme?: 'light' | 'dark';
  initialCountryCode?: string | null;
  onBack: () => void;
  onLogin: () => void;
  onOpenLegal: (page: 'privacy' | 'terms' | 'refund') => void;
  onCheckoutComplete?: () => void;
  onRefreshSubscription: () => void;
}

interface ComparisonRow {
  feature: string;
  category: string;
  free: string | boolean;
  starter: string | boolean;
  pro: string | boolean;
  advanced: string | boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    category: 'AI Power',
    feature: 'PaperLink AI Assistant messages',
    free: `${FREE_DAILY_AI_CHAT_LIMIT} / day`,
    starter: 'Higher daily cap',
    pro: 'Unlimited',
    advanced: 'Unlimited + Priority',
  },
  {
    category: 'AI Power',
    feature: 'AI Grammar, Style & Tone Checker',
    free: false,
    starter: true,
    pro: true,
    advanced: true,
  },
  {
    category: 'AI Power',
    feature: 'AI CV bullet rewriter & ATS score checker',
    free: false,
    starter: false,
    pro: true,
    advanced: true,
  },
  {
    category: 'AI Power',
    feature: 'AI LinkedIn Profile Analyzer & edit suggestions',
    free: false,
    starter: false,
    pro: true,
    advanced: true,
  },
  {
    category: 'AI Power',
    feature: 'Document Humanizer & originality/plagiarism signals',
    free: false,
    starter: false,
    pro: true,
    advanced: true,
  },
  {
    category: 'AI Power',
    feature: 'AI Cover Copywriter, Summarizer & Translator',
    free: false,
    starter: false,
    pro: true,
    advanced: true,
  },
  {
    category: 'AI Power',
    feature: 'Bulk Assignments Checker (AI-OCR + CSV gradebook)',
    free: false,
    starter: false,
    pro: true,
    advanced: 'High-volume priority',
  },
  {
    category: 'AI Power',
    feature: 'Smart auto-naming & auto-tagging for Google Drive',
    free: false,
    starter: false,
    pro: true,
    advanced: true,
  },
  {
    category: 'Cover Studio',
    feature: 'Document generations & exports',
    free: `Up to ${FREE_COVER_STUDIO_DOC_LIMIT}`,
    starter: 'Expanded limit',
    pro: 'Unlimited',
    advanced: 'Unlimited',
  },
  {
    category: 'Cover Studio',
    feature: 'QR card watermark',
    free: 'Mini Free mark',
    starter: 'Removed',
    pro: 'Removed',
    advanced: 'Removed',
  },
  {
    category: 'Certificates & PDF',
    feature: 'Single & Bulk Certificate Generator (20+ themes)',
    free: false,
    starter: false,
    pro: true,
    advanced: 'Batch PDF & ZIP priority',
  },
  {
    category: 'Certificates & PDF',
    feature: 'Local PDF, Office, CV, Image & Video tools',
    free: true,
    starter: true,
    pro: true,
    advanced: true,
  },
];

const PRO_PILLARS = [
  {
    icon: Bot,
    title: 'Unlimited PaperLink AI',
    desc: 'Analyze full PDFs, reports, and study packets with zero daily chat interruptions.',
  },
  {
    icon: Briefcase,
    title: 'CV Rewriter & ATS Checker',
    desc: 'Score resumes against job descriptions and rewrite bullets into STAR-format wins.',
  },
  {
    icon: Linkedin,
    title: 'LinkedIn Profile Analyzer',
    desc: 'Get recruiter-ready headline options, rewritten About copy, and keyword fixes.',
  },
  {
    icon: FileCheck2,
    title: 'Humanizer & Grammar',
    desc: 'Spot robotic phrasing or originality risk signals, humanize tone, and fix grammar.',
  },
  {
    icon: FolderGit2,
    title: 'Bulk Assignments (AI-OCR)',
    desc: 'Grade batches of scanned or handwritten assignments by rubric and export CSV marks.',
  },
  {
    icon: Globe2,
    title: 'Summary & Translation',
    desc: 'Generate executive cover copy, structured summaries, and translations in 25+ languages.',
  },
  {
    icon: HardDrive,
    title: 'Smart Drive Auto-Name',
    desc: 'Format clean Google Drive filenames, suggested folder names, and searchable tags.',
  },
  {
    icon: Award,
    title: 'Bulk Certificates (20+)',
    desc: 'Design awards from 20+ themes & fonts and generate batch PDFs or ZIPs from CSV/Excel.',
  },
];

const FAQS = [
  {
    q: 'How are localized prices and taxes calculated?',
    a: 'All displayed totals come directly from Paddle based on your detected country and currency. Applicable local taxes/VAT are shown clearly inside Paddle Checkout before you pay.',
  },
  {
    q: 'Can I switch between monthly and yearly billing?',
    a: 'Yes. Toggle between Monthly and Yearly above to preview the exact localized Paddle total for each billing cycle before subscribing.',
  },
  {
    q: 'What happens to my documents and privacy?',
    a: 'Local PDF, Office, Certificate, Image, and Video tools continue running directly inside your browser. Only text or scans you explicitly submit to AI tools are processed server-side and are never sold.',
  },
  {
    q: 'How do refunds work?',
    a: 'Eligible subscriptions qualify for a 14-day refund handled by Paddle, our Merchant of Record. See our Refund Policy for full details.',
  },
];

// Internal app-side sentinel only — NEVER sent to Paddle!
const UNKNOWN_COUNTRY_SENTINEL = 'OTHERS';

function renderCell(val: string | boolean) {
  if (val === true) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">Included</span>
      </span>
    );
  }
  if (val === false) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center text-slate-300 dark:text-slate-600">
        <Minus className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Not included</span>
      </span>
    );
  }
  return <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{val}</span>;
}

export const PricingPage: React.FC<PricingPageProps> = ({
  user,
  subscription,
  theme = 'light',
  initialCountryCode,
  onBack,
  onLogin,
  onOpenLegal,
  onCheckoutComplete,
  onRefreshSubscription,
}) => {
  const paddleCfg = useMemo(() => getPaddlePublicConfig(), []);
  const allPriceIds = useMemo(() => getAllConfiguredPriceIds(PRICING_TIERS), []);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('year');
  const [serverCountry, setServerCountry] = useState<string>(
    initialCountryCode && /^[A-Z]{2}$/.test(initialCountryCode)
      ? initialCountryCode
      : UNKNOWN_COUNTRY_SENTINEL
  );
  const [resolvedCountry, setResolvedCountry] = useState<string | null>(null);
  const [resolvedCurrency, setResolvedCurrency] = useState<string | null>(null);
  const [priceMap, setPriceMap] = useState<Record<string, PaddleFormattedPrice>>({});
  const [loadingPrices, setLoadingPrices] = useState<boolean>(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [openingTier, setOpeningTier] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const isAdmin = isAdminEmail(user?.email);
  const isPro = subscription.tier === 'pro';

  const loadLocalizedPrices = useCallback(
    async (signal?: AbortSignal) => {
      if (paddleCfg.configError) {
        setPriceError(paddleCfg.configError);
        setLoadingPrices(false);
        return;
      }
      if (allPriceIds.length === 0) {
        setPriceError(
          'No Paddle Price IDs (pri_...) are configured yet. Add your 6 monthly/yearly price IDs in .env (see .env.example) or directly in src/constants/pricingTiers.ts.'
        );
        setLoadingPrices(false);
        return;
      }

      setLoadingPrices(true);
      setPriceError(null);

      try {
        // Detect visitor country from server request headers (e.g. x-vercel-ip-country).
        // When absent, pass `null` so Paddle.PricePreview() auto-detects from visitor IP.
        let detectedCode: string | null =
          initialCountryCode && /^[A-Z]{2}$/.test(initialCountryCode)
            ? initialCountryCode
            : await fetchServerCountryCode(signal);

        if (signal?.aborted) return;

        setServerCountry(detectedCode ?? UNKNOWN_COUNTRY_SENTINEL);

        const result = await fetchPaddlePricePreviews({
          priceIds: allPriceIds,
          countryCode: detectedCode, // strictly null when unknown — never 'OTHERS'
        });

        if (signal?.aborted) return;

        setPriceMap(result.prices);
        setResolvedCurrency(result.currencyCode);
        setResolvedCountry(result.resolvedCountryCode || detectedCode);
      } catch (err: any) {
        if (signal?.aborted) return;
        setPriceError(err?.message || 'Unable to fetch localized prices from Paddle.');
      } finally {
        if (!signal?.aborted) {
          setLoadingPrices(false);
        }
      }
    },
    [allPriceIds, initialCountryCode, paddleCfg.configError]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLocalizedPrices(controller.signal);
    return () => controller.abort();
  }, [loadLocalizedPrices]);

  const handleSubscribe = async (tier: Tier) => {
    const priceId = tier.priceId[billingCycle]?.trim() || '';
    setCheckoutNotice(null);

    if (paddleCfg.configError) {
      setCheckoutNotice(paddleCfg.configError);
      return;
    }

    if (!isValidPaddlePriceId(priceId)) {
      setCheckoutNotice(
        `No valid Paddle Price ID configured for ${tier.name} (${billingCycle === 'month' ? 'Monthly' : 'Yearly'}). Set its VITE_PADDLE_PRICE_* variable in your environment.`
      );
      return;
    }

    setOpeningTier(tier.name);
    try {
      const res = await openPaddleCheckoutForPrice({
        priceId,
        tierName: tier.name,
        billingCycle,
        userEmail: user?.email,
        userId: user?.uid,
        theme,
        onCompleted: () => {
          onRefreshSubscription();
          if (onCheckoutComplete) {
            onCheckoutComplete();
          } else if (typeof window !== 'undefined') {
            window.location.assign('/welcome');
          }
        },
      });

      if (!res.opened) {
        setCheckoutNotice(res.message || 'Could not open Paddle Checkout. Please try again.');
      }
    } finally {
      setOpeningTier(null);
    }
  };

  const handleToggleAdminPreview = () => {
    const next = !subscription.isAdminPreview;
    setAdminProPreview(user?.email, next);
    onRefreshSubscription();
    triggerRobotToast({
      message: next
        ? 'Admin Pro Preview enabled — testing unlocked Pro features.'
        : 'Switched back to Free plan preview.',
    });
  };

  const displayRegionLabel =
    resolvedCountry || (serverCountry !== UNKNOWN_COUNTRY_SENTINEL ? serverCountry : null);

  return (
    <div className="mx-auto max-w-6xl space-y-12 pb-12">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to PaperLink
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {displayRegionLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <Globe2 className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
              Region: {displayRegionLabel}
              {resolvedCurrency ? ` · ${resolvedCurrency}` : ''}
            </span>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={handleToggleAdminPreview}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                subscription.isAdminPreview
                  ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Pro Preview: {subscription.isAdminPreview ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Hero header + Billing toggle */}
      <section className="text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          <Crown className="h-4 w-4" aria-hidden="true" />
          Simple, Localized Plans
        </div>
        <h1 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl dark:text-white">
          Choose the right PaperLink plan
        </h1>
        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
          Start free with local browser PDF &amp; media tools, or unlock unlimited PaperLink AI, watermark-free QR covers, and bulk certificates. Prices are localized automatically by Paddle.
        </p>

        {/* Monthly / Yearly Billing Toggle */}
        <div className="flex justify-center pt-2">
          <div
            role="group"
            aria-label="Billing cycle"
            className="inline-flex items-center rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setBillingCycle('month')}
              aria-pressed={billingCycle === 'month'}
              className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                billingCycle === 'month'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('year')}
              aria-pressed={billingCycle === 'year'}
              className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                billingCycle === 'year'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Yearly
            </button>
          </div>
        </div>

        {/* Signed-in email notice */}
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {user?.email ? (
            <span>
              Signed in as <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong> — checkout will prefill your email automatically.
            </span>
          ) : (
            <span>
              Have an account?{' '}
              <button
                type="button"
                onClick={onLogin}
                className="font-semibold text-indigo-600 underline-offset-4 hover:underline dark:text-indigo-400"
              >
                Sign in with Google
              </button>{' '}
              to prefill checkout and link your subscription.
            </span>
          )}
        </div>
      </section>

      {/* Configuration / PricePreview error banner */}
      {(priceError || checkoutNotice) && (
        <div
          role="alert"
          className="mx-auto flex max-w-3xl flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-bold">Paddle Configuration / Price Preview Notice</div>
              <p className="text-xs leading-relaxed opacity-90">{checkoutNotice || priceError}</p>
            </div>
          </div>
          {!paddleCfg.configError && allPriceIds.length > 0 && (
            <button
              type="button"
              onClick={() => void loadLocalizedPrices()}
              disabled={loadingPrices}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPrices ? 'animate-spin' : ''}`} aria-hidden="true" />
              Retry prices
            </button>
          )}
        </div>
      )}

      {/* 3-Tier Pricing Grid: Starter, Pro, Advanced */}
      <section aria-label="Subscription tiers" className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {PRICING_TIERS.map((tier) => {
          const activePriceId = tier.priceId[billingCycle]?.trim() || '';
          const hasValidId = isValidPaddlePriceId(activePriceId);
          const preview = hasValidId ? priceMap[activePriceId] : undefined;
          const isFeatured = Boolean(tier.featured);
          const isOpening = openingTier === tier.name;
          const buttonDisabled =
            isOpening || loadingPrices || Boolean(paddleCfg.configError) || !hasValidId;

          return (
            <div
              key={tier.name}
              className={`relative flex flex-col justify-between rounded-3xl border p-6 transition sm:p-7 ${
                isFeatured
                  ? 'border-indigo-500 bg-white shadow-xl shadow-indigo-500/10 ring-1 ring-indigo-500/30 dark:border-indigo-400 dark:bg-slate-900'
                  : 'border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {tier.name}
                  </h2>
                  {tier.badge && (
                    <span
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
                        isFeatured
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  )}
                </div>

                <p className="mt-2 min-h-[40px] text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {tier.description}
                </p>

                {/* Verbatim Paddle formattedTotals — NO frontend math or Intl.NumberFormat */}
                <div className="mt-6 border-y border-slate-100 py-5 dark:border-slate-800">
                  {loadingPrices ? (
                    <div className="space-y-2" role="status" aria-busy="true" aria-label={`Loading ${tier.name} price`}>
                      <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                      <div className="h-3.5 w-40 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                    </div>
                  ) : preview ? (
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                          {preview.formattedTotals.total}
                        </span>
                        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                          / {billingCycle === 'month' ? 'month' : 'year'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Subtotal {preview.formattedTotals.subtotal} · Tax {preview.formattedTotals.tax}
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="text-lg font-bold text-slate-400 dark:text-slate-500">
                        Price unavailable
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {!hasValidId
                          ? `Set ${tier.name} ${billingCycle} price ID`
                          : 'Waiting for Paddle PricePreview'}
                      </p>
                    </div>
                  )}
                </div>

                <ul className="mt-6 space-y-3">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          isFeatured
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <button
                  type="button"
                  onClick={() => void handleSubscribe(tier)}
                  disabled={buttonDisabled}
                  className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-55 ${
                    isFeatured
                      ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
                      : 'border border-slate-300 bg-slate-900 text-white hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
                  }`}
                >
                  {isOpening ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Opening Checkout…
                    </>
                  ) : (
                    <>
                      {isFeatured && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                      Subscribe to {tier.name}
                    </>
                  )}
                </button>
                {isPro && tier.name === 'Pro' && (
                  <p className="mt-2 text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Current active plan{subscription.isAdminPreview ? ' (Admin Preview)' : ''}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Free tier callout */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-5 dark:border-slate-800 dark:bg-slate-900/60">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Using PaperLink Free?
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
            Keep using all local PDF, Office, CV (20 templates), Image &amp; Video tools for free, plus{' '}
            {FREE_DAILY_AI_CHAT_LIMIT} daily PaperLink AI messages and {FREE_COVER_STUDIO_DOC_LIMIT} Cover Studio documents (with mini QR watermark).
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          Continue on Free
        </button>
      </section>

      {/* Feature pillars */}
      <section className="space-y-5">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Everything built into PaperLink’s AI &amp; Document Suite
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRO_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3.5 text-sm font-bold text-slate-900 dark:text-white">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {pillar.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full comparison table */}
      <section className="space-y-4">
        <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Compare plans
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-4 py-3.5">Feature</th>
                <th className="px-4 py-3.5 text-center">Free</th>
                <th className="px-4 py-3.5 text-center">Starter</th>
                <th className="px-4 py-3.5 text-center text-indigo-600 dark:text-indigo-400">Pro</th>
                <th className="px-4 py-3.5 text-center">Advanced</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {row.category}
                    </div>
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {row.feature}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">{renderCell(row.free)}</td>
                  <td className="px-4 py-3 text-center">{renderCell(row.starter)}</td>
                  <td className="bg-indigo-50/30 px-4 py-3 text-center dark:bg-indigo-950/20">
                    {renderCell(row.pro)}
                  </td>
                  <td className="px-4 py-3 text-center">{renderCell(row.advanced)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl space-y-4">
        <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Billing &amp; FAQ
        </h2>
        <div className="space-y-3">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.q}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Merchant of record & legal links */}
      <footer className="flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>
            Payments processed securely by <strong className="text-slate-700 dark:text-slate-200">Paddle.com</strong> (Merchant of Record).
            {paddleCfg.environment ? ` Environment: ${paddleCfg.environment}.` : ' Environment: unconfigured.'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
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
      </footer>
    </div>
  );
};
