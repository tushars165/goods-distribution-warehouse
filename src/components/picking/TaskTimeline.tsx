'use client';

import { Check, Clock, Cloud, Download, Flag, PackageCheck, Play, ShieldCheck, Truck, UserCheck } from 'lucide-react';
import { CUSTOMERS, METHOD_LABEL, RUNS, RUN_INFO } from '@/lib/data';
import { erpRank, linesDone, needsUbd, ubdOk } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickTask } from '@/lib/types';

const t2 = (ms: number) => (ms ? new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }) : '');

type State = 'done' | 'current' | 'todo' | 'blocked';

/** End-to-end process for one pick task: from the ERP order to the truck. */
export default function TaskTimeline({ task }: { task: PickTask }) {
  const erpOrders = useStore((s) => s.erp.orders);
  const customers = useStore((s) => s.customers);
  const orderNos = [...new Set(task.lines.flatMap((l) => l.split.map((s) => s.orderNo)))];
  const orders = erpOrders.filter((o) => orderNos.includes(o.orderNo));
  const minRank = orders.length ? Math.min(...orders.map((o) => erpRank(o.status))) : 0;
  const created = orders.length ? Math.min(...orders.map((o) => o.createdAt)) : 0;
  const needUbd = task.lines.filter((l) => needsUbd(l, customers));
  const ubdDone = needUbd.filter((l) => l.done && ubdOk(l, customers)).length;
  const flags = task.lines.reduce((a, l) => a + l.flags.length, 0);
  const started = task.status !== 'assigned';
  const finished = task.status === 'done';
  const run = RUN_INFO[task.run];

  const steps: { icon: typeof Check; title: string; sub: string; state: State }[] = [
    { icon: Download, title: 'Orders received from ERP', sub: `${orderNos.join(', ')}${created ? ` · imported ${t2(created)}` : ''}`, state: 'done' },
    { icon: UserCheck, title: `Allocated to ${task.assignee || 'nobody yet'}`, sub: `${METHOD_LABEL[task.method]} · ${orderNos.length} order${orderNos.length === 1 ? '' : 's'}`, state: task.assignee ? 'done' : 'current' },
    { icon: Play, title: 'Picking started', sub: started ? `${t2(task.startedAt)}${task.lease ? ` on ${task.lease.device}` : ''}` : 'Waiting for the picker to tap Start', state: started ? 'done' : 'current' },
    {
      icon: Clock,
      title: `Picking ${linesDone(task)} of ${task.lines.length} lines`,
      sub: task.status === 'paused' ? 'Paused · timer stopped' : finished ? 'All lines picked' : started ? 'In progress' : 'Not started',
      state: finished ? 'done' : task.status === 'paused' ? 'blocked' : started ? 'current' : 'todo',
    },
    ...(needUbd.length
      ? [{
          icon: ShieldCheck,
          title: `Use-by dates ${ubdDone} of ${needUbd.length} lines`,
          sub: `Required for ${[...new Set(needUbd.flatMap((l) => l.split.filter((s) => customers[s.customer]?.ubdRequired).map((s) => (customers[s.customer] ?? CUSTOMERS[s.customer]).name)))].join(', ')}`,
          state: (ubdDone === needUbd.length ? 'done' : started ? 'current' : 'todo') as State,
        }]
      : []),
    ...(flags ? [{ icon: Flag, title: `${flags} issue${flags === 1 ? '' : 's'} flagged`, sub: 'Sent to the supervisor straight away', state: 'blocked' as State }] : []),
    { icon: PackageCheck, title: 'Task finished', sub: finished ? t2(task.finishedAt) : 'Finish unlocks when every line and UBD is done', state: finished ? 'done' : 'todo' },
    { icon: Check, title: 'Supervisor check', sub: task.checked ? 'Checked and approved' : finished ? 'Waiting for the supervisor' : '—', state: task.checked ? 'done' : finished ? 'current' : 'todo' },
    { icon: Cloud, title: 'ERP updated', sub: minRank >= erpRank('picked') ? `Order status: ${orders.map((o) => o.status).join(', ')}` : 'Picks push to the ERP automatically', state: minRank >= erpRank(task.checked ? 'checked' : 'picked') && finished ? 'done' : started ? 'current' : 'todo' },
    { icon: Truck, title: `Dispatch · ${RUNS[task.run]}`, sub: `${run.dock} · departs ${run.departs} · ${run.driver}`, state: minRank >= erpRank('dispatched') ? 'done' : 'todo' },
  ];
  // Only the first non-done step is "current".
  let seen = false;
  for (const s of steps) {
    if (s.state === 'current') {
      if (seen) s.state = 'todo';
      seen = true;
    }
  }

  return (
    <ol className="timeline" aria-label="Process timeline">
      {steps.map((s) => (
        <li key={s.title} className={`tl-step ${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="tl-dot"><s.icon className="icon" style={{ width: 16, height: 16 }} /></span>
          <span className="tl-body">
            <strong>{s.title}</strong>
            <small>{s.sub}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}
