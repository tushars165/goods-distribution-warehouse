'use client';

import { AlertOctagon, Ban, HelpCircle, PackageMinus, Pause, Play, Repeat, Square } from 'lucide-react';
import { CUSTOMERS as ALL_CUSTOMERS, DEFAULT_SITE, SHIFT_TYPES, SITES } from '@/lib/data';
import { finishBlockers, inPlay, isoDay } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickEvent, PickTask } from '@/lib/types';

export const hm = (ms: number) => (ms ? new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }) : '–');
export const hms = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Minutes until a "HH:MM" departure today (negative once it has left). */
export function minsUntil(departs: string, now: number | null) {
  if (!now) return null;
  const [h, m] = departs.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return Math.round((d.getTime() - now) / 60000);
}

export function countdown(mins: number | null) {
  if (mins === null) return '';
  if (mins <= 0) return 'departed';
  const h = Math.floor(mins / 60);
  return h ? `in ${h}h ${mins % 60}m` : `in ${mins}m`;
}

/** Unique customer / order pairs on a task, in pick order. */
export function taskCustomers(t: PickTask) {
  return [...new Map(t.lines.flatMap((l) => l.split).map((s) => [s.orderNo, s])).values()];
}

export function useCustomerName() {
  const customers = useStore((s) => s.customers);
  return (code: string) => (customers[code] ?? ALL_CUSTOMERS[code])?.name ?? code;
}

/** The signed-in picker's tasks for the current picking method, with offline edits applied. In-flight first. */
export function useMyTasks() {
  const method = useStore((s) => s.method);
  const tasks = useStore((s) => s.tasks);
  const localTasks = useStore((s) => s.localTasks);
  const user = useStore((s) => s.user);
  const site = useStore((s) => s.site);
  // Only work at the warehouse this iPad is in.
  const mine = tasks.filter((t) => inPlay(t, method) && t.assignee === user && t.site === site).map((t) => localTasks[t.id] ?? t);
  const rank = (t: PickTask) => (t.status === 'active' ? 0 : t.status === 'paused' ? 1 : t.status === 'assigned' ? 2 : 3);
  return [...mine].sort((a, b) => rank(a) - rank(b));
}

/** Events recorded against the signed-in picker. */
export function useMyEvents(): PickEvent[] {
  const events = useStore((s) => s.events);
  const user = useStore((s) => s.user);
  return events.filter((e) => e.who === user);
}

export const eventTask = (e: PickEvent) => (e.detail as { task?: string } | null)?.task;
export const eventMode = (e: PickEvent) => (e.detail as { mode?: string } | null)?.mode;

/** Start / Pause / Resume / Finish for a task, usable from any list. */
export function TaskControls({ t, size = 'touch', quiet }: { t: PickTask; size?: 'touch' | 'lg'; quiet?: boolean }) {
  const customers = useStore((s) => s.customers);
  const { taskAction, openTask } = useStore.getState();
  const blockers = finishBlockers(t, customers);
  if (t.status === 'done')
    return (
      <div className="pk-ctrls">
        <button type="button" className={`btn ${size}`} onClick={() => openTask(t.id)}>View summary</button>
      </div>
    );
  return (
    <div className="pk-ctrls">
      {t.status === 'assigned' && (
        <button type="button" className={`btn ${size} ${quiet ? '' : 'primary'}`} onClick={() => taskAction(t.id, 'start')}>
          <Play className="icon" /> Start
        </button>
      )}
      {t.status === 'active' && (
        <button type="button" className={`btn ${size}`} onClick={() => taskAction(t.id, 'pause')}>
          <Pause className="icon" /> Pause
        </button>
      )}
      {t.status === 'paused' && (
        <button type="button" className={`btn ${size} primary`} onClick={() => taskAction(t.id, 'resume')}>
          <Play className="icon" /> Resume
        </button>
      )}
      {t.status !== 'assigned' && (
        <button
          type="button"
          className={`btn ${size} good`}
          disabled={blockers.length > 0}
          onClick={() => taskAction(t.id, 'finish')}
          data-tip={blockers.length ? blockers.join(' · ') : 'Finish and record the time'}
        >
          <Square className="icon" /> Finish
        </button>
      )}
    </div>
  );
}

