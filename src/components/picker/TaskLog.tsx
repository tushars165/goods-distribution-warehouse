'use client';

import { Chip } from '@/components/ui';
import { EVENT_LABEL, describeEvent } from '@/lib/logic';
import { useNow } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import type { PickTask } from '@/lib/types';

const time = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const KIND: Record<string, string> = {
  start: 'Start task', pause: 'Pause', resume: 'Resume', scan: 'Scan', scanWrong: 'Wrong scan', setQty: 'Quantity change', confirm: 'Confirm line',
  editLine: 'Edit line', ubdAdd: 'Add UBD batch', ubdScan: 'UBD label scan', ubdSetDate: 'UBD date', ubdQty: 'UBD quantity', ubdRemove: 'Remove UBD batch',
  flag: 'Flag issue', finish: 'Finish task',
};

/** Everything recorded against this task: synced events plus changes still waiting on this iPad. */
export default function TaskLog({ task }: { task: PickTask }) {
  const events = useStore((s) => s.events);
  const outbox = useStore((s) => s.outbox);
  const mine = events.filter((e) => (e.detail as { task?: string } | null)?.task === task.id);
  const queued = outbox.filter((c) => c.taskId === task.id);
  const offline = useStore((s) => s.offline);
  const deviceId = useStore((s) => s.deviceId);
  const lastSync = useStore((s) => s.lastSync);
  const now = useNow(1000) ?? lastSync;
  const scans = mine.filter((e) => e.type === 'scan_ok').length;
  const wrong = mine.filter((e) => e.type === 'scan_mismatch').length;
  const manual = task.lines.filter((l) => l.done && l.manual).length;
  const flags = mine.filter((e) => e.type === 'flag').length;
  return (
    <div className="split-2">
    <div className="panel">
      <div className="panel-h">
        <h2>Task log</h2>
        <span className="sub">{mine.length} synced · {queued.length} waiting on this iPad</span>
      </div>
      <div className="log-list">
        {[...queued].reverse().map((c) => (
          <div className="log-item" key={c.opId}>
            <span className="ts">{time(c.at)}</span>
            <span><strong>{KIND[c.kind]}</strong> <Chip tone="warn">Queued offline</Chip></span>
            <span className="small muted mono">ID {c.opId.slice(0, 8)} · {c.device}</span>
          </div>
        ))}
        {[...mine].reverse().map((e) => (
          <div className="log-item" key={e.id}>
            <span className="ts">{time(e.at)}</span>
            <span><strong>{EVENT_LABEL[e.type]}</strong> <Chip tone="good">Synced</Chip></span>
            <span className="small muted">{describeEvent(e)} · {e.who}</span>
          </div>
        ))}
        {!mine.length && !queued.length && <p className="empty">Nothing recorded yet. Start the task to begin the log.</p>}
      </div>
    </div>
    <div className="stack">
      <div className="panel">
        <div className="panel-h"><h2>Sync status</h2><Chip tone={offline ? 'warn' : 'good'}>{offline ? 'Offline' : 'Online'}</Chip></div>
        <div className="panel-b stack">
          <div className="detail-grid">
            <div><small>Device</small><strong>{deviceId}</strong></div>
            <div><small>Waiting to sync</small><strong>{queued.length}</strong></div>
            <div><small>Last sync</small><strong>{Math.max(0, Math.round((now - lastSync) / 1000))}s ago</strong></div>
            <div><small>Lock</small><strong>{task.lease ? task.lease.device : 'None'}</strong></div>
          </div>
          <p className="small muted">
            {offline
              ? 'Changes are saved on this iPad with unique IDs and sent in order when the connection returns. Nothing is lost or counted twice.'
              : 'Every change reaches the server within a second and the ERP on the next sync.'}
          </p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-h"><h2>Scan record</h2></div>
        <div className="panel-b">
          <div className="detail-grid">
            <div><small>Barcodes matched</small><strong>{scans}</strong></div>
            <div><small>Wrong product</small><strong>{wrong}</strong></div>
            <div><small>Manual confirms</small><strong>{manual}</strong></div>
            <div><small>Issues flagged</small><strong>{flags}</strong></div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
