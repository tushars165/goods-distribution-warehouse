'use client';

import { MapPin } from 'lucide-react';
import { Chip, Panel, type Tone } from '@/components/ui';
import { SITES, PICKER_TODAY, PRIYA_BASE_CARTONS, PRIYA_BASE_ORDERS, PRODUCTS } from '@/lib/data';
import { useNow, usePickerPositions } from '@/lib/hooks';
import { initials, LEASE_MS, taskOrders, taskPicked } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { BoardTask, SiteCode } from '@/lib/types';

/**
 * Live status per picker with today's carton and order totals. A picker's iPad renews its lock
 * every 20 s; if nothing is heard for a minute they show as "No signal" (e.g. deep in the freezer).
 */
export default function PickersNow({ rows }: { rows: BoardTask[] }) {
  const tasks = useStore((s) => s.tasks);
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const now = useNow(5000) ?? 0;
  const positions = usePickerPositions();
  const view = useStore((s) => s.adminSite);
  const clocks = useStore((s) => s.clocks);
  const all = users.filter((u) => u.active && (roles[u.role] ?? []).includes('tasks.pick') && !(roles[u.role] ?? []).includes('dashboard.view'));
  // In a site view: whoever is clocked in there now, else people whose home site it is.
  const siteNow = (name: string, home: SiteCode) => clocks.find((c) => c.who === name && c.out === null)?.site ?? home;
  const pickers = view === 'all' ? all : all.filter((u) => siteNow(u.name, u.homeSite) === view);

  return (
    <Panel title="Pickers now" sub={view === 'all' ? 'Live status and today’s totals' : `At ${SITES[view].name} now`} flush>
      {pickers.map(({ name: p }) => {
        const mine = tasks.filter((t) => t.assignee === p);
        const open = mine.find((t) => t.status === 'active' || t.status === 'paused');
        const [baseC, baseO] = p === 'Priya S.' ? [PRIYA_BASE_CARTONS, PRIYA_BASE_ORDERS] : PICKER_TODAY[p] ?? [0, 0];
        const ctn = baseC + mine.reduce((a, t) => a + taskPicked(t), 0);
        const orders = baseO + mine.filter((t) => t.status === 'done').reduce((a, t) => a + taskOrders(t), 0);
        let st: [string, Tone, string];
        if (open) {
          const seen = open.lease ? open.lease.expiresAt - LEASE_MS : 0;
          const quiet = now - seen;
          if (open.status === 'active' && open.lease && quiet > 60_000)
            st = ['No signal', 'warn', `Last heard ${Math.round(quiet / 60000)} min ago on ${open.lease.device} · picks queue on the iPad`];
          else if (open.status === 'active')
            st = ['Picking', 'info', `${open.title} · ${PRODUCTS[open.lines[open.idx].code].location}${open.lease ? ` · ${open.lease.device}` : ''}`];
          else st = ['Paused', 'warn', open.title];
        } else {
          const cur = rows.find((r) => !r.live && r.picker === p && r.status === 'in_progress');
          st = cur ? ['Picking', 'info', cur.label] : ['Between tasks', 'neutral', 'Waiting for next task'];
        }
        return (
          <div className="pk-row" key={p}>
            <span className="avatar" aria-hidden>{initials(p)}</span>
            <div className="grow">
              <div className="row" style={{ gap: 6 }}>
                <strong>{p}</strong>
                {view === 'all' && <span className="small muted">{SITES[siteNow(p, users.find((u) => u.name === p)?.homeSite ?? 'MAIN')].short}</span>}
                <Chip tone={st[1]}>{st[0]}</Chip>
              </div>
              <div className="what">{st[2]}</div>
              {positions[p] && (
                <div className="what" data-tip="Last bay check-in or scan">
                  <MapPin className="icon" style={{ width: 12, verticalAlign: -1 }} /> {positions[p].bay} · {Math.max(0, Math.round((now - positions[p].at) / 60000))} min ago
                </div>
              )}
            </div>
            <span className="num small" style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
              <strong>{ctn}</strong> CTN
              <br />
              <span className="muted">{orders} orders</span>
            </span>
          </div>
        );
      })}
    </Panel>
  );
}
