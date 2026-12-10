'use client';

import { useState } from 'react';
import { Flag, PackageCheck, ScrollText, Users } from 'lucide-react';
import { Chip, Panel } from '@/components/ui';
import { EVENT_LABEL, describeEvent } from '@/lib/logic';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { PickEvent } from '@/lib/types';

const GROUPS: Record<string, PickEvent['type'][] | null> = {
  'All events': null,
  Picks: ['pick', 'scan_ok', 'scan_mismatch'],
  'Tasks & time': ['login', 'clock_in', 'clock_out', 'task_start', 'task_pause', 'task_resume', 'task_finish', 'task_checked'],
  'Issues & UBD': ['flag', 'ubd_entry', 'ubd_scan', 'discrepancy_resolved'],
  'Supervisor & admin': ['reassign', 'priority', 'setting', 'erp_sync', 'shift_change'],
};

const time = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function AuditScreen() {
  const events = useStore((s) => s.events);
  const mounted = useNow(60000) !== null; // times and IDs are client-only, so render rows after mount
  const [group, setGroup] = useState('All events');
  const [who, setWho] = useState('');
  const people = [...new Set(events.map((e) => e.who).filter(Boolean))] as string[];
  const types = GROUPS[group];
  const shown = (mounted ? [...events] : [])
    .reverse()
    .filter((e) => (!types || types.includes(e.type)) && (!who || e.who === who));
  const queued = events.filter((e) => !e.synced).length;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="lede">
            Every scan, pick, flag, use-by date and supervisor action, with who did it and when. Append-only: entries are
            never edited or deleted.
          </p>
        </div>
        <Chip tone={queued ? 'warn' : 'good'}>{queued ? `${queued} waiting to sync` : '● All events synced'}</Chip>
      </div>
      <div className="stat-row">
        {([
          ['Events today', events.length, 'every action recorded', ScrollText, ''],
          ['Lines picked', events.filter((e) => e.type === 'pick').length, `${events.filter((e) => e.type === 'scan_ok').length} barcode scans`, PackageCheck, 'orange'],
          ['Issues flagged', events.filter((e) => e.type === 'flag' || e.type === 'scan_mismatch').length, 'shortages, damage, wrong scans', Flag, 'berry'],
          ['People', people.length, 'pickers, supervisors, admins', Users, 'info'],
        ] as const).map(([label, n, sub, Icon, tone]) => (
          <div key={label} className={`kpi stat ${tone}`}>
            <span className="k-ico"><Icon className="icon" /></span>
            <div className="k-label">{label}</div>
            <div className="k-val num">{mounted ? n : '–'}</div>
            <div className="k-sub">{sub}</div>
          </div>
        ))}
      </div>
      <Panel
        title={`${shown.length} event${shown.length === 1 ? '' : 's'}`}
        sub="Newest first · today"
        actions={
          <div className="filters">
            <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Event type">
              {Object.keys(GROUPS).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Person">
              <option value="">Everyone</option>
              {people.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        }
        flush
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Time</th>
                <th>Who</th>
                <th>Event</th>
                <th>Detail</th>
                <th>Event ID</th>
                <th>ERP</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id}>
                  <td className="ts">{time(e.at)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{e.who ?? '–'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <strong>{EVENT_LABEL[e.type]}</strong>
                  </td>
                  <td className="small">{describeEvent(e)}</td>
                  <td className="mono small muted" data-tip="Unique ID: the ERP ignores any event ID it has already received">
                    {e.id.slice(-8)}
                  </td>
                  <td>{e.synced ? <Chip tone="good">Synced</Chip> : <Chip tone="warn">Queued</Chip>}</td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={6} className="empty">
                    No events match. Pick a few lines on the Picker iPad to see them appear here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
      {mounted && (
        <div className="grid-2" style={{ marginTop: 16 }}>
          <Panel title="Activity by person" sub="Events recorded today">
            <div className="hbar">
              {people
                .map((p) => [p, events.filter((e) => e.who === p).length] as const)
                .sort((a, b) => b[1] - a[1])
                .map(([p, n], _i, all) => (
                  <div className="hbar-row" key={p} style={{ gridTemplateColumns: '100px minmax(0,1fr) 40px' }}>
                    <span>{p}</span>
                    <div className="hbar-track"><span style={{ width: `${(n / all[0][1]) * 100}%` }} /></div>
                    <span className="num" style={{ textAlign: 'right' }}>{n}</span>
                  </div>
                ))}
            </div>
          </Panel>
          <Panel title="Activity by type" sub="What happened today">
            <div className="hbar">
              {Object.entries(GROUPS)
                .filter(([, t]) => t)
                .map(([g, t]) => [g, events.filter((e) => t!.includes(e.type)).length] as const)
                .map(([g, n], i, all) => (
                  <div className="hbar-row" key={g} style={{ gridTemplateColumns: '140px minmax(0,1fr) 40px' }}>
                    <span>{g}</span>
                    <div className="hbar-track" style={{ ['--bc' as string]: ['var(--accent)', 'var(--info)', 'var(--accent-2)', 'var(--accent-3)'][i] }}>
                      <span style={{ width: `${(n / Math.max(1, ...all.map((x) => x[1]))) * 100}%` }} />
                    </div>
                    <span className="num" style={{ textAlign: 'right' }}>{n}</span>
                  </div>
                ))}
            </div>
          </Panel>
        </div>
      )}
    </main>
  );
}
