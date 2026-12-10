'use client';

import { ChevronDown, ChevronRight, Copy, Plus, Send, Trash2, Truck } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Chip, Panel, ProgressBar, StatusChip, Switch, type Tone, ZoneChip } from '@/components/ui';
import Banner from '@/components/ui/Banner';
import { DEFAULT_SITE, PRODUCTS, RUN_INFO, RUNS, SITES } from '@/lib/data';
import { boardStatus, DELIVERY_LABEL, deliveryState, deliveryWindow, ERP_STATUS_LABEL, ERP_STATUS_ORDER, erpRank, splitPicked } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { ErpOrder, ErpStatus, RunCode, SiteCode } from '@/lib/types';

const STATUS_TONE: Record<ErpStatus, Tone> = { new: 'neutral', allocated: 'info', picking: 'info', picked: 'warn', checked: 'good', dispatched: 'good', delivered: 'good' };
const hm = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
type Tab = 'orders' | 'products' | 'customers' | 'runs' | 'new';

function StatusSteps({ s }: { s: ErpStatus }) {
  return (
    <span className="erp-status">
      <span className="order-steps" aria-hidden>
        {ERP_STATUS_ORDER.slice(1).map((x) => <i key={x} className={erpRank(s) >= erpRank(x) ? 'on' : ''} />)}
      </span>
      <Chip tone={STATUS_TONE[s]}>{ERP_STATUS_LABEL[s]}</Chip>
    </span>
  );
}

