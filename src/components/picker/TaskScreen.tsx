'use client';

import { ChevronLeft, ClipboardList, History, Lock, Map as MapIcon, Pause, Play, ScanLine } from 'lucide-react';
import { useEffect } from 'react';
import WarehouseMap from '@/components/picking/WarehouseMap';
import TaskTimeline from '@/components/picking/TaskTimeline';
import { Chip, ProgressBar } from '@/components/ui';
import { CUSTOMERS as ALL_CUSTOMERS, PRODUCTS, RUN_INFO, ZONES } from '@/lib/data';
import { deliveryState, deliveryWindow, isoDatePlus, lineHasIssue, routeMetres, taskOrders } from '@/lib/logic';
import type { PickerTab } from '@/lib/store';
import TaskLog from './TaskLog';
import { METHOD_LABEL, RUNS } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { elapsed, finishBlockers, fmtDuration, linesDone, taskPicked, taskRequired } from '@/lib/logic';
import { useCurrentTask, useStore } from '@/lib/store';
import LineCard from './LineCard';
import LineList from './LineList';

const TABS: [PickerTab, string, typeof ScanLine][] = [
  ['pick', 'Pick', ScanLine],
  ['map', 'Map', MapIcon],
  ['timeline', 'Timeline', History],
  ['log', 'Log', ClipboardList],
];

