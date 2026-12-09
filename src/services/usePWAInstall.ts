import { useEffect, useState, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredPWAInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

// Shared module-level store so all components (App, Header, Sidebar, Modal)
// stay synchronized and never miss an early beforeinstallprompt event.
let sharedDeferredPrompt: BeforeInstallPromptEvent | null =
  typeof window !== 'undefined' ? window.__deferredPWAInstallPrompt || null : null;

let sharedIsInstalled = false;
let initializedListeners = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function ensureGlobalListeners() {
  if (initializedListeners || typeof window === 'undefined') return;
  initializedListeners = true;

  sharedIsInstalled = detectStandalone();
  if (window.__deferredPWAInstallPrompt) {
    sharedDeferredPrompt = window.__deferredPWAInstallPrompt;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    window.__deferredPWAInstallPrompt = sharedDeferredPrompt;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    sharedIsInstalled = true;
    sharedDeferredPrompt = null;
    window.__deferredPWAInstallPrompt = null;
    notifyListeners();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', (e) => {
      sharedIsInstalled = e.matches || detectStandalone();
      notifyListeners();
    });
  }
}

export function usePWAInstall() {
  ensureGlobalListeners();

  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const onStoreChange = () => forceUpdate((n) => n + 1);
    listeners.add(onStoreChange);

    // Sync immediately in case window.__deferredPWAInstallPrompt was set before mount
    if (typeof window !== 'undefined' && window.__deferredPWAInstallPrompt && !sharedDeferredPrompt) {
      sharedDeferredPrompt = window.__deferredPWAInstallPrompt;
      forceUpdate((n) => n + 1);
    }

    return () => {
      listeners.delete(onStoreChange);
    };
  }, []);

  const userAgent = typeof window !== 'undefined' ? window.navigator.userAgent.toLowerCase() : '';
  const isIOS = /iphone|ipad|ipod/.test(userAgent) && !(typeof window !== 'undefined' && (window as any).MSStream);
  const isAndroid = /android/.test(userAgent);
  const isInIframe =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return window.self !== window.top;
          } catch {
            return true;
          }
        })()
      : false;

  const isStandalone = detectStandalone();
  const isInstalled = sharedIsInstalled || isStandalone;
  const canPromptDirectly = !!sharedDeferredPrompt;

  const install = useCallback(async (): Promise<boolean> => {
    const promptEvent = sharedDeferredPrompt || (typeof window !== 'undefined' ? window.__deferredPWAInstallPrompt : null);
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        sharedIsInstalled = true;
        sharedDeferredPrompt = null;
        if (typeof window !== 'undefined') {
          window.__deferredPWAInstallPrompt = null;
        }
        notifyListeners();
        return true;
      }
      return false;
    } catch (err) {
      console.warn('Install prompt failed:', err);
      return false;
    }
  }, []);

  return {
    isInstallable: canPromptDirectly || isIOS,
    canPromptDirectly,
    isInstalled,
    isStandalone,
    isIOS,
    isAndroid,
    isInIframe,
    install,
  };
}
