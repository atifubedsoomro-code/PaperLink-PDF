import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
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
  ShieldCheck,
  Sparkles,
  Wand2,
  Info,
  CheckCircle2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { LiquidCrystalCard } from './LiquidCrystal';
import {
  FREE_COVER_STUDIO_DOC_LIMIT,
  FREE_DAILY_AI_CHAT_LIMIT,
  PRO_PRICE_USD_YEAR,
  SubscriptionState,
  getPaddlePublicConfig,
  isAdminEmail,
  openPaddleProCheckout,
  setAdminProPreview,
} from '../services/subscriptionService';
import { triggerRobotToast } from '../services/robotToast';

interface PricingPageProps {
  user: User | null;
  subscription: SubscriptionState;
  theme?: 'light' | 'dark';
  onBack: () => void;
  onLogin: () => void;
  onOpenLegal: (page: 'privacy' | 'terms' | 'refund') => void;
  onRefreshSubscription: () => void;
}

interface ComparisonRow {
  feature: string;
  category: string;
  free: string | boolean;
  pro: string | boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    category: 'AI Power',
    feature: 'PaperLink AI Assistant messages',
    free: `${FREE_DAILY_AI_CHAT_LIMIT} messages / day`,
    pro: 'Unlimited messages',
  },
  {
    category: 'AI Power',
    feature: 'Longer document AI analysis',
    free: 'Standard excerpt',
    pro: 'Extended full-doc window',
  },
  {
    category: 'AI Power',
    feature: 'One-click AI CV bullet rewriter & ATS score checker',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'AI LinkedIn Profile Analyzer & edit suggestions',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'Document Humanizer & originality/plagiarism signals',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'AI Grammar, Style & Tone Checker',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'Bulk Assignments Checker (AI-OCR + CSV gradebook)',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'AI Cover-Page Copywriter, Summarizer & Translator',
    free: false,
    pro: true,
  },
  {
    category: 'AI Power',
    feature: 'Smart auto-naming & auto-tagging for Google Drive',
    free: false,
    pro: true,
  },
  {
    category: 'Cover Studio',
    feature: 'Document generations & exports',
    free: `Up to ${FREE_COVER_STUDIO_DOC_LIMIT} documents`,
    pro: 'Unlimited generations',
  },
  {
    category: 'Cover Studio',
    feature: 'QR card watermark',
    free: 'Mini "PaperLink Free" mark',
    pro: 'Watermark removed',
  },
  {
    category: 'Cover Studio',
    feature: 'Google Drive QR sync & manual link binding',
    free: true,
    pro: true,
  },
  {
    category: 'Certificates & PDF',
    feature: 'Single & Bulk Certificate Generator (20+ themes & fonts)',
    free: false,
    pro: true,
  },
  {
    category: 'Certificates & PDF',
    feature: 'Local PDF, Office, CV (20 templates), Image & Video tools',
    free: true,
    pro: true,
  },
];

const PRO_PILLARS = [
  {
    icon: Bot,
    title: 'Unlimited PaperLink AI',
    desc: 'Remove the 3-message daily limit and analyze much longer PDFs, reports, and study packets.',
  },
  {
    icon: Briefcase,
    title: 'CV Rewriter & ATS Checker',
    desc: 'Score your resume against any job description and rewrite bullets into STAR-format wins in one click.',
  },
  {
    icon: Linkedin,
    title: 'LinkedIn Profile Analyzer',
    desc: 'Get recruiter-ready headline options, rewritten About copy, keyword gaps, and experience edits.',
  },
  {
    icon: FileCheck2,
    title: 'Humanizer, Grammar & Plagiarism',
    desc: 'Spot robotic phrasing or originality risk signals, humanize tone, and fix grammar instantly.',
  },
  {
    icon: FolderGit2,
    title: 'Bulk Assignments Checker (AI-OCR)',
    desc: 'Upload batches of scanned or handwritten student assignments, grade by rubric, and export CSV marks.',
  },
  {
    icon: Globe2,
    title: 'Copywriter, Summary & Translate',
    desc: 'Generate executive cover copy, structured summaries, and natural translations in 25+ languages.',
  },
  {
    icon: HardDrive,
    title: 'Smart Drive Auto-Name & Tags',
    desc: 'Automatically format clean Drive filenames, suggested folder names, and searchable metadata tags.',
  },
  {
    icon: Award,
    title: 'Single & Bulk Certificates',
    desc: 'Design awards from 20+ themes & font pairings. Generate hundreds at once from CSV/Excel as PDF or ZIP.',
  },
];

