import React, { useEffect, useState } from 'react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import {
  Check,
  CheckCircle2,
  Download,
  Link2,
  MonitorDown,
  Share,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

/**
 * Top Bar PWA Install Button:
 * Keeps the exact direct-install behavior for the Main Home Page top bar —
 * appears when the browser supports native installation (beforeinstallprompt)
 * or on iOS Safari, and directly triggers installation without extra descriptions.
 * Also opens a concise installer prompt when launched via a ?install=1 deep link.
 */
export const PWAInstallButton: React.FC = () => {
  const {
    canInstall,
    isInstalled,
    isIOS,
    isAndroid,
    isInstalling,
    autoOpenInstallModal,
    dismissAutoInstallModal,
    promptInstall,
  } = usePWAInstall();

  const [showIOSSheet, setShowIOSSheet] = useState(false);
  const [showDeepLinkModal, setShowDeepLinkModal] = useState(false);

  useEffect(() => {
    if (autoOpenInstallModal && !isInstalled) {
      setShowDeepLinkModal(true);
    }
  }, [autoOpenInstallModal, isInstalled]);

  const closeDeepLinkModal = () => {
    setShowDeepLinkModal(false);
    dismissAutoInstallModal();
  };

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIOSSheet(true);
    }
  };

  const iosSheetRef = useAccessibleModal(showIOSSheet, () => setShowIOSSheet(false));
  const deepLinkModalRef = useAccessibleModal(showDeepLinkModal, closeDeepLinkModal);

  const showTopBarButton = canInstall || isIOS;
  if (!showTopBarButton && !showDeepLinkModal) return null;

  return (
    <>
      {showTopBarButton && (
        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={isInstalling}
          title={
            isIOS
              ? 'Install PaperLink on your iPhone or iPad'
              : 'Install PaperLink as a Desktop or Mobile App'
          }
          className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-full border border-slate-200/95 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800/80 text-xs font-semibold text-slate-800 dark:text-zinc-100 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
        >
          {isIOS ? (
            <Share className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400 shrink-0" />
          )}
          <span className="hidden sm:inline whitespace-nowrap">
            {isInstalling ? 'Installing...' : 'Install App'}
          </span>
        </button>
      )}

      {/* iOS Safari Add-to-Home-Screen instruction sheet */}
      {showIOSSheet && (
        <div
          ref={iosSheetRef}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSSheet(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-install-title"
        >
          <div className="bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="pwa-ios-install-title" className="font-bold text-zinc-900 dark:text-white text-sm">
                  Install PaperLink
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Use it like a native app right from your Home Screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSSheet(false)}
                aria-label="Close install prompt"
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="text-xs text-zinc-700 dark:text-zinc-300 space-y-2.5">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-yellow-400/20 text-yellow-600 dark:text-yellow-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Tap the <strong className="text-zinc-900 dark:text-white">Share</strong> button in
                  Safari&apos;s bottom toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-yellow-400/20 text-yellow-600 dark:text-yellow-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Scroll down and tap{' '}
                  <strong className="text-zinc-900 dark:text-white">Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSSheet(false)}
              className="w-full py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold text-xs cursor-pointer transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* ?install=1 Shared Direct Install Link Prompt */}
      {showDeepLinkModal && (
        <div
          ref={deepLinkModalRef}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDeepLinkModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-deeplink-install-title"
        >
          <div className="bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 id="pwa-deeplink-install-title" className="text-sm font-extrabold text-zinc-900 dark:text-white truncate">
                    Install PaperLink App
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Direct standalone app installer
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeepLinkModal}
                aria-label="Close install dialog"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => void promptInstall().then((ok) => { if (ok) closeDeepLinkModal(); })}
                  disabled={isInstalling}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  <span>{isInstalling ? 'Installing...' : 'Install PaperLink Now'}</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-1.5">
                  <p className="font-bold text-zinc-900 dark:text-white">
                    {isIOS
                      ? 'Safari: Share → Add to Home Screen'
                      : isAndroid
                      ? 'Browser Menu (⋮) → Install App'
                      : 'Address Bar Install Icon or Menu → Install PaperLink'}
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Follow your browser prompt to add PaperLink directly to your desktop or home screen.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Compact Mini App Install Control for Profile & Settings headers/rows:
 * Zero large card and zero exposed full URL — just a crisp mini Install button
 * paired with a tiny optional one-click copy-link icon button.
 */
export const AppInstallMiniButton: React.FC = () => {
  const {
    canInstall,
    isInstalled,
    isIOS,
    isAndroid,
    isInstalling,
    directInstallUrl,
    promptInstall,
  } = usePWAInstall();

  const [copiedLink, setCopiedLink] = useState(false);
  const [showGuidePopover, setShowGuidePopover] = useState(false);

  const handleInstallAction = async () => {
    if (canInstall) {
      await promptInstall();
      return;
    }
    setShowGuidePopover((prev) => !prev);
  };

  const handleCopyMiniLink = async () => {
    try {
      await navigator.clipboard.writeText(directInstallUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe context
    }
  };

  return (
    <div className="relative inline-flex items-center gap-1 shrink-0">
      {isInstalled ? (
        <span
          title="PaperLink is installed on this device"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold whitespace-nowrap"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">App Ready</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallAction()}
          disabled={isInstalling}
          title={
            canInstall
              ? 'Install PaperLink Web App directly'
              : isIOS
              ? 'Tap for iPhone/iPad install step'
              : 'Install PaperLink Web App'
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-amber-500 dark:hover:border-yellow-400 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />
          <span className="hidden sm:inline">
            {isInstalling ? 'Installing...' : 'Install App'}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={() => void handleCopyMiniLink()}
        title={copiedLink ? 'Direct install link copied!' : 'Copy direct app install link'}
        aria-label="Copy direct app install link"
        className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
          copiedLink
            ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-[var(--pl-accent)] hover:text-zinc-950 dark:hover:text-white'
        }`}
      >
        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
      </button>

      {showGuidePopover && (
        <div
          role="dialog"
          aria-label="Quick app install guide"
          className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-full mt-1.5 z-50 w-64 p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl text-xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
              <MonitorDown className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
              <span>Install PaperLink</span>
            </span>
            <button
              type="button"
              onClick={() => setShowGuidePopover(false)}
              aria-label="Close"
              className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {isIOS
              ? 'Tap Safari’s Share button and select “Add to Home Screen”.'
              : isAndroid
              ? 'Open browser menu (⋮) and tap “Install app”.'
              : 'Click the Install icon in your Chrome or Edge address bar.'}
          </p>
        </div>
      )}
    </div>
  );
};
