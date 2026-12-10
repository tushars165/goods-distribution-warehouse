'use client';

import { AlertTriangle, CheckCircle2, ChevronRight, Flag, Gauge, ListChecks, MapPin, Package, ScanLine, Truck } from 'lucide-react';
import type { CSSProperties } from 'react';
import WarehouseMap from '@/components/picking/WarehouseMap';
import { Chip, ProgressBar, StatusChip, ZoneChip } from '@/components/ui';
import { METHOD_LABEL, PRODUCTS, RUN_INFO, RUNS, SITES } from '@/lib/data';
import { useLiveFigures, useNow } from '@/lib/hooks';
import { boardStatus, deliveryState, deliveryWindow, isoDatePlus, lineHasIssue, linesDone, reportRows, taskNeedsUbd, taskPicked, taskRequired } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickTask } from '@/lib/types';
import { ClockCard } from './ShiftsSection';
import { FLAG_KIND, ISSUE_ICON, useMyIssues } from './shared';
import { countdown, hm, minsUntil, TaskControls, taskCustomers, useCustomerName, useMyTasks } from './shared';

/** The task the picker should work on now: big, readable, with the first/next pick spelled out. */
function CurrentTask({ t }: { t: PickTask }) {
  const customers = useStore((s) => s.customers);
  const openTask = useStore((s) => s.openTask);
  const erpOrders = useStore((s) => s.erp.orders);
  const now = useNow(30000);
  const custName = useCustomerName();
  const picked = taskPicked(t);
  const req = taskRequired(t);
  const pct = req ? Math.round((picked / req) * 100) : 0;
  const orders = taskCustomers(t);
  const info = RUN_INFO[t.run];
  const mins = minsUntil(info.departs, now);
  const fromCurrent = t.lines.findIndex((l, i) => !l.done && i >= t.idx);
  const nextIdx = fromCurrent >= 0 ? fromCurrent : t.lines.findIndex((l) => !l.done);
  const nextLine = nextIdx >= 0 ? t.lines[nextIdx] : null;
  const np = nextLine ? PRODUCTS[nextLine.code] : null;
  const issues = t.lines.filter(lineHasIssue).length;
  const order = erpOrders.find((o) => o.orderNo === orders[0]?.orderNo);
  const win = order ? deliveryWindow(order) : null;
  const late = order ? ['late', 'missed_run'].includes(deliveryState(order, now ?? Date.now())) : false;
  const dayLabel = order && order.deliveryDate !== isoDatePlus(0) ? new Date(`${order.deliveryDate}T12:00`).toLocaleDateString('en-AU', { weekday: 'short' }) : 'today';

  return (
    <article className="taskcard pk-task featured" style={{ '--run': `var(${info.color})` } as CSSProperties}>
      <div className="row">
        <Chip tone="info">{METHOD_LABEL[t.method]}</Chip>
        <StatusChip status={boardStatus(t)} />
        {taskNeedsUbd(t, customers) && <Chip tone="warn">UBD required</Chip>}
        {issues > 0 && <Chip tone="bad">⚑ {issues} issue{issues === 1 ? '' : 's'}</Chip>}
        {(t.returned ?? 0) > 0 && <Chip tone="warn">Sent back for re-pick</Chip>}
      </div>

      <div className="pk-task-title">
        <h3>{orders.length === 1 ? custName(orders[0].customer) : t.title}</h3>
        <p className="muted">{t.sub}</p>
      </div>

      <dl className="pk-facts">
        <div>
          <dt>{orders.length === 1 ? 'Order no.' : 'Orders'}</dt>
          <dd className="mono">{orders.length === 1 ? orders[0].orderNo : `${orders.length} orders`}</dd>
        </div>
        <div>
          <dt>Delivery run</dt>
          <dd>{RUNS[t.run]}</dd>
        </div>
        <div>
          <dt>{info.dock} departs</dt>
          <dd>
            {info.departs} <span className={`pk-eta ${mins !== null && mins > 0 && mins < 45 ? 'soon' : ''}`}>{countdown(mins)}</span>
          </dd>
        </div>
        <div>
          <dt>Deliver</dt>
          <dd>{win ? <>{hm(win.from)}–{hm(win.to)} <span className={`pk-eta ${late ? 'soon' : ''}`}>{late ? 'late' : dayLabel}</span></> : '–'}</dd>
        </div>
      </dl>

      {orders.length > 1 && <p className="small muted">{orders.map((o) => `${custName(o.customer)} (${o.orderNo})`).join(' · ')}</p>}

      {nextLine && np && (
        <div className="pk-nextpick">
          <span className="pk-stop">{nextIdx + 1}</span>
          <div className="pk-np-loc">
            <small>{t.status === 'assigned' ? 'First pick' : 'Next pick'}</small>
            <strong className="mono">{np.location}</strong>
          </div>
          <div className="pk-np-prod">
            <strong>{np.name}</strong>
            <span className="small muted mono">{nextLine.code} · {np.unitsPerCarton} units/CTN</span>
          </div>
          <div className="pk-np-qty">
            <strong className="num">{nextLine.req}</strong>
            <small>CTN · {nextLine.req * np.unitsPerCarton} u</small>
          </div>
        </div>
      )}

      <div className="pk-prog">
        <div className="pk-prog-top num">
          <span><strong>{picked}</strong> / {req} CTN</span>
          <span className="muted">{linesDone(t)} of {t.lines.length} lines · {pct}%</span>
        </div>
        <ProgressBar value={picked} max={req} large label="Cartons picked" />
      </div>

      <div className="pk-task-foot">
        <TaskControls t={t} size="lg" quiet />
        <span className="spacer" />
        <button type="button" className="btn lg primary" onClick={() => openTask(t.id)}>
          <ScanLine className="icon" /> {t.status === 'assigned' ? 'Start picking' : 'Open pick screen'}
          <ChevronRight className="icon" />
        </button>
      </div>
    </article>
  );
}