const FAQS = [
  {
    q: 'How does the $2/year billing work?',
    a: 'You are billed $2.00 USD once per year through Paddle, our Merchant of Record. Local taxes/VAT may be calculated at checkout depending on your region. You can cancel auto-renewal at any time.',
  },
  {
    q: 'What happens to my documents and privacy?',
    a: 'All local PDF, Office, Certificate, Image, and Video tools continue running directly inside your browser. Only text or scans you explicitly submit to AI Pro tools are sent to our server-side AI endpoint for processing and are never sold or shared.',
  },
  {
    q: 'How do refunds work?',
    a: 'All PaperLink Pro annual subscriptions are eligible for a full refund within 14 days of purchase via Paddle. See our Refund Policy for details.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'Paddle supports Visa, Mastercard, American Express, PayPal, Apple Pay, and Google Pay in most supported regions.',
  },
];

export const PricingPage: React.FC<PricingPageProps> = ({
  user,
  subscription,
  theme = 'light',
  onBack,
  onLogin,
  onOpenLegal,
  onRefreshSubscription,
}) => {
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [configNotice, setConfigNotice] = useState(false);
  const paddleConfig = getPaddlePublicConfig();
  const isPro = subscription.tier === 'pro';
  const showAdminToggle = isAdminEmail(user?.email);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('checkout') === 'success') {
        setCheckoutNotice(
          'Thank you for upgrading! Paddle is confirming your payment — your Pro plan activates automatically once the webhook completes.'
        );
        onRefreshSubscription();
      }
    } catch {
      // Ignore query parse error
    }
  }, [onRefreshSubscription]);

  const handleCheckout = async () => {
    if (!user) {
      triggerRobotToast({
        message: 'Sign in with Google first',
        subText: 'So we can attach your PaperLink Pro license to your account.',
        expression: 'curious',
        durationMs: 3600,
      });
      onLogin();
      return;
    }

    if (!paddleConfig.isConfigured) {
      setConfigNotice(true);
      triggerRobotToast({
        message: 'Paddle checkout awaits keys',
        subText: 'Set VITE_PADDLE_CLIENT_TOKEN & VITE_PADDLE_PRICE_ID in your deployment env.',
        expression: 'curious',
        durationMs: 4200,
      });
      return;
    }

    setOpeningCheckout(true);
    setConfigNotice(false);
    try {
      const result = await openPaddleProCheckout({
        userEmail: user.email,
        userId: user.uid,
        theme,
        onCompleted: () => {
          setCheckoutNotice(
            'Payment received! Refreshing your PaperLink Pro status now.'
          );
          onRefreshSubscription();
        },
      });
      if (!result.opened) {
        setConfigNotice(true);
      }
    } finally {
      setOpeningCheckout(false);
    }
  };

  const handleToggleAdminPreview = () => {
    if (!user?.email) return;
    const next = !subscription.isAdminPreview;
    setAdminProPreview(user.email, next);
    onRefreshSubscription();
    triggerRobotToast({
      message: next ? 'Admin Pro Preview enabled' : 'Switched back to Free tier preview',
      subText: next
        ? 'All Pro tools & watermark-free exports are unlocked for testing.'
        : 'Testing Free tier limits (3 AI messages/day, 3 Cover docs, QR watermark).',
      expression: next ? 'happy' : 'wink',
      durationMs: 3000,
    });
  };

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-10 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-[var(--pl-accent)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to PaperLink</span>
        </button>

        {showAdminToggle && (
          <button
            type="button"
            onClick={handleToggleAdminPreview}
            className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              subscription.isAdminPreview
                ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-400/50 bg-amber-400/12 text-amber-800 dark:text-yellow-300'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>
              {subscription.isAdminPreview ? 'Admin Preview: Pro ON (Switch to Free)' : 'Admin Preview: Test Pro Mode'}
            </span>
          </button>
        )}
      </div>

      {/* Checkout Success Banner */}
      {checkoutNotice && (
        <div
          role="status"
          className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 flex items-start gap-3 text-xs sm:text-sm"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="font-medium leading-relaxed">{checkoutNotice}</p>
        </div>
      )}

      {/* Hero Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-800 dark:text-yellow-300 text-xs font-bold">
          <Crown className="w-3.5 h-3.5" />
          <span>Simple Annual Pricing · Powered by Paddle</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
          Every Pro AI tool &amp; bulk studio for just{' '}
          <span className="text-blue-700 dark:text-yellow-400">${PRO_PRICE_USD_YEAR}/year</span>.
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Less than $0.17/month. Keep using local PDF, Office, Image, and Video tools for free, or upgrade to unlock unlimited AI, bulk OCR assignment grading, 20+ certificate designs, and watermark-free QR covers.
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Free Tier */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-6 flex flex-col justify-between shadow-xs"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Starter
                </p>
                <h2 className="text-2xl font-extrabold text-zinc-950 dark:text-white">Free</h2>
              </div>
              {!isPro && (
                <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                  Current Plan
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-black text-zinc-950 dark:text-white">$0</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">/ forever</span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Ideal for occasional local PDF editing, conversions, and trying out Cover Studio &amp; PaperLink AI.
            </p>

            <ul className="space-y-2.5 pt-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
              {[
                `${FREE_DAILY_AI_CHAT_LIMIT} PaperLink AI messages per day`,
                `Up to ${FREE_COVER_STUDIO_DOC_LIMIT} Cover Studio documents`,
                'Mini watermark inside Cover Studio QR card',
                'All core browser-based PDF & Office tools',
                '20 structured CV & Resume templates (manual edit)',
                'Image & Video local utility tools',
                'Manual Google Drive QR sync',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="mt-6 w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-bold text-sm hover:border-[var(--pl-accent)] transition-colors cursor-pointer"
          >
            Continue with Free
          </button>
        </motion.div>

        {/* Pro Tier ($2 / year) */}
        <LiquidCrystalCard accentGlow="yellow" className="rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-yellow-400 inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Best Value</span>
                </p>
                <h2 className="text-2xl font-extrabold text-zinc-950 dark:text-white flex items-center gap-2">
                  <span>PaperLink Pro</span>
                </h2>
              </div>
              {isPro && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {subscription.isAdminPreview ? 'Active (Preview)' : 'Active Pro'}
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl sm:text-5xl font-black text-zinc-950 dark:text-white">
                ${PRO_PRICE_USD_YEAR}
              </span>
              <span className="text-sm text-zinc-600 dark:text-zinc-300 font-bold">USD / year</span>
              <span className="ml-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                (~$0.17/mo)
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              Full AI Power suite, unlimited watermark-free Cover Studio documents, and the 20-template Single &amp; Bulk Certificate Generator.
            </p>

            <ul className="space-y-2.5 pt-2 text-xs sm:text-sm text-zinc-800 dark:text-zinc-100">
              {[
                'Unlimited PaperLink AI chat & longer document analysis',
                'AI CV bullet rewriter & ATS score checker',
                'Professional AI LinkedIn Profile Analyzer',
                'Document Humanizer & originality/plagiarism checker',
                'AI Grammar, Style & Tone Checker',
                'Bulk Assignments Checker (AI-OCR + CSV gradebook)',
                'AI Cover Copywriter, Summarizer & 25+ language Translator',
                'Smart auto-naming & auto-tagging for Google Drive',
                'Unlimited Cover Studio documents — zero QR watermark',
                'Single & Bulk Certificate Generator (20+ themes & fonts)',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={openingCheckout || (isPro && !subscription.isAdminPreview)}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
            >
              {openingCheckout ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crown className="w-4 h-4" />
              )}
              <span>
                {isPro && !subscription.isAdminPreview
                  ? 'You are on PaperLink Pro'
                  : user
                    ? 'Get PaperLink Pro — $2 / year'
                    : 'Sign in & Upgrade — $2 / year'}
              </span>
            </button>

            <p className="text-[11px] text-center text-zinc-600 dark:text-zinc-400 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Billed annually via Paddle · 14-day money-back guarantee</span>
            </p>
          </div>
        </LiquidCrystalCard>
      </div>

      {/* Paddle Deployment Configuration Note (shown only if clicked before Paddle keys are set) */}
      {configNotice && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-600/50 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3"
        >
          <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Paddle checkout is ready to activate</p>
            <p className="leading-relaxed">
              Add your Paddle Billing v2 environment variables in Vercel or your host settings:
              <code className="mx-1 px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60 font-mono text-[11px]">
                VITE_PADDLE_CLIENT_TOKEN
              </code>
              ,
              <code className="mx-1 px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60 font-mono text-[11px]">
                VITE_PADDLE_PRICE_ID
              </code>
              (for your $2/year product),
              <code className="mx-1 px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60 font-mono text-[11px]">
                VITE_PADDLE_ENV
              </code>
              , and server-side
              <code className="mx-1 px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/60 font-mono text-[11px]">
                PADDLE_WEBHOOK_SECRET
              </code>
              pointing to <code className="font-mono text-[11px]">/api/paddle-webhook</code>.
            </p>
          </div>
        </div>
      )}

      {/* Feature Pillars Grid */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white text-center">
          Everything included in PaperLink Pro
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {PRO_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-2 shadow-xs"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{pillar.title}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Free vs Pro Comparison Table */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white">
            Free vs. Pro Comparison
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="bg-zinc-50 dark:bg-zinc-900/70 border-b border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-4 w-44 text-center">Free ($0)</th>
                <th className="py-3 px-4 w-48 text-center text-blue-700 dark:text-yellow-400">
                  Pro ($2 / year)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                  <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 block">
                      {row.category}
                    </span>
                    {row.feature}
                  </td>
                  <td className="py-3 px-4 text-center text-zinc-600 dark:text-zinc-400">
                    {row.free === true ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    ) : row.free === false ? (
                      <Minus className="w-4 h-4 text-zinc-400 mx-auto" />
                    ) : (
                      <span>{row.free}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center font-semibold text-zinc-950 dark:text-white">
                    {row.pro === true ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    ) : row.pro === false ? (
                      <Minus className="w-4 h-4 text-zinc-400 mx-auto" />
                    ) : (
                      <span className="text-blue-700 dark:text-yellow-400">{row.pro}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white">
          Billing &amp; Subscription FAQ
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{item.q}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Paddle Merchant of Record Footer Links */}
      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
        <p>
          Order processing is conducted by our online reseller &amp; Merchant of Record, Paddle.com.
        </p>
        <div className="flex flex-wrap items-center gap-4 font-semibold">
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="min-h-[44px] text-zinc-700 dark:text-zinc-300 hover:text-[var(--pl-accent)] cursor-pointer"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="min-h-[44px] text-zinc-700 dark:text-zinc-300 hover:text-[var(--pl-accent)] cursor-pointer"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('refund')}
            className="min-h-[44px] text-zinc-700 dark:text-zinc-300 hover:text-[var(--pl-accent)] cursor-pointer"
          >
            Refund Policy
          </button>
        </div>
      </div>
    </div>
  );
};
