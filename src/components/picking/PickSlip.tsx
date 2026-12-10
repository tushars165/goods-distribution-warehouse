'use client';

import { Printer } from 'lucide-react';
import { useParams } from 'next/navigation';
import Splash from '@/components/shell/Splash';
import { COMPANY, METHOD_LABEL, PRODUCTS, RUN_INFO, RUNS, SITES } from '@/lib/data';
import { useHydrated } from '@/lib/hooks';
import { deliveryWindow, needsUbd, splitPicked, taskRequired } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { SignRole } from '@/lib/types';

const hm = (ms?: number) => (ms ? new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }) : '');
const ROLES: [SignRole, string][] = [['picker', 'Picked by'], ['supervisor', 'Checked by'], ['driver', 'Loaded / received by driver']];

/** Printable pick slip: every order and line with bay and cartons, use-by boxes and the three signatures. */
export default function PickSlip() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const task = useStore((s) => s.tasks.find((t) => t.id === id));
  const customers = useStore((s) => s.customers);
  const orders = useStore((s) => s.erp.orders);
  if (!hydrated) return <Splash />;
  if (!task) return <main className="page"><p className="empty">No task {id}.</p></main>;
  const nos = [...new Set(task.lines.flatMap((l) => l.split.map((x) => x.orderNo)))];
  const info = RUN_INFO[task.run];
  const order0 = orders.find((o) => o.orderNo === nos[0]);
  const w = order0 ? deliveryWindow(order0) : null;

  return (
    <main className="slip">
      <div className="slip-actions no-print">
        <button type="button" className="btn primary" onClick={() => window.print()}><Printer className="icon" /> Print or save as PDF</button>
      </div>
      <header className="slip-head">
        <div>
          <h1>Pick slip</h1>
          <p>{COMPANY} · {SITES[task.site].name}, {SITES[task.site].city}</p>
        </div>
        <dl>
          <div><dt>Task</dt><dd className="mono">{task.id}</dd></div>
          <div><dt>Method</dt><dd>{METHOD_LABEL[task.method]}</dd></div>
          <div><dt>Run</dt><dd>{RUNS[task.run]}</dd></div>
          <div><dt>Dock · departs</dt><dd>{info.dock} · {info.departs}</dd></div>
          <div><dt>Deliver</dt><dd>{order0 ? `${new Date(`${order0.deliveryDate}T12:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}${w ? ` · ${hm(w.from)}–${hm(w.to)}` : ''}` : '–'}</dd></div>
          <div><dt>Picker</dt><dd>{task.assignee || '—'}</dd></div>
        </dl>
      </header>

      <section>
        <h2>Orders</h2>
        <table className="slip-tbl">
          <thead><tr><th>Order</th><th>Customer</th><th>Use-by dates</th><th className="r">Cartons</th></tr></thead>
          <tbody>
            {nos.map((no) => {
              const parts = task.lines.flatMap((l) => l.split.filter((x) => x.orderNo === no));
              const c = parts[0] ? customers[parts[0].customer] : undefined;
              return (
                <tr key={no}>
                  <td className="mono">{no}</td>
                  <td>{c?.name ?? parts[0]?.customer}</td>
                  <td>{c?.ubdRequired ? 'Required' : '—'}</td>
                  <td className="r">{parts.reduce((a, x) => a + x.qty, 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Lines in pick order</h2>
        <table className="slip-tbl">
          <thead>
            <tr><th>#</th><th>Bay</th><th>Product</th><th>Split</th><th className="r">Req.</th><th className="r">Picked</th><th>Use-by date(s)</th><th>✓</th></tr>
          </thead>
          <tbody>
            {task.lines.map((l, i) => {
              const p = PRODUCTS[l.code];
              const shares = splitPicked(l);
              return (
                <tr key={l.code}>
                  <td>{i + 1}</td>
                  <td className="mono"><strong>{p.location}</strong></td>
                  <td>{p.name}<div className="mono small">{l.code} · {p.unitsPerCarton} u/CTN</div></td>
                  <td className="small">{l.split.map((x, j) => `${x.orderNo.slice(-5)}: ${x.qty}${l.done ? ` (${shares[j]})` : ''}`).join(', ')}</td>
                  <td className="r">{l.req}</td>
                  <td className="r">{l.done ? l.picked : <span className="box" />}</td>
                  <td className="small">{needsUbd(l, customers) ? (l.ubd.length ? l.ubd.map((b) => `${b.date} ×${b.qty}`).join(', ') : <span className="box wide" />) : '—'}</td>
                  <td>{l.done ? (l.flags.length ? '⚑' : '✓') : <span className="box" />}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td colSpan={4}>Total</td><td className="r">{taskRequired(task)}</td><td className="r">{task.lines.reduce((a, l) => a + (l.picked ?? 0), 0) || ''}</td><td colSpan={2} /></tr></tfoot>
        </table>
        {task.lines.some((l) => l.flags.length) && (
          <p className="small">Issues: {task.lines.filter((l) => l.flags.length).map((l) => `${PRODUCTS[l.code].name} (${l.flags.join(', ')})`).join('; ')}</p>
        )}
      </section>

      <section className="slip-sigs">
        {ROLES.map(([role, label]) => {
          const s = task.signatures?.[role];
          return (
            <div key={role} className="slip-sig">
              <div className="slip-sig-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s && <img src={s.image} alt={`Signature of ${s.name}`} />}
              </div>
              <div className="slip-sig-line">
                <strong>{label}</strong>
                <span>{s ? `${s.name} · ${new Date(s.at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Name, date and time'}</span>
              </div>
            </div>
          );
        })}
      </section>
      <p className="small slip-foot">Started {hm(task.startedAt) || '—'} · finished {hm(task.finishedAt) || '—'} · loaded {hm(task.loadedAt) || '—'} · printed {new Date().toLocaleString('en-AU')}</p>
    </main>
  );
}