export default function TaskScreen() {
  const task = useCurrentTask();
  const customers = useStore((s) => s.customers);
  const erpOrders = useStore((s) => s.erp.orders);
  const tab = useStore((s) => s.tab);
  const offline = useStore((s) => s.offline);
  const setTab = useStore((s) => s.setTab);
  const { backToTasks, pause, resume, startTask, finish, renewLease } = useStore.getState();
  // Re-render every second while the task is active. Ticks stay local, not in the store.
  const now = useNow(1000, task?.status === 'active');
  // Heartbeat: keep this iPad's lock on the task while it's open and online.
  useEffect(() => {
    if (task?.status !== 'active' || offline) return;
    renewLease();
    const t = setInterval(renewLease, 20_000);
    return () => clearInterval(t);
  }, [task?.status, offline, renewLease]);
  if (!task) return null;

  const picked = taskPicked(task);
  const req = taskRequired(task);
  const blockers = finishBlockers(task, customers);
  // Promised delivery for the task's first order: the date and the arrival window.
  const firstNo = task.lines[0]?.split[0]?.orderNo;
  const order = erpOrders.find((o) => o.orderNo === firstNo);
  const delivery = order
    ? (() => {
        const w = deliveryWindow(order);
        const t = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
        const day = order.deliveryDate === isoDatePlus(0) ? 'today' : new Date(`${order.deliveryDate}T12:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
        const st = deliveryState(order, Date.now());
        return { text: `${day} ${t(w.from)}–${t(w.to)}`, late: st === 'late' || st === 'missed_run' };
      })()
    : null;
  const active = task.status === 'active';

  return (
    <div className="screen">
      <section className="taskhead-card">
        <div className="taskhead">
          <button type="button" className="icon-btn" onClick={backToTasks} aria-label="Back to tasks" data-tip="Back to tasks">
            <ChevronLeft className="icon" />
          </button>
          <div className="title">
            <h2>{task.title.includes(' · ') ? task.title.split(' · ').slice(1).join(' · ') : task.title}</h2>
            <div className="row" style={{ marginTop: 4, gap: 6 }}>
              {task.title.startsWith('SO-') && <span className="mono small muted">{task.title.split(' · ')[0]}</span>}
              <Chip tone="info">{METHOD_LABEL[task.method]}</Chip>
              <Chip>{RUNS[task.run]} · departs {RUN_INFO[task.run].departs}</Chip>
              {delivery && <Chip tone={delivery.late ? 'bad' : 'info'}>Deliver {delivery.text}</Chip>}
              {(task.returned ?? 0) > 0 && <Chip tone="warn">Sent back for re-pick</Chip>}
            </div>
          </div>
          <span className={`timer ${active ? '' : 'paused'}`} aria-label="Active picking time">
            <small>{active ? 'Active' : task.status === 'assigned' ? 'Not started' : 'Paused'}</small>
            {now === null ? '0:00' : fmtDuration(elapsed(task, now))}
          </span>
          {active ? (
            <button type="button" className="btn touch" onClick={pause}>
              <Pause className="icon" /> Pause
            </button>
          ) : task.status === 'assigned' ? (
            <button type="button" className="btn touch primary" onClick={startTask}>
              <Play className="icon" /> Start
            </button>
          ) : (
            <button type="button" className="btn touch primary" onClick={resume}>
              <Play className="icon" /> Resume
            </button>
          )}
        </div>

        <div className="taskprog">
          <span className="num">
            <strong>{linesDone(task)}</strong> of {task.lines.length} lines
          </span>
          <ProgressBar value={picked} max={req} large label="Cartons picked" />
          <span className="num">
            <strong>{picked}</strong> / {req} CTN
          </span>
        </div>
      </section>

      <nav className="pk-subtabs" role="tablist" aria-label="Task views">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            <Icon className="icon" />
            {label}
          </button>
        ))}
      </nav>

      {tab === 'pick' && (
        <div className="pickgrid">
          <LineCard task={task} />
          <aside className="pick-aside" aria-label="Route and what's next">
            <WarehouseMap site={task.site}
              compact
              team={false}
              stops={task.lines.map((l, i) => ({ code: l.code, state: i === task.idx && !l.done ? 'current' : l.done ? (lineHasIssue(l) ? 'issue' : 'done') : 'todo' }))}
            />
            <div className="panel">
              <div className="panel-h"><h2>Up next</h2><span className="sub">{task.lines.filter((l) => !l.done).length} lines left</span></div>
              <div className="panel-b flush">
                {task.lines
                  .map((l, i) => ({ l, i }))
                  .filter(({ l, i }) => !l.done && i !== task.idx)
                  .slice(0, 3)
                  .map(({ l, i }) => (
                    <div className="pk-row" key={l.code}>
                      <span className="li-st">{i + 1}</span>
                      <div className="grow">
                        <strong>{PRODUCTS[l.code].name}</strong>
                        <div className="what mono">{PRODUCTS[l.code].location} · {ZONES[PRODUCTS[l.code].zone].name}</div>
                      </div>
                      <span className="num small"><strong>{l.req}</strong> CTN</span>
                    </div>
                  ))}
                {task.lines.every((l, i) => l.done || i === task.idx) && <p className="empty">This is the last line.</p>}
              </div>
            </div>
          </aside>
          <LineList task={task} />
        </div>
      )}

      {tab === 'map' && (
        <div className="map-split">
          <div className="stack">
          <WarehouseMap site={task.site}
            stops={task.lines.map((l, i) => ({
              code: l.code,
              state: i === task.idx && !l.done ? 'current' : l.done ? (lineHasIssue(l) ? 'issue' : 'done') : 'todo',
            }))}
          />
          <p className="small muted">Stops are numbered in pick sequence ({task.method === 'order' ? 'ambient → chilled → frozen so cold goods spend the least time out' : task.method === 'zone' ? 'staying inside one zone' : 'walking the warehouse once for the whole run'}). Tap a line in Pick to jump to it.</p>
          </div>
          <div className="panel">
            <div className="panel-h"><h2>Stops</h2><span className="sub">Tap to pick</span></div>
            <ol className="panel-b flush pk-stops" style={{ maxHeight: 'none' }}>
              {task.lines.map((l, i) => {
                const p = PRODUCTS[l.code];
                const cur = !l.done && i === task.idx;
                const st = l.done ? (lineHasIssue(l) ? 'issue' : 'ok') : cur ? 'cur' : '';
                return (
                  <li key={l.code} className={st}>
                    <button
                      type="button"
                      className="pk-stop-btn"
                      onClick={() => {
                        useStore.getState().goto(i);
                        setTab('pick');
                      }}
                    >
                      <span className={`li-st ${st}`}>{l.done ? (lineHasIssue(l) ? '!' : '✓') : i + 1}</span>
                      <span className="mono pk-loc">{p.location}</span>
                      <span className="grow">
                        <strong>{p.name}</strong>
                        <span className="what">{ZONES[p.zone].name} · {l.req} CTN</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}

      {tab === 'timeline' && (
        <div className="grid-2">
          <div className="panel">
            <div className="panel-h"><h2>Progress</h2></div>
            <div className="panel-b"><TaskTimeline task={task} /></div>
          </div>
          <div className="panel">
            <div className="panel-h"><h2>Details</h2></div>
            <div className="panel-b stack">
              <div className="detail-grid">
                <div><small>Picker</small><strong>{task.assignee}</strong></div>
                <div><small>Orders</small><strong>{taskOrders(task)}</strong></div>
                <div><small>Delivery run</small><strong>{RUNS[task.run]}</strong></div>
                <div><small>Dock · departs</small><strong>{RUN_INFO[task.run].dock} · {RUN_INFO[task.run].departs}</strong></div>
                <div><small>Truck</small><strong>{RUN_INFO[task.run].driver}</strong></div>
                <div><small>Lock</small><strong>{task.lease ? task.lease.device : 'None'}</strong></div>
              </div>
              <h3>Customers</h3>
              <ul className="checklist" style={{ gap: 6 }}>
                {[...new Map(task.lines.flatMap((l) => l.split).map((s) => [s.orderNo, s])).values()].map((s) => (
                  <li key={s.orderNo}>
                    <span>
                      <strong>{(customers[s.customer] ?? ALL_CUSTOMERS[s.customer]).name}</strong> <span className="mono small muted">{s.orderNo}</span>{' '}
                      {customers[s.customer]?.ubdRequired && <Chip tone="warn">UBD</Chip>}
                    </span>
                  </li>
                ))}
              </ul>
              <h3>Progress by zone</h3>
              <div className="zone-bars">
                {[...new Set(task.lines.map((l) => PRODUCTS[l.code].zone))].map((z) => {
                  const ls = task.lines.filter((l) => PRODUCTS[l.code].zone === z);
                  const req = ls.reduce((a, l) => a + l.req, 0);
                  const got = ls.reduce((a, l) => a + (l.done ? l.picked ?? 0 : 0), 0);
                  return (
                    <div className="hbar-row" key={z}>
                      <span className="small">{ZONES[z].name}</span>
                      <div className="hbar-track" style={{ ['--bc' as string]: `var(${ZONES[z].color})` }}>
                        <span style={{ width: `${req ? (got / req) * 100 : 0}%` }} />
                      </div>
                      <span className="num small" style={{ textAlign: 'right' }}>{got}/{req}</span>
                    </div>
                  );
                })}
              </div>
              <div className="detail-grid">
                <div><small>Cartons</small><strong>{taskPicked(task)} / {taskRequired(task)}</strong></div>
                <div><small>Units</small><strong>{task.lines.reduce((a, l) => a + l.req * PRODUCTS[l.code].unitsPerCarton, 0)}</strong></div>
                <div><small>Walk</small><strong>≈ {routeMetres(task.lines.map((l) => PRODUCTS[l.code].location))} m</strong></div>
                <div><small>Issues</small><strong>{task.lines.filter(lineHasIssue).length}</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'log' && <TaskLog task={task} />}

      <div className="finishbar">
        {blockers.length ? (
          <ul aria-label="Before you can finish">
            {blockers.map((b) => (
              <li key={b}>
                <span className="chip warn">{b}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul>
            <li>
              <span className="chip good">All lines picked · ready to finish</span>
            </li>
          </ul>
        )}
        <button type="button" className="btn lg good" disabled={blockers.length > 0} onClick={finish}>
          Finish task
        </button>
      </div>

      {task.lease && !offline && (
        <p className="small muted" style={{ marginTop: 10 }}>
          <Lock className="icon" style={{ width: 13, verticalAlign: -2 }} /> Locked to {task.lease.device} while you pick, so no one else can pick these lines.
        </p>
      )}
    </div>
  );
}
