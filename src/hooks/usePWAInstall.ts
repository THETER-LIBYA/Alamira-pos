import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { getShopBasePath, isShopOnlyHost } from '../utils/domainRouting';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaAppKind = 'pos' | 'shop';

let earlyDeferredPrompt: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    earlyDeferredPrompt = e as BeforeInstallPromptEvent;
  });
}

function detectCurrentAppKind(override?: PwaAppKind): PwaAppKind {
  if (override) return override;
  if (typeof window === 'undefined') return 'pos';
  const pathname = (window.location.pathname || '/').toLowerCase();
  if (
    isShopOnlyHost(window.location.hostname) ||
    pathname === '/shop' ||
    pathname.startsWith('/shop/')
  ) {
    return 'shop';
  }
  return 'pos';
}

export function usePWAInstall(appKindOverride?: PwaAppKind) {
  const appKind = detectCurrentAppKind(appKindOverride);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => earlyDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateSwFn, setUpdateSwFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    if (earlyDeferredPrompt) {
      setDeferredPrompt(earlyDeferredPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const evt = e as BeforeInstallPromptEvent;
      earlyDeferredPrompt = evt;
      setDeferredPrompt(evt);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      earlyDeferredPrompt = null;
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (appKind === 'shop') {
      if ('serviceWorker' in navigator) {
        const shopScope = getShopBasePath(window.location.hostname);
        navigator.serviceWorker
          .register('/shop-sw.js', { scope: shopScope })
          .then((reg) => {
            if (reg.waiting) {
              setNeedRefresh(true);
            }
            reg.addEventListener('updatefound', () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener('statechange', () => {
                if (installing.state === 'installed') {
                  if (navigator.serviceWorker.controller) {
                    setNeedRefresh(true);
                  } else {
                    setOfflineReady(true);
                  }
                }
              });
            });
            setUpdateSwFn(() => async () => {
              if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
              window.location.reload();
            });
          })
          .catch(() => {
            // Service worker registration optional in unsupported contexts
          });
      }
    } else {
      try {
        const updateSW = registerSW({
          immediate: true,
          onOfflineReady() {
            setOfflineReady(true);
          },
          onNeedRefresh() {
            setNeedRefresh(true);
          },
        });
        setUpdateSwFn(() => updateSW);
      } catch {
        // Service worker registration optional in unsupported contexts
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [appKind]);

  const install = async () => {
    const activePrompt = deferredPrompt ?? earlyDeferredPrompt;
    if (!activePrompt) return false;
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      earlyDeferredPrompt = null;
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const applyUpdate = async () => {
    if (updateSwFn) {
      await updateSwFn(true);
      setNeedRefresh(false);
    }
  };

  return {
    appKind,
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    offlineReady,
    needRefresh,
    install,
    applyUpdate,
    dismissOfflineReady: () => setOfflineReady(false),
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
