'use client';

import { ArrowRight, CheckCheck, CloudOff, CloudUpload, Database, Inbox, Lock, LockOpen, RefreshCw, Server, ShieldAlert, Smartphone, Tablet, Wifi, WifiOff } from 'lucide-react';
import { Chip, Panel } from '@/components/ui';
import Banner from '@/components/ui/Banner';
import { useNow } from '@/lib/hooks';
import { inPlay, LEASE_MS } from '@/lib/logic';
import { useStore } from '@/lib/store';

const STRATEGY: [string, string][] = [
  ['Offline-first iPad app', 'Tasks, products and locations are cached on the iPad when the picker starts. Picking never waits for Wi-Fi.'],
  ['Outbox with unique IDs', 'Every scan, pick, UBD entry and flag is saved locally as a command with a UUID, in order, before the screen updates.'],
  ['Automatic, safe replay', 'When the iPad is back in range it sends the outbox in order. The server ignores any command ID it has already applied, so retries never double-count.'],
  ['One task, one iPad (lock)', 'Starting a task takes a lock for that device, renewed every 20 s. Other iPads are blocked from the same task, so two pickers can’t pick the same lines.'],
  ['No new tasks offline', 'Without a connection a picker can keep going on tasks already on their iPad, but can’t start a new one, which could clash with another picker.'],
  ['Conflicts go to a person', 'If a supervisor reassigned a task while an iPad was offline, its queued changes are rejected and shown to the supervisor to review, never silently merged.'],
  ['Visible signal', 'The dashboard shows “No signal” when an iPad hasn’t been heard from for a minute, so supervisors know a picker is in the freezer, not idle.'],
  ['Traceable end to end', 'Every synced change lands in the audit trail with the picker, device and original time of the scan, not the time it synced.'],
];

const ago = (now: number, t: number) => `${Math.max(0, Math.round((now - t) / 1000))}s`;