export const FLAG_KIND = [
  ['oos', 'Out of stock', 'bad'],
  ['dmg', 'Damaged stock', 'orange'],
  ['short', 'Shortages', 'warn'],
  ['sub', 'Substitution', 'info'],
  ['sup', 'Needs supervisor', 'berry'],
] as const;
export type FlagKind = (typeof FLAG_KIND)[number][0];

export const flagKind = (label: string): FlagKind =>
  label.startsWith('Out of stock') ? 'oos' : label.startsWith('Damaged') ? 'dmg' : label.startsWith('Short') ? 'short' : label.startsWith('Substitution') ? 'sub' : 'sup';


/** Today's rostered shift and clock status for the signed-in picker. */
export function useMyShift() {
  const user = useStore((s) => s.user);
  const roster = useStore((s) => s.roster);
  const rosterSites = useStore((s) => s.rosterSites);
  const users = useStore((s) => s.users);
  const here = useStore((s) => s.site);
  const clocks = useStore((s) => s.clocks);
  const today = isoDay(Date.now());
  const code = user ? roster[user]?.[today] : undefined;
  const open = clocks.find((c) => c.who === user && c.out === null) ?? null;
  const todays = clocks.filter((c) => c.who === user && c.date === today);
  const home = users.find((u) => u.name === user)?.homeSite ?? DEFAULT_SITE;
  /** Site a rostered day is worked at: an explicit roster site, else home. */
  const siteOn = (date: string) => (user ? rosterSites[user]?.[date] : undefined) ?? home;
  return {
    user, today, code, shift: code ? SHIFT_TYPES[code] : null, open, todays, roster: user ? roster[user] ?? {} : {},
    home, here, siteOn, shiftSite: code ? siteOn(today) : null, siteName: (k: keyof typeof SITES) => SITES[k].name,
  };
}

export const ISSUE_ICON: Record<FlagKind, typeof Ban> = { oos: Ban, dmg: AlertOctagon, short: PackageMinus, sub: Repeat, sup: HelpCircle };

export interface IssueRow {
  id: string;
  at: number;
  kind: FlagKind;
  label: string;
  code: string;
  taskId: string;
  status: 'open' | 'closed';
}

/** Issues this picker raised (flags, plus lines confirmed short), newest first, with the supervisor's status. */
export function useMyIssues(): IssueRow[] {
  const live = useStore((s) => s.liveDiscrepancies);
  const events = useMyEvents();
  const mine = useMyTasks();
  const taskById = Object.fromEntries(mine.map((t) => [t.id, t]));
  const statusOf = (id: string) => live.find((d) => d.id === id)?.status ?? 'open';
  const rows: IssueRow[] = [];
  for (const e of events) {
    const task = eventTask(e);
    const d = e.detail as { code?: string; reason?: string; qty?: number; req?: number };
    if (!task || !taskById[task] || !d.code) continue;
    if (e.type === 'flag' && d.reason) {
      rows.push({ id: e.id, at: e.at, kind: flagKind(d.reason), label: d.reason, code: d.code, taskId: task, status: statusOf(`F-${e.id}`) });
    }
    if (e.type === 'pick' && d.qty !== undefined && d.req !== undefined && d.qty < d.req) {
      const line = taskById[task].lines.find((l) => l.code === d.code);
      // Only the latest short confirm counts, and only while the line is still short.
      if (!line?.done || (line.picked ?? 0) >= line.req) continue;
      const prev = rows.findIndex((r) => r.taskId === task && r.code === d.code && r.id.startsWith('S-'));
      if (prev >= 0) rows.splice(prev, 1);
      rows.push({ id: `S-${e.id}`, at: e.at, kind: 'short', label: `Short ${d.req - d.qty}`, code: d.code, taskId: task, status: statusOf(`L-${task}-${d.code}-short`) });
    }
  }
  return rows.sort((a, b) => b.at - a.at);
}
