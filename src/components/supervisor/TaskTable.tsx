'use client';

import { Layers, Lock, Printer, Truck } from 'lucide-react';
import { useState } from 'react';
import SignDialog from '@/components/ui/SignDialog';
import { Chip, Panel, ProgressBar, STATUS_META, StatusChip } from '@/components/ui';
import { METHOD_LABEL, RUN_INFO, RUNS, SITES } from '@/lib/data';
import { isoDay, openOrders } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { BoardTask, SiteCode } from '@/lib/types';
import { matchesFilter } from './KpiRow';

export default function TaskTable({ rows }: { rows: BoardTask[] }) {
  const filter = useStore((s) => s.filter);
  const urgent = useStore((s) => s.urgent);
  const order = useStore((s) => s.boardOrder);
  const users = useStore((s) => s.users);
  const tasks = useStore((s) => s.tasks);
  const roster = useStore((s) => s.roster);
  const clocks = useStore((s) => s.clocks);
  const today = isoDay(Date.now());
  const rosterSites = useStore((s) => s.rosterSites);
  // Allocation follows the roster at the task's warehouse: who is here, who is due, who is elsewhere or off.
  const shiftTag = (p: string, site: SiteCode) => {
    const home = users.find((u) => u.name === p)?.homeSite ?? 'MAIN';
    const clock = clocks.find((c) => c.who === p && c.out === null);
    if (clock) return clock.site === site ? ' · ● clocked in' : ` · at ${SITES[clock.site].short}`;
    if (!roster[p]?.[today]) return ' · off today';
    const where = rosterSites[p]?.[today] ?? home;
    return where === site ? ' · on shift, not in' : ` · rostered at ${SITES[where].short}`;
  };
  const canAssign = useCan('tasks.assign');
  const canCheck = useCan('tasks.check');
  const pickersAt = (site: SiteCode) => users.filter((u) => u.role === 'Picker' && u.active && (u.sites ?? [u.homeSite]).includes(site)).map((u) => u.name);
  const method = useStore((s) => s.method);
  const erpOrders = useStore((s) => s.erp.orders);
  const imported = useStore((s) => s.imported);
  const waitingOrders = openOrders(erpOrders, imported, tasks).length;
  const unassigned = rows.filter((r) => r.live && !r.picker && r.status === 'waiting').length;
  const { moveUp, toggleUrgent, reassign, setFilter, checkTask, buildTasks, loadTask, sendBack } = useStore.getState();
  const session = useStore((s) => s.session);
  const [dialog, setDialog] = useState<{ kind: 'check' | 'load' | 'back'; id: string } | null>(null);
  const [reason, setReason] = useState('Wrong product picked');
  const dt = dialog ? tasks.find((t) => t.id === dialog.id) : undefined;
  const shown = rows.filter((r) => matchesFilter(r, filter));
  const liveIds = rows.filter((r) => r.live).map((r) => r.id);
  const liveIdx = (id: string) => liveIds.indexOf(id);

  return (
    <Panel
      title="Pick tasks"
      sub={filter === 'all' ? `${rows.length} tasks today` : `Showing ${STATUS_META[filter].label.toLowerCase()} · ${shown.length} of ${rows.length}`}
      actions={
        <div className="row">
          {unassigned > 0 && <Chip tone="warn" tip="Built from ERP orders and waiting for a picker">{unassigned} to allocate</Chip>}
          {canAssign && (
            <button
              type="button"
              className={`btn sm ${waitingOrders ? 'primary' : ''}`}
              onClick={buildTasks}
              disabled={!waitingOrders}
              data-tip={`Group open ERP orders into ${METHOD_LABEL[method].toLowerCase()} tasks`}
            >
              <Layers className="icon" /> Build tasks{waitingOrders ? ` (${waitingOrders} order${waitingOrders === 1 ? '' : 's'})` : ''}
            </button>
          )}
          {filter !== 'all' && <button type="button" className="btn sm" onClick={() => setFilter(filter)}>Show all</button>}
        </div>
      }
      flush
    >
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Priority</th>
              <th>Task</th>
              <th>Run · site</th>
              <th>Picker</th>
              <th>Progress</th>
              <th>Status</th>
              <th>Check</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const pos = order.indexOf(r.id);
              return (
                <tr key={r.id} className={urgent[r.id] ? 'urgent' : r.live ? 'live' : ''}>
                  <td>
                    <div className="prio">
                      <button
                        type="button"
                        className="up"
                        onClick={() => moveUp(r.id)}
                        disabled={!canAssign || (r.live ? r.status !== 'waiting' || liveIdx(r.id) <= 0 : pos <= 0)}
                        aria-label={`Move ${r.label} up`}
                        data-tip="Move up the queue"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        className={`chip ${urgent[r.id] ? 'solid-bad' : ''}`}
                        onClick={() => toggleUrgent(r.id)}
                        disabled={!canAssign}
                        aria-pressed={!!urgent[r.id]}
                      >
                        URGENT
                      </button>
                    </div>
                  </td>
                  <td>
                    <div className="task-label">
                      {r.label} {r.ubd && <Chip tone="warn" tip="A customer on this task needs use-by dates">UBD</Chip>}
                    </div>
                    <div className="task-meta">
                      {METHOD_LABEL[r.method]} · {r.orders} order{r.orders === 1 ? '' : 's'}
                    </div>
                  </td>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{r.run ? RUNS[r.run] : '–'}<div className="task-meta">{SITES[r.site]?.name}</div></td>
                  <td>
                    {r.live && (() => {
                      const lease = tasks.find((t) => t.id === r.id)?.lease;
                      return lease ? (
                        <span className="row" style={{ flexWrap: 'nowrap', gap: 6, whiteSpace: 'nowrap' }}>
                          {r.picker} <Chip tone="info" tip={`Locked to ${lease.device} while picking`}><Lock className="icon" style={{ width: 12 }} /> {lease.device}</Chip>
                        </span>
                      ) : null;
                    })()}
                    {r.live && tasks.find((t) => t.id === r.id)?.lease ? null : !canAssign ? (
                      <span>{r.picker || <span className="muted">Unassigned</span>}</span>
                    ) : (
                      <select
                        value={r.picker}
                        onChange={(e) => reassign(r.id, e.target.value)}
                        aria-label={`Picker for ${r.label}`}
                      >
                        <option value="">Unassigned</option>
                        {[...pickersAt(r.site), ...(r.picker && !pickersAt(r.site).includes(r.picker) ? [r.picker] : [])].map((p) => (
                          <option key={p} value={p}>
                            {p}{shiftTag(p, r.site)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    <div className="prog-cell">
                      <ProgressBar
                        value={r.picked}
                        max={r.cartons}
                        tone={r.status === 'completed' ? 'good' : r.status === 'discrepancy' ? 'bad' : undefined}
                        label={`${r.label} progress`}
                      />
                      <span className="num small" style={{ whiteSpace: 'nowrap' }}>
                        {r.picked}/{r.cartons}
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusChip status={r.status} />
                  </td>
                  <td>
                    {(() => {
                      const t = r.live ? tasks.find((x) => x.id === r.id) : undefined;
                      if (!t) {
                        // Static board rows: a plain check.
                        return canCheck && (r.status === 'awaiting_check' || r.status === 'discrepancy') ? (
                          <button type="button" className="btn sm primary" onClick={() => checkTask(r.id)}>
                            {r.status === 'discrepancy' ? 'Approve' : '✓ Checked'}
                          </button>
                        ) : null;
                      }
                      return (
                        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                          {canCheck && t.status === 'done' && !t.checked && (
                            <>
                              <button type="button" className="btn sm primary" onClick={() => setDialog({ kind: 'check', id: t.id })}>
                                ✓ {r.status === 'discrepancy' ? 'Approve' : 'Check'} &amp; sign
                              </button>
                              <button type="button" className="btn sm" onClick={() => setDialog({ kind: 'back', id: t.id })} data-tip="Wrong items or quantities: reopen the task for a re-pick">
                                Send back
                              </button>
                            </>
                          )}
                          {canCheck && t.checked && !t.loadedAt && (
                            <button type="button" className="btn sm primary" onClick={() => setDialog({ kind: 'load', id: t.id })}>
                              <Truck className="icon" /> Load
                            </button>
                          )}
                          {t.loadedAt && <Chip tone="good">Loaded {new Date(t.loadedAt).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}</Chip>}
                          {(t.returned ?? 0) > 0 && !t.checked && <Chip tone="warn">Re-pick {t.returned}</Chip>}
                          {t.status === 'done' && (
                            <a className="icon-btn" style={{ width: 32, height: 32 }} href={`/slip/${t.id}`} target="_blank" rel="noreferrer" aria-label={`Pick slip for ${t.title}`} data-tip="Pick slip">
                              <Printer className="icon" />
                            </a>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="empty">
                  No tasks with this status.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <SignDialog
        open={dialog?.kind === 'check'}
        title={`Check ${dt?.title ?? ''}`}
        intro={dt && <>{dt.lines.filter((l) => l.done).reduce((a, l) => a + (l.picked ?? 0), 0)} of {dt.lines.reduce((a, l) => a + l.req, 0)} CTN picked by {dt.assignee}{dt.lines.some((l) => l.flags.length) ? ' · with discrepancies' : ''}. Your signature goes on the pick slip.</>}
        defaultName={session?.name ?? ''}
        confirmLabel="Check and sign"
        onClose={() => setDialog(null)}
        onSign={(name, image) => {
          if (dialog) checkTask(dialog.id, { name, image });
          setDialog(null);
        }}
      />
      <SignDialog
        open={dialog?.kind === 'load'}
        title={`Load ${dt?.title ?? ''}`}
        intro={dt && <>{RUNS[dt.run]} · {RUN_INFO[dt.run].dock} · departs {RUN_INFO[dt.run].departs}. The driver signs to confirm the cartons are on the truck.</>}
        defaultName={dt ? RUN_INFO[dt.run].driver.split(' · ')[1] ?? '' : ''}
        confirmLabel="Loaded"
        onClose={() => setDialog(null)}
        onSign={(name, image) => {
          if (dialog) loadTask(dialog.id, name, image);
          setDialog(null);
        }}
      />
      {dialog?.kind === 'back' && dt && (
        <div className="sheet-backdrop" onClick={() => setDialog(null)}>
          <form
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Send back for re-pick"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              sendBack(dt.id, reason);
              setDialog(null);
            }}
          >
            <div className="grab" aria-hidden />
            <h3 style={{ fontSize: '1.3rem' }}>Send {dt.title} back</h3>
            <p className="small muted">The task reopens for {dt.assignee} to re-pick. Cartons go back into stock, and the re-pick time is costed in Productivity reports.</p>
            <div className="fb-kinds" role="radiogroup" aria-label="Reason">
              {['Wrong product picked', 'Wrong quantity', 'Wrong customer split', 'Damaged on check'].map((r) => (
                <button key={r} type="button" role="radio" aria-checked={reason === r} className={reason === r ? 'on' : ''} onClick={() => setReason(r)}>{r}</button>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn touch ghost" onClick={() => setDialog(null)}>Cancel</button>
              <button type="submit" className="btn touch warn">Send back for re-pick</button>
            </div>
          </form>
        </div>
      )}
    </Panel>
  );
}
