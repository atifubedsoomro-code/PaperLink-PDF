import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';
import type { ConsentChoice } from '../services/consent';

interface ConsentBannerProps {
  isOpen: boolean;
  currentChoice?: ConsentChoice | null;
  onAccept: () => void;
  onDecline: () => void;
  onOpenPrivacy: () => void;
}

export const ConsentBanner: React.FC<ConsentBannerProps> = ({
  isOpen,
  currentChoice = null,
  onAccept,
  onDecline,
  onOpenPrivacy,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onDecline();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [isOpen, onDecline]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby="paperlink-consent-title"
          aria-describedby="paperlink-consent-desc"
          tabIndex={-1}
          data-consent-banner="true"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={prefersReducedMotion ? { duration: 0.01 } : { duration: 0.22, ease: 'easeOut' }}
          className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 sm:left-4 sm:translate-x-0 z-40 w-[calc(100vw-1.5rem)] max-w-[400px] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-[0_14px_38px_-12px_rgba(15,23,42,0.24)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.65)] p-3.5 sm:p-4 text-zinc-900 dark:text-zinc-100 focus:outline-none"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0 mt-0.5 text-zinc-700 dark:text-zinc-200">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="paperlink-consent-title"
                  className="text-xs font-extrabold tracking-tight text-zinc-950 dark:text-white"
                >
                  Privacy &amp; device storage
                </h2>
                {currentChoice && (
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                    Current: {currentChoice === 'accepted' ? 'Accepted' : 'Declined'}
                  </span>
                )}
              </div>
              <p
                id="paperlink-consent-desc"
                className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed"
              >
                PaperLink stores your settings, drafts and sign-in on this device. Your documents
                are processed in your browser and never uploaded unless you choose Google Drive. See
                our{' '}
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onOpenPrivacy();
                    }
                  }}
                  className="font-semibold text-zinc-900 dark:text-white underline underline-offset-2 hover:opacity-80"
                >
                  Privacy Policy
                </a>
                .
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDecline}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold transition-colors cursor-pointer"
            >
              Decline optional
            </button>
            <button
              type="button"
              onClick={onAccept}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold transition-colors cursor-pointer"
            >
              Accept
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
