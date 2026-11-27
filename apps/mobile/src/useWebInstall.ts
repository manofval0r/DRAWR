import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform?: string;
  }>;
  prompt(): Promise<void>;
}

interface WebInstallNavigator extends Navigator {
  install?: () => Promise<unknown>;
  standalone?: boolean;
}

export interface WebInstallState {
  canInstall: boolean;
  installing: boolean;
  promptInstall: () => Promise<boolean>;
}

function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as WebInstallNavigator | undefined)?.standalone,
  );
  return mediaStandalone || iosStandalone;
}

function hasNavigatorInstallApi(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof (navigator as WebInstallNavigator).install === 'function';
}

export function useWebInstall(): WebInstallState {
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [hasDeferredPrompt, setHasDeferredPrompt] = useState(false);
  const [hasNativeInstallApi, setHasNativeInstallApi] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    if (isStandaloneDisplay()) {
      setInstalled(true);
      return;
    }

    setHasNativeInstallApi(hasNavigatorInstallApi());

    const onBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent;
      if (typeof promptEvent.prompt !== 'function') return;
      promptEvent.preventDefault();
      deferredPromptRef.current = promptEvent;
      setHasDeferredPrompt(true);
    };

    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      setHasDeferredPrompt(false);
      setInstalled(true);
    };

    const standaloneQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const onDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        onAppInstalled();
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    standaloneQuery?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      standaloneQuery?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || installed || installing) {
      return false;
    }

    const pendingEvent = deferredPromptRef.current;
    if (pendingEvent) {
      deferredPromptRef.current = null;
      setHasDeferredPrompt(false);
      setInstalling(true);
      try {
        await pendingEvent.prompt();
        const choice = await pendingEvent.userChoice;
        const accepted = choice?.outcome === 'accepted';
        if (accepted) {
          setInstalled(true);
        }
        return accepted;
      } catch {
        return false;
      } finally {
        setInstalling(false);
      }
    }

    const nav = typeof navigator !== 'undefined' ? (navigator as WebInstallNavigator) : null;
    if (nav && typeof nav.install === 'function') {
      setInstalling(true);
      try {
        await nav.install();
        setInstalled(true);
        return true;
      } catch {
        return false;
      } finally {
        setInstalling(false);
      }
    }

    return false;
  }, [installed, installing]);

  const canInstall =
    Platform.OS === 'web' && !installed && (hasDeferredPrompt || hasNativeInstallApi);

  return {
    canInstall,
    installing,
    promptInstall,
  };
}
