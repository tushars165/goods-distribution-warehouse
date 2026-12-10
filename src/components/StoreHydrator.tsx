'use client';

import { useEffect } from 'react';
import { STORE_STORAGE_KEY, useStore } from '@/lib/store';

/**
 * Restores the saved state after the first render (avoids hydration mismatches), and keeps
 * browser tabs in sync: a pick in one tab shows up on the dashboard in another straight away.
 */
export default function StoreHydrator() {
  useEffect(() => {
    void useStore.persist.rehydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORE_STORAGE_KEY) void useStore.persist.rehydrate();
    };
    // Follow the device's real connection: queue picks when it drops, replay when it returns.
    const onOffline = () => useStore.getState().goOffline();
    const onOnline = () => useStore.getState().goOnline();
    window.addEventListener('storage', onStorage);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);
  return null;
}
