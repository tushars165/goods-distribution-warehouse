'use client';

import { BellRing, CalendarClock, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Chip, Panel, type Tone } from '@/components/ui';
import { RUN_INFO, RUNS, SITES } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { DELIVERY_LABEL, type DeliveryState, deliveryState, deliveryWindow, isoDatePlus } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { ErpOrder, RunCode } from '@/lib/types';

const TONE: Record<DeliveryState, Tone> = { on_track: 'good', at_risk: 'warn', missed_run: 'bad', late: 'bad', delivered: 'good', delivered_late: 'warn' };
const hm = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });

/** The next run that can still take an order: a later truck today from the same site, else the same run tomorrow. */
function nextSlot(o: ErpOrder, now: number): { run: RunCode; date: string } {
  const today = isoDatePlus(0, new Date(now));
  const later = SITES[o.site].runs
    .filter((r) => deliveryWindow({ run: r, deliveryDate: today }).departs - 30 * 60000 > now)
    .sort((a, b) => RUN_INFO[a].departs.localeCompare(RUN_INFO[b].departs))[0];
  return later ? { run: later, date: today } : { run: o.run, date: isoDatePlus(1, new Date(now)) };
}

/** Today's deliveries against their promised window, with actions for anything at risk or late. */
export default function DeliveriesPanel() {
  const orders = useStore((s) => s.erp.orders);
  const customers = useStore((s) => s.erp.customers);
  const view = useStore((s) => s.adminSite);
  const penalty = useStore((s) => s.costs.latePenalty);
  const { markDelivered, rescheduleOrder, notifyCustomer } = useStore.getState();
  const canAct = useCan('tasks.assign');
  const now = useNow(30000) ?? Date.now();
  const [filter, setFilter] = useState<'attention' | 'all'>('attention');
  const [dayOff, setDayOff] = useState<0 | 1>(0);
  const today = isoDatePlus(0, new Date(now));
  const shownDay = isoDatePlus(dayOff, new Date(now));
  const todays = orders.filter((o) => o.deliveryDate === shownDay && (view === 'all' || o.site === view));
  const withState = todays.map((o) => ({ o, st: deliveryState(o, now), w: deliveryWindow(o) }));
  const count = (k: DeliveryState) => withState.filter((x) => x.st === k).length;
  const attention = withState.filter((x) => ['at_risk', 'missed_run', 'late'].includes(x.st) || (x.o.status === 'dispatched' && !x.o.deliveredAt));
  const shown = (filter === 'attention' ? attention : withState).sort((a, b) => a.w.departs - b.w.departs);
  const done = count('delivered') + count('delivered_late');
  const onTime = done ? Math.round((count('delivered') / done) * 100) : null;
  const lateCost = (count('late') + count('delivered_late')) * penalty;

  return (
    <Panel
      title={dayOff ? 'Deliveries tomorrow' : 'Deliveries today'}
      sub={`${todays.length} orders · ${done} delivered${onTime === null ? '' : ` · ${onTime}% on time`}${lateCost ? ` · late penalties ${lateCost.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 })}` : ''}`}
      actions={
        <div className="row">
        <div className="seg" role="group" aria-label="Day">
          <button type="button" aria-pressed={dayOff === 0} onClick={() => setDayOff(0)}>Today</button>
          <button type="button" aria-pressed={dayOff === 1} onClick={() => setDayOff(1)}>Tomorrow</button>
        </div>
        <div className="seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={filter === 'attention'} onClick={() => setFilter('attention')}>Needs attention ({attention.length})</button>
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
        </div>
        </div>
      }
      flush
    >
      <div className="dl-states">
        {(['on_track', 'at_risk', 'missed_run', 'late', 'delivered', 'delivered_late'] as DeliveryState[]).map((k) => (
          <span key={k} className={`dl-state t-${TONE[k]}`}><strong className="num">{count(k)}</strong>{DELIVERY_LABEL[k]}</span>
        ))}
      </div>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr><th>Order</th><th>Customer</th><th>Run · departs</th><th>Window</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {shown.map(({ o, st, w }) => {
              const slot = nextSlot(o, now);
              return (
                <tr key={o.orderNo} className={st === 'late' || st === 'missed_run' ? 'urgent' : ''}>
                  <td className="mono"><strong>{o.orderNo}</strong><div className="task-meta">{SITES[o.site].short}</div></td>
                  <td>{customers[o.customer]?.name ?? o.customer}</td>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{RUNS[o.run]}<div className="task-meta">{RUN_INFO[o.run].dock} · {hm(w.departs)}{o.loadedAt ? ` · loaded ${hm(o.loadedAt)}` : ''}</div></td>
                  <td className="num small" style={{ whiteSpace: 'nowrap' }}>{hm(w.from)}–{hm(w.to)}{o.deliveredAt && <div className="task-meta">delivered {hm(o.deliveredAt)}</div>}</td>
                  <td><Chip tone={TONE[st]}>{DELIVERY_LABEL[st]}</Chip></td>
                  <td>
                    {canAct && (
                      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                        {(o.loadedAt || o.status === 'dispatched') && !o.deliveredAt && (
                          <button type="button" className="btn sm" onClick={() => markDelivered(o.orderNo)}><CheckCheck className="icon" /> Delivered</button>
                        )}
                        {['missed_run', 'late', 'at_risk'].includes(st) && !o.loadedAt && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => rescheduleOrder(o.orderNo, slot.run, slot.date)}
                            data-tip={`Move to ${RUNS[slot.run]} ${slot.date === today ? 'today' : 'tomorrow'} at ${RUN_INFO[slot.run].departs}`}
                          >
                            <CalendarClock className="icon" /> {slot.date === today ? `Move to ${RUNS[slot.run].split(' – ')[0]}` : 'Tomorrow'}
                          </button>
                        )}
                        {['missed_run', 'late', 'at_risk'].includes(st) && (
                          <button
                            type="button"
                            className="btn sm ghost"
                            onClick={() => notifyCustomer(o.orderNo, st === 'at_risk' ? 'Your delivery may be late today.' : `New delivery: ${RUNS[slot.run]} ${slot.date === today ? 'today' : 'tomorrow'}.`)}
                            data-tip="Log that the customer was told"
                          >
                            <BellRing className="icon" /> Notify
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={6} className="empty">{filter === 'attention' ? 'Nothing needs attention. Every order is on track.' : 'No deliveries on this day.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
