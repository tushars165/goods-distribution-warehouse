'use client';

import { useEffect, useMemo, useState } from 'react';
import { PRODUCTS } from './data';
import { liveFigures } from './logic';
import { useStore } from './store';
import type { SiteCode } from './types';

/**
 * Current time, refreshed every `ms`. Returns null on the server and on the first client
 * render so time-dependent text never causes a hydration mismatch.
 */
export function useNow(ms = 1000, enabled = true): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (!enabled) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms, enabled]);
  return now;
}

/** True once the saved demo state has been loaded from browser storage. */
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setH(true));
    if (useStore.persist.hasHydrated()) setH(true);
    return unsub;
  }, []);
  return h;
}

/** Runs ERP pull + push every 10 s while auto-sync is on (stands in for the server's sync worker). */
export function useAutoSync() {
  const auto = useStore((s) => s.erp.autoSync);
  const offline = useStore((s) => s.offline);
  useEffect(() => {
    if (!auto || offline) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      useStore.getState().erpPull(true);
      useStore.getState().erpPush(true);
    }, 10_000);
    return () => clearInterval(t);
  }, [auto, offline]);
}

/** Today's figures from PickFlow itself (picks confirmed, tasks finished), optionally for one site. Refreshes as work happens. */
export function useLiveFigures(site: SiteCode | 'all' = 'all') {
  const tasks = useStore((s) => s.tasks);
  const events = useStore((s) => s.events);
  const now = useNow(30000);
  return useMemo(
    () => liveFigures(site === 'all' ? tasks : tasks.filter((t) => t.site === site), events, now ?? Date.now()),
    [tasks, events, now, site],
  );
}

/**
 * Where each picker was last seen: the bay of their latest bay check-in, scan or pick.
 * Warehouses block GPS, so the last scanned bay is the position.
 */
export function usePickerPositions(site?: SiteCode) {
  const events = useStore((s) => s.events);
  const tasks = useStore((s) => s.tasks);
  return useMemo(() => {
    const siteOf = new Map(tasks.map((t) => [t.id, t.site]));
    const out: Record<string, { bay: string; at: number; code: string; site?: SiteCode }> = {};
    for (const e of events) {
      if (!e.who || !['bay_ok', 'scan_ok', 'pick'].includes(e.type)) continue;
      const d = e.detail as { code?: string; task?: string; bay?: string; site?: SiteCode } | null;
      if (!d?.code || !PRODUCTS[d.code]) continue;
      const where = d.site ?? (d.task ? siteOf.get(d.task) : undefined);
      if (site && where && where !== site) continue;
      if (!out[e.who] || out[e.who].at <= e.at) out[e.who] = { bay: d.bay ?? PRODUCTS[d.code].location, at: e.at, code: d.code, site: where };
    }
    return out;
  }, [events, tasks, site]);
}
