import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Crown,
  X,
  Check,
  Sparkles,
  Award,
  ShieldCheck,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import {
  PRO_PRICE_LABEL,
  getPaddlePublicConfig,
  openPaddleProCheckout,
} from '../services/subscriptionService';

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewPricing: () => void;
  reasonTitle?: string;
  reasonDescription?: string;
  userEmail?: string | null;
  userId?: string | null;
  theme?: 'light' | 'dark';
  onCheckoutCompleted?: () => void;
}

const PRO_HIGHLIGHTS = [
  'Unlimited PaperLink AI chat & longer document analysis',
  'One-click AI CV bullet rewriter & ATS score checker',
  'LinkedIn Analyzer, Humanizer/Plagiarism & Grammar Checker',
  'Bulk Assignments Checker (AI-OCR) with CSV gradebook',
  'AI Cover Copywriter, Summarizer & 25+ language Translator',
  'Smart auto-naming & auto-tagging for Google Drive uploads',
  'Unlimited Cover Studio documents & watermark-free QR cards',
  'Single & Bulk Certificate Generator (20+ themes & fonts)',
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  onViewPricing,
  reasonTitle = 'Unlock PaperLink Pro',
  reasonDescription = 'Get every AI document tool, bulk certificate generator, and watermark-free Cover Studio for just $2/year.',
  userEmail,
  userId,
  theme = 'light',
  onCheckoutCompleted,
}) => {
  const modalRef = useAccessibleModal(isOpen, onClose);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const paddleConfig = getPaddlePublicConfig();

  const handleUpgradeNow = async () => {
    if (!paddleConfig.isConfigured) {
      onClose();
      onViewPricing();
      return;
    }
    setOpeningCheckout(true);
    try {
      const res = await openPaddleProCheckout({
        userEmail,
        userId,
        theme,
        onCompleted: () => {
          onCheckoutCompleted?.();
          onClose();
        },
      });
      if (!res.opened) {
        onClose();
        onViewPricing();
      }
    } finally {
      setOpeningCheckout(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pro-upgrade-modal-title"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden"
          >
            <div className="h-1 w-full bg-[linear-gradient(90deg,#f59e0b,#2563eb,#10b981)] dark:bg-[linear-gradient(90deg,#2563eb,#38bdf8,#10b981)]" />

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-600 dark:text-yellow-400 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-yellow-400">
                      <Sparkles className="w-3 h-3" />
                      <span>PaperLink Pro · {PRO_PRICE_LABEL}</span>
                    </div>
                    <h2
                      id="pro-upgrade-modal-title"
                      className="text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white leading-tight"
                    >
                      {reasonTitle}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close upgrade modal"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {reasonDescription}
              </p>

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-3.5 space-y-2">
                {PRO_HIGHLIGHTS.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-xs text-zinc-800 dark:text-zinc-200">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleUpgradeNow()}
                  disabled={openingCheckout}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                >
                  {openingCheckout ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Award className="w-4 h-4" />
                  )}
                  <span>Upgrade to Pro — $2/year</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewPricing();
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:border-[var(--pl-accent)] transition-colors cursor-pointer"
                >
                  <span>Compare Plans</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-center gap-1.5 text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Secure checkout powered by Paddle · 14-day refund policy · Cancel anytime</span>
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
