'use client';

import { Check, ChevronDown, Flag, Minus, Plus, ScanLine, Undo2 } from 'lucide-react';
import { type CSSProperties, useState } from 'react';
import { Chip, ProgressBar, StatusChip } from '@/components/ui';
import { PRODUCTS, RUN_INFO, RUNS } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { boardStatus, elapsed, fmtDuration, lineHasIssue, linesDone, needsUbd, ubdOk, taskPicked, taskRequired } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickTask } from '@/lib/types';
import { hm, TaskControls, taskCustomers, useCustomerName, useMyTasks } from './shared';

type Filter = 'open' | 'all' | 'done';

function LineRow({ t, i }: { t: PickTask; i: number }) {
  const customers = useStore((s) => s.customers);
  const lineAction = useStore((s) => s.lineAction);
  const openTask = useStore((s) => s.openTask);
  const custName = useCustomerName();
  const l = t.lines[i];
  const p = PRODUCTS[l.code];
  const locked = t.status === 'done';
  const cur = !l.done && i === t.idx && t.status === 'active';
  const ubdMissing = l.done && needsUbd(l, customers) && !ubdOk(l, customers);
  const short = l.req - l.qty;
  const state = l.done ? (lineHasIssue(l) ? 'issue' : 'ok') : cur ? 'cur' : '';

  return (
    <li className={`pk-line ${state}`}>
      <span className={`li-st ${state === 'cur' ? '' : state}`}>{l.done ? (lineHasIssue(l) ? '!' : '✓') : i + 1}</span>
      <div className="pk-line-what">
        <div className="pk-line-loc mono">{p.location}</div>
        <strong>{p.name}</strong>
        <span className="small muted mono">{l.code} · {p.unitsPerCarton} units/CTN</span>
        {l.split.length > 1 && (
          <span className="small muted">{l.split.map((s) => `${custName(s.customer)} ${s.qty}`).join(' · ')}</span>
        )}
        {(l.flags.length > 0 || l.done) && (
          <span className="row" style={{ gap: 4 }}>
            {l.done && <Chip tone={l.manual ? 'warn' : 'good'}>{l.manual ? 'Manual confirm' : 'Scanned'}</Chip>}
            {l.flags.map((f) => <Chip key={f} tone="bad">⚑ {f}</Chip>)}
            {ubdMissing && <Chip tone="warn">Use-by dates needed</Chip>}
          </span>
        )}
      </div>

      <div className="pk-line-req num">
        <small>Required</small>
        <strong>{l.req}</strong>
        <small>CTN · {l.req * p.unitsPerCarton} u</small>
      </div>

      {l.done ? (
        <div className="pk-line-act">
          <div className="pk-line-req num">
            <small>Picked</small>
            <strong className={l.picked! < l.req ? 'warn' : 'good'}>{l.picked}</strong>
            <small>CTN</small>
          </div>
          {ubdMissing && (
            <button type="button" className="btn touch" onClick={() => openTask(t.id)}>Add dates</button>
          )}
          {!locked && (
            <button type="button" className="btn touch ghost" onClick={() => lineAction(t.id, i, 'edit')} aria-label={`Undo ${p.name}`} data-tip="Re-open this line">
              <Undo2 className="icon" />
            </button>
          )}
        </div>
      ) : (
        <div className="pk-line-act">
          <div className="stepper sm" role="group" aria-label={`Actual cartons for ${p.name}`}>
            <button type="button" onClick={() => lineAction(t.id, i, 'minus')} disabled={locked || l.qty <= 0} aria-label="One fewer">
              <Minus className="icon" />
            </button>
            <output>{l.qty}</output>
            <button type="button" onClick={() => lineAction(t.id, i, 'plus')} disabled={locked} aria-label="One more">
              <Plus className="icon" />
            </button>
          </div>
          <button
            type="button"
            className="btn touch primary"
            disabled={locked || l.qty > l.req}
            onClick={() => lineAction(t.id, i, 'confirm')}
          >
            <Check className="icon" /> {short > 0 ? `Pick ${l.qty} (short ${short})` : 'Mark picked'}
          </button>
          <button type="button" className="btn touch warn" disabled={locked} onClick={() => lineAction(t.id, i, 'flag')} aria-label={`Flag ${p.name}`} data-tip="Flag an issue">
            <Flag className="icon" />
          </button>
        </div>
      )}
    </li>
  );
}

