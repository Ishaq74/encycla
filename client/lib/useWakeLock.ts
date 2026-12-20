import { useEffect } from 'react';

type WakeLockSentinelLike = {
  released?: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', listener: () => void): void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
};

/**
 * Keep the phone screen on while the streamer is on the mobile live page (D-125).
 * Fails silently when the API is missing, the page is in the background, or the
 * browser refuses the lock (no user gesture yet, battery saver, etc.).
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return undefined;
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock) return undefined;

    let cancelled = false;
    let lock: WakeLockSentinelLike | null = null;

    async function request(): Promise<void> {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        lock = await nav.wakeLock!.request('screen');
      } catch {
        lock = null;
      }
    }

    function onVisibility(): void {
      if (document.visibilityState === 'visible') void request();
    }

    void request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      const current = lock;
      lock = null;
      void current?.release().catch(() => undefined);
    };
  }, [active]);
}