function Orders() {
  const orders = useStore((s) => s.erp.orders);
  const customers = useStore((s) => s.erp.customers);
  const imported = useStore((s) => s.imported);
  const canManage = useCan('erp.manage');
  const { erpResend, erpDispatch } = useStore.getState();
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<ErpStatus | 'all'>('all');
  const adminSite = useStore((s) => s.adminSite);
  const shown = orders.filter((o) => (filter === 'all' || o.status === filter) && (adminSite === 'all' || o.site === adminSite));
  return (
    <Panel
      title="Sales orders"
      sub={`${orders.length} orders · statuses update as PickFlow pushes picks back`}
      actions={
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value as ErpStatus | 'all')} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {ERP_STATUS_ORDER.map((s) => <option key={s} value={s}>{ERP_STATUS_LABEL[s]}</option>)}
        </select>
      }
      flush
    >
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th />
              <th>Order</th>
              <th>Customer</th>
              <th>Site</th>
              <th>Run</th>
              <th className="r">Lines</th>
              <th className="r">CTN</th>
              <th className="r">Picked</th>
              <th>Status</th>
              <th>In PickFlow</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((o) => {
              const ctn = o.lines.reduce((a, l) => a + l.qty, 0);
              const picked = o.lines.reduce((a, l) => a + (l.picked ?? 0), 0);
              const anyPicked = o.lines.some((l) => l.picked !== null);
              const isOpen = open === o.orderNo;
              return (
                <Fragment key={o.orderNo}>
                  <tr>
                    <td>
                      <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setOpen(isOpen ? null : o.orderNo)} aria-expanded={isOpen} aria-label={`Details for ${o.orderNo}`}>
                        {isOpen ? <ChevronDown className="icon" /> : <ChevronRight className="icon" />}
                      </button>
                    </td>
                    <td className="mono"><strong>{o.orderNo}</strong><div className="task-meta">{hm(o.createdAt)} · v{o.version}</div></td>
                    <td>
                      {customers[o.customer]?.name}{' '}
                      {customers[o.customer]?.ubdRequired && <Chip tone="warn" tip="Customer requires use-by dates">UBD</Chip>}
                    </td>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>{SITES[o.site]?.short ?? o.site}</td>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>{RUNS[o.run]}</td>
                    <td className="r num">{o.lines.length}</td>
                    <td className="r num">{ctn}</td>
                    <td className="r num">{anyPicked ? <span className={picked < ctn ? 'delta-down' : ''}>{picked}</span> : '–'}</td>
                    <td><StatusSteps s={o.status} /></td>
                    <td>{imported[o.orderNo] !== undefined ? <Chip tone="good">Imported</Chip> : <Chip>Waiting for pull</Chip>}</td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={9} style={{ padding: 0 }}>
                        <OrderDetail o={o} canManage={canManage} onResend={() => erpResend(o.orderNo)} onDispatch={() => erpDispatch(o.orderNo)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function OrderDetail({ o, canManage, onResend, onDispatch }: { o: ErpOrder; canManage: boolean; onResend: () => void; onDispatch: () => void }) {
  return (
    <div className="order-detail">
      <div className="table-wrap">
        <table className="tbl" style={{ background: 'var(--surface)', borderRadius: 10 }}>
          <thead>
            <tr><th>Product</th><th>Location</th><th className="r">Ordered</th><th className="r">Picked</th><th>Use-by batches</th></tr>
          </thead>
          <tbody>
            {o.lines.map((l) => (
              <tr key={l.code}>
                <td>{PRODUCTS[l.code].name} <span className="mono small muted">{l.code}</span></td>
                <td className="mono small">{PRODUCTS[l.code].location}</td>
                <td className="r num">{l.qty} CTN <span className="muted small">({l.qty * PRODUCTS[l.code].unitsPerCarton} units)</span></td>
                <td className="r num">{l.picked ?? '–'}</td>
                <td className="small">{l.ubd.length ? l.ubd.map((b) => `${b.date} ×${b.qty}`).join(', ') : PRODUCTS[l.code].ubd ? <span className="muted">—</span> : <span className="muted">n/a</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {o.notes.length > 0 && (
        <div className="stack">
          <strong className="small">Pushed from PickFlow</strong>
          {o.notes.map((n) => <span key={n} className="chip bad" style={{ justifySelf: 'start' }}>⚑ {n}</span>)}
        </div>
      )}
      {canManage && (
        <div className="row">
          <button type="button" className="btn sm" onClick={onResend} data-tip="Send this order to PickFlow again. PickFlow recognises it and skips the duplicate.">
            <Copy className="icon" /> Re-send to PickFlow
          </button>
          <button type="button" className="btn sm primary" onClick={onDispatch} disabled={o.status !== 'checked'}>
            <Truck className="icon" /> Dispatch
          </button>
        </div>
      )}
    </div>
  );
}

function Products() {
  const erpStock = useStore((s) => s.erp.stock);
  const pfStock = useStore((s) => s.stock);
  const canManage = useCan('erp.manage');
  const setStock = useStore((s) => s.erpSetStock);
  const adminSite = useStore((s) => s.adminSite);
  const site = adminSite === 'all' ? DEFAULT_SITE : adminSite;
  const erpS = erpStock[site] ?? {};
  const pfS = pfStock[site] ?? {};
  return (
    <Panel
      title={`Products & stock · ${SITES[site].name}`}
      sub={`The ERP is the source of truth. PickFlow shows ERP stock minus picks not yet pushed.${adminSite === 'all' ? ' Choose a site at the top to see another warehouse.' : ''}`}
      flush
    >
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr><th>Code</th><th>Description</th><th>Zone</th><th>Location</th><th className="r">Units/CTN</th><th className="r">ERP stock</th><th className="r">PickFlow view</th><th className="r">All sites</th><th>UBD</th></tr>
          </thead>
          <tbody>
            {Object.entries(PRODUCTS).map(([code, p]) => (
              <tr key={code}>
                <td className="mono">{code}</td>
                <td>{p.name}<div className="task-meta mono">{p.barcode}</div></td>
                <td><ZoneChip zone={p.zone} /></td>
                <td className="mono small">{p.location}</td>
                <td className="r num">{p.unitsPerCarton}</td>
                <td className="r num">
                  {canManage ? (
                    <input className="input num" type="number" min={0} style={{ width: 84, textAlign: 'right' }} value={erpS[code] ?? 0} onChange={(e) => setStock(code, Number(e.target.value), site)} aria-label={`ERP stock for ${p.name}`} />
                  ) : erpS[code]}
                </td>
                <td className={`r num ${pfS[code] !== erpS[code] ? 'delta-down' : ''}`}>{pfS[code]}</td>
                <td className="r num muted">{Object.values(erpStock).reduce((a, m) => a + (m[code] ?? 0), 0)}</td>
                <td>{p.ubd ? <Chip tone="warn">Perishable</Chip> : <span className="muted">–</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Where a customer's order is in PickFlow: the task it sits in, who picks it, and how far along it is. */
function useOrderProgress() {
  const tasks = useStore((s) => s.tasks);
  const board = useStore((s) => s.board);
  return (orderNo: string) => {
    // Prefer a task someone has started, then any task holding the order.
    const holding = tasks.filter((t) => t.lines.some((l) => l.split.some((x) => x.orderNo === orderNo)));
    const t = holding.find((x) => x.status !== 'assigned') ?? holding[0];
    if (t) {
      let req = 0;
      let got = 0;
      for (const l of t.lines) {
        const shares = splitPicked(l);
        l.split.forEach((x, j) => {
          if (x.orderNo !== orderNo) return;
          req += x.qty;
          got += l.done ? shares[j] : 0;
        });
      }
      return { task: t.title, picker: t.assignee, status: boardStatus(t), req, got, site: t.site };
    }
    const b = Object.values(board).find((x) => x.label.startsWith(`${orderNo} `));
    if (b) return { task: b.label, picker: b.picker, status: b.status, req: b.cartons, got: b.picked, site: b.site };
    return null;
  };
}

function CustomerDetail({ code, onClose }: { code: string; onClose: () => void }) {
  const c = useStore((s) => s.erp.customers[code]);
  const orders = useStore((s) => s.erp.orders).filter((o) => o.customer === code);
  const imported = useStore((s) => s.imported);
  const progress = useOrderProgress();
  if (!c) return null;
  const sites = [...new Set(orders.map((o) => o.site))];
  return (
    <Panel
      title={c.name}
      sub={`${code}${c.address ? ` · ${c.address}` : ''} · ${orders.length} order${orders.length === 1 ? '' : 's'} from ${sites.map((k) => SITES[k].name).join(', ') || 'no warehouse yet'}`}
      actions={<button type="button" className="btn sm" onClick={onClose}>Close</button>}
      flush
    >
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr><th>Order</th><th>Warehouse</th><th>Run</th><th>Delivery</th><th>Pick task</th><th>Picker</th><th>Picked</th><th>PickFlow</th><th>ERP</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const p = progress(o.orderNo);
              const ctn = o.lines.reduce((a, l) => a + l.qty, 0);
              return (
                <tr key={o.orderNo}>
                  <td className="mono"><strong>{o.orderNo}</strong><div className="task-meta">{o.lines.length} lines · {ctn} CTN</div></td>
                  <td><strong>{SITES[o.site].name}</strong><div className="task-meta">{SITES[o.site].city}</div></td>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{RUNS[o.run]}<div className="task-meta">{RUN_INFO[o.run].dock} · {RUN_INFO[o.run].departs}</div></td>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>
                    {(() => {
                      const w = deliveryWindow(o);
                      const st = deliveryState(o, Date.now());
                      const t = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
                      return (
                        <>
                          {new Date(`${o.deliveryDate}T12:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })} · {t(w.from)}–{t(w.to)}
                          <div><Chip tone={st === 'late' || st === 'missed_run' ? 'bad' : st === 'at_risk' || st === 'delivered_late' ? 'warn' : 'good'}>{DELIVERY_LABEL[st]}</Chip></div>
                        </>
                      );
                    })()}
                  </td>
                  <td className="small">{p ? p.task : imported[o.orderNo] === undefined ? <span className="muted">Waiting for pull</span> : <span className="muted">Not in a task yet</span>}</td>
                  <td className="small">{p?.picker || <span className="muted">Unassigned</span>}</td>
                  <td>
                    {p ? (
                      <div className="prog-cell">
                        <ProgressBar value={p.got} max={p.req} tone={p.got >= p.req ? 'good' : undefined} label={`${o.orderNo} picked`} />
                        <span className="num small">{p.got}/{p.req}</span>
                      </div>
                    ) : '–'}
                  </td>
                  <td>{p ? <StatusChip status={p.status} /> : '–'}</td>
                  <td><Chip tone={STATUS_TONE[o.status]}>{ERP_STATUS_LABEL[o.status]}</Chip></td>
                </tr>
              );
            })}
            {!orders.length && <tr><td colSpan={9} className="empty">No orders for this customer yet. Create one under New order.</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function AddCustomer({ onDone }: { onDone: (code: string) => void }) {
  const add = useStore((s) => s.erpAddCustomer);
  const [f, setF] = useState({ name: '', address: '', site: DEFAULT_SITE as SiteCode, run: 'R1' as RunCode, ubdRequired: false });
  const [err, setErr] = useState('');
  return (
    <Panel title="Add customer" sub="Created in the ERP. PickFlow picks it up on the next pull (every 10 s).">
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const r = add(f);
          if (typeof r === 'string') {
            setErr('');
            setF({ ...f, name: '', address: '' });
            onDone(r);
          } else setErr(r.error);
        }}
      >
        <label>Name<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Sunrise Aged Care" required /></label>
        <label>Delivery address<input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="12 Main St, Epping" /></label>
        <label>Warehouse
          <select
            className="input"
            value={f.site}
            onChange={(e) => {
              const site = e.target.value as SiteCode;
              setF({ ...f, site, run: SITES[site].runs.includes(f.run) ? f.run : SITES[site].runs[0] });
            }}
          >
            {(Object.keys(SITES) as SiteCode[]).map((k) => <option key={k} value={k}>{SITES[k].name}</option>)}
          </select>
        </label>
        <label>Delivery run
          <select className="input" value={f.run} onChange={(e) => setF({ ...f, run: e.target.value as RunCode })}>
            {SITES[f.site].runs.map((r) => <option key={r} value={r}>{RUNS[r]}</option>)}
          </select>
        </label>
        <label className="row" style={{ gap: 10, alignSelf: 'end', minHeight: 40 }}>
          <Switch checked={f.ubdRequired} onChange={() => setF({ ...f, ubdRequired: !f.ubdRequired })} label="Requires use-by dates" />
          Requires use-by dates
        </label>
        <button type="submit" className="btn primary" style={{ alignSelf: 'end' }}><Plus className="icon" /> Add customer</button>
        {err && <p className="pl-error" style={{ gridColumn: '1 / -1' }} role="alert">{err}</p>}
      </form>
    </Panel>
  );
}

function Customers() {
  const customers = useStore((s) => s.erp.customers);
  const pf = useStore((s) => s.customers);
  const orders = useStore((s) => s.erp.orders);
  const view = useStore((s) => s.adminSite);
  const canManage = useCan('erp.manage');
  const toggle = useStore((s) => s.erpToggleCustomerUbd);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const progress = useOrderProgress();
  // In a site view, show customers with orders at that site or based there.
  const shown = Object.entries(customers).filter(
    ([code, c]) => view === 'all' || c.site === view || orders.some((o) => o.customer === code && o.site === view),
  );
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="small muted">Customers live in the ERP. Open a customer to see each order, the warehouse picking it, the task, the picker and progress.</p>
        {canManage && (
          <button type="button" className={`btn ${adding ? '' : 'primary'}`} onClick={() => setAdding(!adding)}>
            <Plus className="icon" /> {adding ? 'Close' : 'Add customer'}
          </button>
        )}
      </div>
      {adding && <AddCustomer onDone={(code) => { setAdding(false); setOpen(code); }} />}
      {open && <CustomerDetail code={open} onClose={() => setOpen(null)} />}
      <div className="cust-grid">
        {shown.map(([code, c]) => {
          const os = orders.filter((o) => o.customer === code);
          const ctn = os.reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty, 0), 0);
          const sites = [...new Set([...os.map((o) => o.site), ...(c.site ? [c.site] : [])])];
          const active = os.filter((o) => o.status !== 'dispatched' && o.status !== 'checked');
          const got = active.reduce((a, o) => a + (progress(o.orderNo)?.got ?? 0), 0);
          const req = active.reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty, 0), 0);
          return (
            <article className={`cust-card ${open === code ? 'sel' : ''}`} key={code}>
              <div className="row">
                <span className="avatar" aria-hidden>{c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <strong>{c.name}</strong>
                  <div className="small muted mono">{code}</div>
                </div>
                {canManage && <Switch checked={c.ubdRequired} onChange={() => toggle(code)} label={`Use-by dates required for ${c.name}`} />}
              </div>
              <div className="mini">
                <div><small>Orders</small><strong>{os.length}</strong></div>
                <div><small>Cartons</small><strong>{ctn}</strong></div>
                <div><small>Runs</small><strong>{[...new Set(os.map((o) => o.run))].map((r) => r.slice(1)).join(', ') || (c.run ? c.run.slice(1) : '–')}</strong></div>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {sites.map((k) => <Chip key={k} tone="info">{SITES[k].short}</Chip>)}
                {c.ubdRequired ? <Chip tone="warn">UBD required</Chip> : <Chip>No UBD</Chip>}
                {pf[code] === undefined ? <Chip tone="info">Arrives on next pull</Chip> : pf[code]?.ubdRequired !== c.ubdRequired && <Chip tone="info">Changes on next pull</Chip>}
              </div>
              {req > 0 && (
                <div className="prog-cell">
                  <ProgressBar value={got} max={req} label={`${c.name} open orders picked`} />
                  <span className="num small">{got}/{req} CTN</span>
                </div>
              )}
              <button type="button" className="btn sm" onClick={() => setOpen(open === code ? null : code)}>
                {open === code ? 'Hide orders' : 'View orders'} <ChevronRight className="icon" />
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Runs() {
  const orders = useStore((s) => s.erp.orders);
  return (
    <div className="grid-2">
      {(Object.keys(RUNS) as RunCode[]).map((r) => {
        const os = orders.filter((o) => o.run === r);
        const ctn = os.reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty, 0), 0);
        const done = os.filter((o) => erpRank(o.status) >= erpRank('picked')).length;
        const info = RUN_INFO[r];
        return (
          <Panel key={r} title={RUNS[r]} sub={`${info.area} · ${info.dock} · departs ${info.departs}`}>
            <div className="stack">
              <div className="detail-grid">
                <div><small>Orders</small><strong>{os.length}</strong></div>
                <div><small>Cartons</small><strong>{ctn}</strong></div>
                <div><small>Picked</small><strong>{done}/{os.length}</strong></div>
                <div><small>Vehicle</small><strong>{info.driver}</strong></div>
              </div>
              <ProgressBar value={done} max={Math.max(1, os.length)} tone={done === os.length ? 'good' : undefined} label={`${RUNS[r]} orders picked`} />
              <div className="row">{os.map((o) => <Chip key={o.orderNo} tone={STATUS_TONE[o.status]}>{o.orderNo}</Chip>)}</div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

function NewOrder({ done }: { done: () => void }) {
  const customers = useStore((s) => s.erp.customers);
  const create = useStore((s) => s.erpCreateOrder);
  const [customer, setCustomer] = useState('C101');
  const adminSite = useStore((s) => s.adminSite);
  const [site, setSite] = useState<SiteCode>(adminSite === 'all' ? DEFAULT_SITE : adminSite);
  const [run, setRun] = useState<RunCode>('R1');
  const [lines, setLines] = useState<[string, number][]>([['DA0410', 4], ['BK0105', 2]]);
  const total = lines.reduce((a, [, q]) => a + (q || 0), 0);
  const cust = customers[customer];
  const valid = lines.filter(([, q]) => q > 0);
  const units = valid.reduce((a, [c, q]) => a + q * PRODUCTS[c].unitsPerCarton, 0);
  const ubdLines = cust?.ubdRequired ? valid.filter(([c]) => PRODUCTS[c].ubd).length : 0;
  const zones = [...new Set(valid.map(([c]) => PRODUCTS[c].zone))];
  return (
    <div className="split-2">
    <Panel title="New sales order" sub="Created in the ERP. PickFlow imports it on the next pull (automatic every 10 s).">
      <div className="stack">
        <div className="kv2">
          <label>Customer
            <select
              className="input"
              value={customer}
              onChange={(e) => {
                const c = customers[e.target.value];
                setCustomer(e.target.value);
                // Start from the customer's usual warehouse and run.
                if (c?.site) setSite(c.site);
                if (c?.run) setRun(c.run);
              }}
            >
              {Object.entries(customers).map(([k, c]) => <option key={k} value={k}>{c.name}{c.ubdRequired ? ' (UBD)' : ''}</option>)}
            </select>
          </label>
          <label>Warehouse
            <select
              className="input"
              value={site}
              onChange={(e) => {
                const v = e.target.value as SiteCode;
                setSite(v);
                if (!SITES[v].runs.includes(run)) setRun(SITES[v].runs[0]);
              }}
            >
              {(Object.keys(SITES) as SiteCode[]).map((k) => <option key={k} value={k}>{SITES[k].name}</option>)}
            </select>
          </label>
          <label>Delivery run
            <select className="input" value={run} onChange={(e) => setRun(e.target.value as RunCode)}>
              {SITES[site].runs.map((r) => <option key={r} value={r}>{RUNS[r]}</option>)}
            </select>
          </label>
        </div>
        {lines.map(([code, qty], i) => (
          <div className="line-form" key={i}>
            <select className="input" value={code} onChange={(e) => setLines(lines.map((l, j) => (j === i ? [e.target.value, l[1]] : l)))} aria-label={`Product for line ${i + 1}`}>
              {Object.entries(PRODUCTS).map(([k, p]) => <option key={k} value={k}>{p.name} · {k}</option>)}
            </select>
            <input className="input num" type="number" min={1} value={qty} onChange={(e) => setLines(lines.map((l, j) => (j === i ? [l[0], Number(e.target.value)] : l)))} aria-label={`Cartons for line ${i + 1}`} />
            <button type="button" className="icon-btn" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1}><Trash2 className="icon" /></button>
          </div>
        ))}
        <div className="row">
          <button type="button" className="btn sm" onClick={() => setLines([...lines, ['DG2001', 1]])}><Plus className="icon" /> Add line</button>
          <span className="spacer" />
          <button type="button" className="btn primary" disabled={!total} onClick={() => { create(customer, run, lines, site); done(); }}>
            <Send className="icon" /> Create order
          </button>
        </div>
      </div>
    </Panel>
    <Panel title="Order preview" sub={cust?.name}>
      <div className="stack">
        <div className="detail-grid">
          <div><small>Lines</small><strong>{valid.length}</strong></div>
          <div><small>Cartons</small><strong>{total}</strong></div>
          <div><small>Units (to ERP)</small><strong>{units}</strong></div>
          <div><small>Truck</small><strong>{RUN_INFO[run].dock} · {RUN_INFO[run].departs}</strong></div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {zones.map((z) => <ZoneChip key={z} zone={z} />)}
        </div>
        {cust?.ubdRequired ? (
          <div className="ubd"><div className="ubd-h"><span>⚑ Use-by dates required</span><span>{ubdLines} line{ubdLines === 1 ? '' : 's'}</span></div><p className="small">The picker must record batch dates on every perishable line before the order can be finished.</p></div>
        ) : (
          <div className="note good">No use-by dates needed for this customer.</div>
        )}
        <ul className="checklist small">
          {valid.map(([c, q], i) => <li key={i}>{q} × {PRODUCTS[c].name} <span className="muted mono">{PRODUCTS[c].location}</span></li>)}
        </ul>
      </div>
    </Panel>
    </div>
  );
}

export default function ErpScreen() {
  const [tab, setTab] = useState<Tab>('orders');
  const canManage = useCan('erp.manage');
  const orders = useStore((s) => s.erp.orders);
  const tabs: [Tab, string][] = [['orders', 'Orders'], ['products', 'Products & stock'], ['customers', 'Customers'], ['runs', 'Delivery runs'], ...(canManage ? [['new', 'New order'] as [Tab, string]] : [])];
  const counts = ERP_STATUS_ORDER.map((s) => [s, orders.filter((o) => o.status === s).length] as const);
  return (
    <main className="page">
      <Banner image="/images/grocery-aisle.jpg" title="Orders & stock">
        <p>
          Sales orders, products, stock, customers and delivery runs from the ERP. PickFlow pulls from here and
          pushes picks, statuses and use-by dates back as picking progresses.
        </p>
        <div className="row">
          {counts.map(([s, n]) => <span key={s} className="chip">{ERP_STATUS_LABEL[s]} · {n}</span>)}
        </div>
      </Banner>
      <div className="tabs" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {k === 'new' && <Plus className="icon" style={{ width: 15 }} />}
            {l}
          </button>
        ))}
      </div>
      {tab === 'orders' && <Orders />}
      {tab === 'products' && <Products />}
      {tab === 'customers' && <Customers />}
      {tab === 'runs' && <Runs />}
      {tab === 'new' && <NewOrder done={() => setTab('orders')} />}

    </main>
  );
}