/** Out of stock, damaged, short, substitution and supervisor issues at a glance, with a one-tap flag. */
function IssuesCard({ next }: { next: PickTask | undefined }) {
  const rows = useMyIssues();
  const { setSection, lineAction } = useStore.getState();
  const open = rows.filter((r) => r.status === 'open');
  const latest = open[0];
  const flagIdx = next ? next.lines.findIndex((l, i) => !l.done && i >= next.idx) : -1;
  return (
    <div className="panel">
      <div className="panel-h">
        <h2>Issues</h2>
        <span className="row" style={{ gap: 6 }}>
          <Chip tone={open.length ? 'bad' : 'good'}>{open.length ? `${open.length} open` : 'All clear'}</Chip>
          <button type="button" className="btn sm ghost" onClick={() => setSection('issues')}>View all <ChevronRight className="icon" /></button>
        </span>
      </div>
      <div className="panel-b stack">
        <div className="pk-issue-mini">
          {FLAG_KIND.map(([k, label, tone]) => {
            const Icon = ISSUE_ICON[k];
            const n = open.filter((r) => r.kind === k).length;
            const total = rows.filter((r) => r.kind === k).length;
            return (
              <button key={k} type="button" className={`t-${tone} ${n ? 'has' : ''}`} onClick={() => setSection('issues')} aria-label={`${label}: ${n} open of ${total}`}>
                <Icon className="icon" />
                <strong className="num">{n}</strong>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        {latest ? (
          <div className="pk-row pk-issue" style={{ padding: 0, border: 0 }}>
            <span className={`pk-issue-ico t-${FLAG_KIND.find((f) => f[0] === latest.kind)![2]}`}>
              {(() => { const I = ISSUE_ICON[latest.kind]; return <I className="icon" />; })()}
            </span>
            <div className="grow">
              <strong>{PRODUCTS[latest.code].name}</strong>
              <div className="what"><span className="mono">{PRODUCTS[latest.code].location}</span> · {latest.label} · waiting for supervisor</div>
            </div>
          </div>
        ) : (
          <p className="small muted">No open issues. If stock is missing, damaged or short, flag the line so your supervisor sees it straight away.</p>
        )}
        {next && flagIdx >= 0 && (
          <button type="button" className="btn touch warn" onClick={() => lineAction(next.id, flagIdx, 'flag')}>
            <Flag className="icon" /> Flag an issue on {PRODUCTS[next.lines[flagIdx].code].name}
          </button>
        )}
      </div>
    </div>
  );
}

export default function DashboardSection() {
  const method = useStore((s) => s.method);
  const user = useStore((s) => s.user);
  const setSection = useStore((s) => s.setSection);
  const live = useStore((s) => s.liveDiscrepancies);
  const now = useNow(30000);
  const mine = useMyTasks();
  const hour = now ? new Date(now).getHours() : 9;
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  // Today so far: shift figures from earlier tasks plus anything picked in this session.
  // Today so far: earlier figures plus everything picked and finished in PickFlow today.
  const liveFig = useLiveFigures();
  const me = user ? reportRows('today', [user], liveFig)[0] : undefined;
  const todayCtn = me?.cartons ?? 0;
  const rate = me?.cph ?? 0;
  const next = mine.find((t) => t.status !== 'done');
  const open = mine.filter((t) => t.status !== 'done');
  const cartonsLeft = open.reduce((a, t) => a + taskRequired(t) - taskPicked(t), 0);
  const openIssues = live.filter((d) => d.who === user && d.status === 'open').length;
  const site = useStore((s) => s.site);
  const runs = SITES[site].runs; // trucks that leave from this warehouse
  const nextMins = next ? minsUntil(RUN_INFO[next.run].departs, now) : null;

  return (
    <div className="stack">
      <div className="pk-head">
        <div>
          <p className="small">{now ? new Date(now).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }) : ' '}</p>
          <h2>{greet}, {user?.split(' ')[0]}</h2>
          <p className="small">
            {open.length ? <>You have <strong>{open.length} task{open.length === 1 ? '' : 's'}</strong> to pick · {cartonsLeft} CTN left</> : 'All your tasks are done.'}
          </p>
        </div>
        <span className="chip" data-tip="Chosen by management">Picking {METHOD_LABEL[method].toLowerCase()}</span>
      </div>

      <ClockCard compact />

      <div className="pk-stats">
        <div><Package className="icon" /><span><strong>{todayCtn}</strong><small>CTN picked today</small></span></div>
        <div><Gauge className="icon" /><span><strong>{rate ? rate.toFixed(1) : '–'}</strong><small>CTN/hr today</small></span></div>
        <div><CheckCircle2 className="icon" /><span><strong>{me?.tasks ?? 0}</strong><small>tasks done</small></span></div>
        <button type="button" className={openIssues ? 'alert' : ''} onClick={() => setSection('issues')}>
          <AlertTriangle className="icon" /><span><strong>{openIssues}</strong><small>open issues</small></span>
        </button>
        <div className={nextMins !== null && nextMins > 0 && nextMins < 45 ? 'soon' : ''}>
          <Truck className="icon" />
          <span>
            <strong>{next ? RUN_INFO[next.run].departs : '—'}</strong>
            <small>{next ? `${RUN_INFO[next.run].dock} · ${countdown(nextMins)}` : 'no truck waiting'}</small>
          </span>
        </div>
      </div>

      <div className="pk-home">
        <div className="stack">
          <div className="pk-h-row">
            <h3 className="pk-h">Current task</h3>
            <button type="button" className="btn ghost" onClick={() => setSection('tasks')}>
              <ListChecks className="icon" /> All tasks ({mine.length})
            </button>
          </div>
          {next ? (
            <CurrentTask t={next} />
          ) : (
            <div className="panel">
              <div className="panel-b empty-rich">
                <MapPin className="icon" />
                <strong>{mine.length ? 'Nothing left to pick. Nice work.' : 'No tasks allocated to you right now'}</strong>
                <span>Your supervisor allocates tasks from the dashboard. They appear here straight away.</span>
              </div>
            </div>
          )}

          <IssuesCard next={next} />

          {open.length > 1 && (
            <div className="panel">
              <div className="panel-h"><h2>Up next</h2><span className="sub">{open.length - 1} more</span></div>
              <div className="panel-b flush">
                {open.slice(1).map((t) => (
                  <button type="button" className="pk-row pk-row-btn" key={t.id} onClick={() => setSection('tasks')}>
                    <span className="li-st" style={{ background: `var(${RUN_INFO[t.run].color})`, color: '#fff' }}>{t.run.slice(1)}</span>
                    <div className="grow">
                      <strong>{t.title}</strong>
                      <div className="what">{t.lines.length} lines · {taskRequired(t)} CTN · {RUNS[t.run]}</div>
                    </div>
                    <StatusChip status={boardStatus(t)} />
                    <ChevronRight className="icon" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-h"><h2>Shift board</h2><span className="sub">Trucks today</span></div>
            <div className="panel-b flush">
              {runs.map((r) => {
                const mineOnRun = mine.filter((t) => t.run === r);
                const m = minsUntil(RUN_INFO[r].departs, now);
                return (
                  <div className={`pk-row pk-run ${mineOnRun.length ? 'mine' : ''} ${m !== null && m <= 0 ? 'left' : ''}`} key={r} style={{ '--run': `var(${RUN_INFO[r].color})` } as CSSProperties}>
                    <span className="li-st">{r.slice(1)}</span>
                    <div className="grow">
                      <strong>{RUNS[r]}</strong> {mineOnRun.length > 0 && <Chip tone="accent">Your run</Chip>}
                      <div className="what">{RUN_INFO[r].dock} · {RUN_INFO[r].driver}</div>
                    </div>
                    <span className="num pk-run-time">
                      <strong>{RUN_INFO[r].departs}</strong>
                      <span className="small muted">{countdown(m)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="stack">
          <h3 className="pk-h">Route preview{next && <span> · {next.title}</span>}</h3>
          {next ? (
            <>
              <WarehouseMap compact site={next.site} stops={next.lines.map((l, i) => ({ code: l.code, state: l.done ? 'done' : i === next.idx && next.status !== 'assigned' ? 'current' : 'todo' }))} />
              <div className="panel">
                <div className="panel-h">
                  <h2>Pick list</h2>
                  <span className="sub">{linesDone(next)} of {next.lines.length} done</span>
                </div>
                <ol className="panel-b flush pk-stops">
                  {next.lines.map((l, i) => {
                    const p = PRODUCTS[l.code];
                    const cur = !l.done && i === next.idx && next.status !== 'assigned';
                    const st = l.done ? (lineHasIssue(l) ? 'issue' : 'ok') : cur ? 'cur' : '';
                    return (
                      <li key={l.code} className={st}>
                        <span className={`li-st ${st}`}>{l.done ? (lineHasIssue(l) ? '!' : '✓') : i + 1}</span>
                        <span className="mono pk-loc">{p.location}</span>
                        <div className="grow">
                          <strong>{p.name}</strong>
                          <div className="what">
                            <span className="mono">{l.code}</span> · <ZoneChip zone={p.zone} />
                          </div>
                        </div>
                        <span className="num pk-qty">
                          <strong>{l.done ? `${l.picked}/${l.req}` : l.req}</strong>
                          <small>CTN</small>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </>
          ) : (
            <div className="panel"><div className="panel-b empty">Nothing left to pick.</div></div>
          )}
        </div>
      </div>
    </div>
  );
}
