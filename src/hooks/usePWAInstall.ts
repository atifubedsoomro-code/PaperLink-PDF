import { useState, useEffect, useCallback, useMemo } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Keep a module-level listener + cached event so multiple mounted Install buttons
// (Top Bar + Home Page) always stay synchronized even if the prompt fired before mount.
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptSubscribers = new Set<(evt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    promptSubscribers.forEach((cb) => cb(sharedDeferredPrompt));
  });
  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    promptSubscribers.forEach((cb) => cb(null));
  });
}

function hasInstallQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('install') ?? params.get('download');
    return val === '1' || val === 'true' || val === 'app';
  } catch {
    return false;
  }
}

export function buildDirectInstallUrl(): string {
  if (typeof window === 'undefined') return 'https://paperlink.app/?install=1';
  try {
    const url = new URL(window.location.origin);
    url.searchParams.set('install', '1');
    return url.toString();
  } catch {
    return `${window.location.origin}/?install=1`;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => sharedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [autoOpenInstallModal, setAutoOpenInstallModal] = useState<boolean>(hasInstallQueryParam);

  const directInstallUrl = useMemo(() => buildDirectInstallUrl(), []);

  useEffect(() => {
    const checkInstalled = () => {
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
      if ((navigator as any).standalone === true) return true;
      return false;
    };

    setIsInstalled(checkInstalled());

    const ua = navigator.userAgent || '';
    setIsIOS(/iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream);
    setIsAndroid(/Android/i.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      sharedDeferredPrompt = bip;
      setDeferredPrompt(bip);
    };

    const handleAppInstalled = () => {
      sharedDeferredPrompt = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    promptSubscribers.add(setDeferredPrompt);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      promptSubscribers.delete(setDeferredPrompt);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    const target = deferredPrompt || sharedDeferredPrompt;
    if (!target) return false;
    setIsInstalling(true);
    try {
      await target.prompt();
      const { outcome } = await target.userChoice;
      sharedDeferredPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
        return true;
      }
      return false;
    } finally {
      setIsInstalling(false);
    }
  }, [deferredPrompt]);

  const dismissAutoInstallModal = useCallback(() => {
    setAutoOpenInstallModal(false);
    if (typeof window !== 'undefined' && hasInstallQueryParam()) {
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('install');
        cleanUrl.searchParams.delete('download');
        window.history.replaceState(window.history.state, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      } catch {
        // ignore sandboxed history restrictions
      }
    }
  }, []);

  return {
    canInstall: Boolean(deferredPrompt || sharedDeferredPrompt) && !isInstalled,
    isInstalled,
    isIOS,
    isAndroid,
    isInstalling,
    directInstallUrl,
    autoOpenInstallModal,
    dismissAutoInstallModal,
    promptInstall,
  };
}