function TaskBlock({ t, defaultOpen }: { t: PickTask; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const openTask = useStore((s) => s.openTask);
  const custName = useCustomerName();
  const now = useNow(1000, t.status === 'active');
  const orders = taskCustomers(t);
  const picked = taskPicked(t);
  const req = taskRequired(t);
  const info = RUN_INFO[t.run];

  return (
    <article className={`panel pk-tblock ${t.status}`} style={{ '--run': `var(${info.color})` } as CSSProperties}>
      <div className="pk-tblock-h">
        <div className="pk-tblock-title">
          <div className="row" style={{ gap: 6 }}>
            <StatusChip status={boardStatus(t)} />
            {(t.returned ?? 0) > 0 && t.status !== 'done' && <Chip tone="warn">Sent back for re-pick</Chip>}
            <span className="small muted">{RUNS[t.run]} · {info.dock} departs {info.departs}</span>
          </div>
          <h3>{orders.length === 1 ? custName(orders[0].customer) : t.title}</h3>
          <p className="small muted">
            {orders.length === 1 ? <span className="mono">{orders[0].orderNo}</span> : orders.map((o) => o.orderNo).join(' · ')}
            {' · '}{t.lines.length} lines · {req} CTN
          </p>
        </div>
        <TaskControls t={t} />
      </div>

      <div className="pk-tblock-prog">
        <ProgressBar value={picked} max={req} large tone={t.status === 'done' ? 'good' : undefined} label="Cartons picked" />
        <div className="pk-times num">
          <span><small>Picked</small><strong>{picked}/{req} CTN</strong></span>
          <span><small>Lines</small><strong>{linesDone(t)}/{t.lines.length}</strong></span>
          <span><small>Started</small><strong>{hm(t.startedAt)}</strong></span>
          <span><small>Finished</small><strong>{hm(t.finishedAt)}</strong></span>
          <span><small>Active time</small><strong>{t.startedAt ? fmtDuration(elapsed(t, now ?? Date.now())) : '–'}</strong></span>
        </div>
      </div>

      <div className="pk-tblock-bar">
        <button type="button" className="btn ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          <ChevronDown className="icon" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />
          {open ? 'Hide' : 'Show'} {t.lines.length} lines
        </button>
        <span className="spacer" />
        {t.status !== 'done' && (
          <button type="button" className="btn" onClick={() => openTask(t.id)}>
            <ScanLine className="icon" /> Scan &amp; pick mode
          </button>
        )}
      </div>

      {open && (
        <ol className="pk-lines">
          {t.lines.map((l, i) => <LineRow key={l.code} t={t} i={i} />)}
        </ol>
      )}
    </article>
  );
}

export default function TasksSection() {
  const mine = useMyTasks();
  const autoTime = useStore((s) => s.autoTime);
  const [filter, setFilter] = useState<Filter>('open');
  const shown = mine.filter((t) => (filter === 'all' ? true : filter === 'done' ? t.status === 'done' : t.status !== 'done'));
  const count = (f: Filter) => mine.filter((t) => (f === 'all' ? true : f === 'done' ? t.status === 'done' : t.status !== 'done')).length;
  const firstOpen = mine.find((t) => t.status !== 'done');

  return (
    <div className="stack">
      <div className="pk-head">
        <div>
          <p className="small">
            Adjust the actual cartons with − / +, then <strong>Mark picked</strong>.{' '}
            {autoTime ? 'Auto timing is on: the first pick starts the task and the last pick finishes it.' : 'Manual timing: tap Start and Finish yourself.'}
          </p>
        </div>
        <div className="seg touch" role="group" aria-label="Filter tasks">
          {(['open', 'all', 'done'] as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'open' ? 'To do' : f === 'all' ? 'All' : 'Done'} ({count(f)})
            </button>
          ))}
        </div>
      </div>

      {shown.map((t) => <TaskBlock key={t.id} t={t} defaultOpen={t === firstOpen} />)}
      {!shown.length && (
        <div className="panel">
          <p className="empty">{filter === 'done' ? 'No finished tasks yet.' : 'No tasks to pick. Your supervisor allocates them from the dashboard.'}</p>
        </div>
      )}
    </div>
  );
}
