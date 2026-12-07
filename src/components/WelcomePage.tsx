import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  FileText,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { SubscriptionState } from '../services/subscriptionService';

interface WelcomePageProps {
  user: { uid: string; email?: string | null; displayName?: string | null } | null;
  subscription: SubscriptionState;
  onOpenStudio: () => void;
  onOpenTools: () => void;
  onOpenCertificates: () => void;
  onOpenPricing: () => void;
  onRefreshSubscription: () => void | Promise<void>;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({
  user,
  subscription,
  onOpenStudio,
  onOpenTools,
  onOpenCertificates,
  onOpenPricing,
  onRefreshSubscription,
}) => {
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void onRefreshSubscription();
  }, [onRefreshSubscription]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshSubscription();
    } finally {
      setRefreshing(false);
    }
  };

  const isActive = subscription.tier === 'pro';

  return (
    <div className="mx-auto max-w-3xl py-6 sm:py-10">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 px-6 py-10 text-center text-white sm:px-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
            <CheckCircle2 className="h-8 w-8 text-white" aria-hidden="true" />
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-100">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            Subscription Confirmed
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Welcome to PaperLink{user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}!
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-emerald-50 sm:text-base">
            Your payment has been received by Paddle. A receipt and subscription management link have been sent to{' '}
            <span className="font-semibold text-white">{user?.email || 'your checkout email'}</span>.
          </p>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isActive ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
                aria-hidden="true"
              />
              <span className="font-medium text-slate-800 dark:text-slate-100">
                {isActive
                  ? 'Your paid plan is active and unlocked.'
                  : 'Syncing your plan status with Paddle webhook…'}
              </span>
            </div>
            {!isActive && (
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh status
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={onOpenStudio}
              className="group flex min-h-[44px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-500"
            >
              <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <div className="mt-3">
                <div className="text-sm font-bold text-slate-900 dark:text-white">Cover Studio</div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Watermark-free QR document covers
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition dark:text-indigo-400">
                Launch <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenTools}
              className="group flex min-h-[44px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-500"
            >
              <Sparkles className="h-5 w-5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
              <div className="mt-3">
                <div className="text-sm font-bold text-slate-900 dark:text-white">AI & PDF Tools</div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  ATS checker, OCR grader & translator
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition dark:text-indigo-400">
                Explore <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCertificates}
              className="group flex min-h-[44px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-500"
            >
              <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div className="mt-3">
                <div className="text-sm font-bold text-slate-900 dark:text-white">Certificates</div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  20+ templates & CSV/Excel bulk ZIP
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition dark:text-indigo-400">
                Design <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>

          <div className="flex justify-center border-t border-slate-200 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenPricing}
              className="min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              View plan details &amp; billing FAQ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
