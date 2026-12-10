'use client';

import { Bot, Hand } from 'lucide-react';
import { Chip, Switch } from '@/components/ui';
import { PRODUCTS } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { describeEvent, elapsed, EVENT_LABEL, fmtDuration } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickEvent } from '@/lib/types';
import { eventMode, eventTask, hm, hms, TaskControls, useMyEvents, useMyTasks } from './shared';

function ModeChip({ e }: { e: PickEvent | undefined }) {
  if (!e) return null;
  const auto = eventMode(e) === 'auto';
  return <Chip tone={auto ? 'info' : 'neutral'}>{auto ? <><Bot className="icon" style={{ width: 12 }} /> auto</> : <><Hand className="icon" style={{ width: 12 }} /> manual</>}</Chip>;
}

export default function ActivitySection() {
  const autoTime = useStore((s) => s.autoTime);
  const setAutoTime = useStore((s) => s.setAutoTime);
  const user = useStore((s) => s.user);
  const deviceId = useStore((s) => s.deviceId);
  const outbox = useStore((s) => s.outbox);
  const events = useMyEvents();
  const mine = useMyTasks();
  const now = useNow(1000);
  const feed = [...events].reverse().slice(0, 60);
  const picks = events.filter((e) => e.type === 'pick');
  const scanned = picks.filter((e) => !(e.detail as { manual?: boolean }).manual).length;

  return (
    <div className="stack">
      <div className="pk-head">
        <div>
          <p className="small">Every start, pause, finish and pick is timestamped and recorded against <strong>{user}</strong> on {deviceId}.</p>
        </div>
      </div>

      <div className="panel pk-mode">
        <div className="panel-b">
          <div className="pk-mode-row">
            <span className={`pk-mode-ico ${autoTime ? 'on' : ''}`}>{autoTime ? <Bot className="icon" /> : <Hand className="icon" />}</span>
            <div className="grow">
              <strong>{autoTime ? 'Automatic timestamps' : 'Manual timestamps'}</strong>
              <p className="small muted">
                {autoTime
                  ? 'Opening a task or making the first pick starts the clock; the last pick finishes it. You can still Start, Pause and Finish by hand.'
                  : 'Nothing starts or finishes on its own. Use Start, Pause, Resume and Finish to record the times yourself.'}
              </p>
            </div>
            <Switch checked={autoTime} onChange={() => setAutoTime(!autoTime)} label="Automatic timestamps" />
          </div>
        </div>
      </div>

      <div className="pk-stats">
        <div><span><strong>{picks.length}</strong><small>picks recorded</small></span></div>
        <div><span><strong>{scanned}</strong><small>barcode-confirmed</small></span></div>
        <div><span><strong>{picks.length - scanned}</strong><small>manual confirms</small></span></div>
        <div><span><strong>{outbox.length}</strong><small>waiting to sync</small></span></div>
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Task times</h2><span className="sub">Start / finish per task</span></div>
        <div className="table-wrap">
          <table className="pk-ttable">
            <thead>
              <tr>
                <th>Task</th>
                <th>Started</th>
                <th>Finished</th>
                <th className="r">Active</th>
                <th className="r">Record</th>
              </tr>
            </thead>
            <tbody>
              {mine.map((t) => {
                const te = events.filter((e) => eventTask(e) === t.id);
                const start = te.find((e) => e.type === 'task_start');
                const fin = [...te].reverse().find((e) => e.type === 'task_finish');
                return (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong><div className="small muted">{t.lines.length} lines</div></td>
                    <td className="num">{hm(t.startedAt)} <ModeChip e={start} /></td>
                    <td className="num">{hm(t.finishedAt)} <ModeChip e={fin} /></td>
                    <td className="num r">{t.startedAt ? fmtDuration(elapsed(t, now ?? Date.now())) : '–'}</td>
                    <td className="r"><TaskControls t={t} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-h"><h2>Pick log</h2><span className="sub">Latest first</span></div>
        <div className="log-list">
          {feed.map((e) => {
            const d = e.detail as { code?: string; manual?: boolean };
            return (
              <div className="log-item" key={e.id}>
                <span className="ts">{hms(e.at)}</span>
                <span>
                  <strong>{EVENT_LABEL[e.type]}</strong>{' '}
                  {e.type === 'pick' && <Chip tone={d.manual ? 'warn' : 'good'}>{d.manual ? 'manual' : 'scanned'}</Chip>}
                  {(e.type === 'task_start' || e.type === 'task_finish' || e.type === 'task_resume') && <ModeChip e={e} />}
                  {!e.synced && <Chip tone="warn">queued</Chip>}
                </span>
                <span className="small muted">
                  {d.code && PRODUCTS[d.code] ? `${PRODUCTS[d.code].name} · ` : ''}
                  {describeEvent(e)}
                </span>
              </div>
            );
          })}
          {!feed.length && <p className="empty">Nothing recorded yet.</p>}
        </div>
      </div>
    </div>
  );
}