export default function SyncScreen() {
  const s = useStore();
  const now = useNow(1000) ?? 0;
  const { toggleWifi, releaseLease } = useStore.getState();
  const live = s.tasks.filter((t) => inPlay(t, s.method));
  const deviceLog = [...s.syncLog].filter((e) => e.dir === 'device').reverse().slice(0, 12);

  return (
    <main className="page">
      <Banner image="/images/chiller.jpg" title="Patchy Wi-Fi & duplicate picks">
        <p>Picking carries on in freezer and chiller dead spots, and two pickers can never pick the same order line.</p>
      </Banner>

      <div className="stat-row">
        <div className="kpi stat"><span className="k-ico"><CheckCheck className="icon" /></span><div className="k-label">Changes applied</div><div className="k-val num">{s.processedOps.length}</div><div className="k-sub">each exactly once</div></div>
        <div className="kpi stat orange"><span className="k-ico"><CloudUpload className="icon" /></span><div className="k-label">Waiting on this device</div><div className="k-val num">{s.outbox.length}</div><div className="k-sub">{s.offline ? 'offline · queued' : 'online · nothing held'}</div></div>
        <div className="kpi stat info"><span className="k-ico"><Lock className="icon" /></span><div className="k-label">Tasks locked</div><div className="k-val num">{live.filter((t) => t.lease && t.lease.expiresAt > now).length}</div><div className="k-sub">one iPad per task</div></div>
        <div className="kpi stat berry"><span className="k-ico"><ShieldAlert className="icon" /></span><div className="k-label">Conflicts</div><div className="k-val num">{s.conflicts.length}</div><div className="k-sub">sent for review</div></div>
      </div>

      <Panel title="How offline sync works">
        <div className="strategy">
          {STRATEGY.map(([t, d], i) => (
            <div key={t}>
              <span className="num-badge">{i + 1}</span>
              <strong>{t}</strong>
              <span className="small muted">{d}</span>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel title="This device" sub={s.deviceId}>
          <div className="stack">
            <div className="mini-device">
              <div className="row">
                <Smartphone className="icon" />
                <strong>{s.deviceId}</strong>
                <Chip tone={s.offline ? 'warn' : 'good'}>{s.offline ? 'Offline' : 'Online'}</Chip>
                <span className="spacer" />
                <button type="button" className={`btn sm ${s.offline ? 'primary' : ''}`} onClick={toggleWifi}>
                  {s.offline ? <><Wifi className="icon" /> Reconnect</> : <><WifiOff className="icon" /> Work offline</>}
                </button>
              </div>
              <span className="small muted">
                Outbox: <strong>{s.outbox.length}</strong> change{s.outbox.length === 1 ? '' : 's'} waiting · <strong>{s.processedOps.length}</strong> changes applied by the server
              </span>
              {s.outbox.slice(-5).map((c) => (
                <span key={c.opId} className="small mono">⏳ {c.kind} · {c.opId.slice(0, 8)}</span>
              ))}
            </div>
            <div className="flow-line" aria-label="Sync path">
              <div className="flow-node"><Tablet className="icon" /><strong>iPad</strong><span className="muted">scan & pick</span></div>
              <ArrowRight className="icon flow-arrow" />
              <div className="flow-node"><Inbox className="icon" /><strong>{s.outbox.length}</strong><span className="muted">outbox</span></div>
              <ArrowRight className="icon flow-arrow" />
              <div className="flow-node"><Server className="icon" /><strong>{s.processedOps.length}</strong><span className="muted">applied</span></div>
              <ArrowRight className="icon flow-arrow" />
              <div className="flow-node"><Database className="icon" /><strong>ERP</strong><span className="muted">every 10 s</span></div>
            </div>
            <p className="small muted">Each change carries a unique ID. If the same change arrives twice (for example after a dropped acknowledgement), the server recognises the ID and ignores it.</p>
          </div>
        </Panel>

        <Panel title="Task locks" sub="Which iPad holds each live task" flush>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Task</th><th>Picker</th><th>Lock</th><th /></tr></thead>
              <tbody>
                {live.map((t) => {
                  const held = t.lease && t.lease.expiresAt > now;
                  return (
                    <tr key={t.id}>
                      <td><strong>{t.title}</strong><div className="task-meta">{t.status}</div></td>
                      <td>{t.assignee}</td>
                      <td>
                        {held ? (
                          <span className="small">
                            <Chip tone="info"><Lock className="icon" style={{ width: 12 }} /> {t.lease!.device}</Chip>
                            <div className="task-meta">heard {ago(now, t.lease!.expiresAt - LEASE_MS)} ago · expires in {Math.round((t.lease!.expiresAt - now) / 60000)} min</div>
                          </span>
                        ) : <Chip><LockOpen className="icon" style={{ width: 12 }} /> Free</Chip>}
                      </td>
                      <td>
                        <div className="row" style={{ flexWrap: 'nowrap' }}>
                          <button type="button" className="btn sm" onClick={() => releaseLease(t.id)} disabled={!t.lease}>Release</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

        </Panel>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Panel title="Conflicts" sub="Rejected or blocked changes, for review" flush>
          {s.conflicts.length ? [...s.conflicts].reverse().slice(0, 12).map((c) => (
            <div className="log-item" key={c.id}>
              <span className="ts">{new Date(c.at).toLocaleTimeString('en-AU')}</span>
              <span><Chip tone="bad">{c.device}</Chip> <strong className="small">{c.who}</strong></span>
              <span className="small muted">{c.text}</span>
            </div>
          )) : <div className="empty-rich"><CloudOff className="icon" /><strong>No conflicts</strong><span className="small">Blocked or rejected changes from any iPad appear here for a supervisor to review.</span></div>}
        </Panel>
        <Panel title="Device sync log" flush>
          {deviceLog.length ? deviceLog.map((e) => (
            <div className="log-item" key={e.id}>
              <span className="ts">{new Date(e.at).toLocaleTimeString('en-AU')}</span>
              <span><RefreshCw className="icon" style={{ width: 14, verticalAlign: -2 }} /> <strong className="small">{e.entity}</strong></span>
              <span className="small muted">{e.text}</span>
            </div>
          )) : <div className="empty-rich"><RefreshCw className="icon" /><strong>No device syncs yet</strong><span className="small">When an iPad reconnects, this shows how many changes it sent, how many were applied and any duplicates ignored.</span></div>}
        </Panel>
      </div>
    </main>
  );
}
