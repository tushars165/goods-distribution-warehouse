'use client';

import { Check, ClipboardList, LayoutGrid, Lock, Truck } from 'lucide-react';
import { useState } from 'react';
import { Chip, Panel, ZoneChip } from '@/components/ui';
import { CUSTOMERS, METHOD_LABEL, PRODUCTS, RUNS, ZONE_TEMPS, ZONES } from '@/lib/data';
import { lineHasIssue, routeMetres, taskOrders, taskRequired } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { PickLine, PickMethod, PickTask, ZoneCode } from '@/lib/types';
import WarehouseMap from './WarehouseMap';

const INFO: Record<PickMethod, { icon: typeof Truck; one: string; how: string[]; best: string }> = {
  order: {
    icon: ClipboardList,
    one: 'One customer order at a time, walked in a logical sequence.',
    how: ['Pick one order start to finish', 'Ambient first, chilled next, frozen last', 'Check and dispatch per order'],
    best: 'Small or urgent orders · simplest to check',
  },
  run: {
    icon: Truck,
    one: 'All orders on one delivery run consolidated into a single walk.',
    how: ['Totals combined across the run', 'Pick once per product', 'Split per customer at the pick face'],
    best: 'Many small orders on the same truck',
  },
  zone: {
    icon: LayoutGrid,
    one: 'Pickers stay inside one zone and pick for many orders.',
    how: ['Freezer, chiller, dairy, dry goods, bakery, general', 'Least walking between zones', 'Cold chain stays intact'],
    best: 'High volume · least movement',
  },
};

const STAGE: Record<ZoneCode, 'Ambient' | 'Chilled' | 'Frozen'> = { DG: 'Ambient', BK: 'Ambient', GN: 'Ambient', CH: 'Chilled', DA: 'Chilled', FZ: 'Frozen' };
const custName = (c: string) => CUSTOMERS[c]?.name ?? c;
const walk = (t: PickTask) => routeMetres(t.lines.map((l) => PRODUCTS[l.code].location));

function Seq({ n, l }: { n: number; l: PickLine }) {
  return <span className={`li-st ${l.done ? (lineHasIssue(l) ? 'issue' : 'ok') : ''}`}>{l.done ? <Check className="icon" style={{ width: 14 }} /> : n}</span>;
}

/** By order: one customer, grouped into ambient → chilled → frozen stages. */
function OrderPreview({ t }: { t: PickTask }) {
  const stages = ['Ambient', 'Chilled', 'Frozen'] as const;
  const order = t.lines[0]?.split[0];
  return (
    <div className="mp-preview">
      {order && (
        <div className="mp-meta">
          <span><small>Customer</small><strong>{custName(order.customer)}</strong></span>
          <span><small>Order</small><strong className="mono">{order.orderNo}</strong></span>
          <span><small>Run</small><strong>{RUNS[t.run]}</strong></span>
        </div>
      )}
      {stages.map((st) => {
        const ls = t.lines.map((l, i) => ({ l, i })).filter(({ l }) => STAGE[PRODUCTS[l.code].zone] === st);
        if (!ls.length) return null;
        return (
          <div key={st} className="mp-group">
            <div className="mp-group-h"><strong>{st}</strong><span className="muted small">{ls.length} lines · {ls.reduce((a, x) => a + x.l.req, 0)} CTN</span></div>
            {ls.map(({ l, i }) => {
              const p = PRODUCTS[l.code];
              return (
                <div className="mp-line" key={l.code}>
                  <Seq n={i + 1} l={l} />
                  <span className="mono mp-loc">{p.location}</span>
                  <span className="grow"><strong>{p.name}</strong><small className="muted mono">{l.code}</small></span>
                  <ZoneChip zone={p.zone} />
                  <span className="num mp-qty"><strong>{l.req}</strong> CTN</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** By run: consolidated totals with one column per customer. */
function RunPreview({ t }: { t: PickTask }) {
  const custs = [...new Map(t.lines.flatMap((l) => l.split).map((s) => [s.customer, s])).values()];
  return (
    <div className="mp-preview">
      <div className="mp-meta">
        <span><small>Run</small><strong>{RUNS[t.run]}</strong></span>
        <span><small>Orders</small><strong>{taskOrders(t)}</strong></span>
        <span><small>Total</small><strong>{taskRequired(t)} CTN</strong></span>
      </div>
      <div className="table-wrap">
        <table className="tbl mp-run">
          <thead>
            <tr>
              <th>#</th>
              <th>Product</th>
              <th className="r">Total</th>
              {custs.map((c) => (
                <th key={c.customer} className="r" title={custName(c.customer)}>
                  {custName(c.customer).split(' ')[0]}
                  <div className="mono small muted">{c.orderNo}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.lines.map((l, i) => {
              const p = PRODUCTS[l.code];
              return (
                <tr key={l.code}>
                  <td><Seq n={i + 1} l={l} /></td>
                  <td><strong>{p.name}</strong><div className="small muted mono">{p.location} · {l.code}</div></td>
                  <td className="r num"><strong>{l.req}</strong></td>
                  {custs.map((c) => {
                    const q = l.split.filter((s) => s.customer === c.customer).reduce((a, s) => a + s.qty, 0);
                    return <td key={c.customer} className={`r num ${q ? '' : 'muted'}`}>{q || '–'}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td />
              <td><strong>Per customer</strong></td>
              <td className="r num"><strong>{taskRequired(t)}</strong></td>
              {custs.map((c) => (
                <td key={c.customer} className="r num">
                  <strong>{t.lines.flatMap((l) => l.split).filter((s) => s.customer === c.customer).reduce((a, s) => a + s.qty, 0)}</strong>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

/** By zone: lines grouped under their zone with the customer split. */
function ZonePreview({ t }: { t: PickTask }) {
  const zones = [...new Set(t.lines.map((l) => PRODUCTS[l.code].zone))];
  return (
    <div className="mp-preview">
      <div className="mp-meta">
        <span><small>Zone{zones.length > 1 ? 's' : ''}</small><strong>{zones.map((z) => ZONES[z].name).join(', ')}</strong></span>
        <span><small>Temperature</small><strong>{zones.map((z) => ZONE_TEMPS[z]).join(', ')}</strong></span>
        <span><small>Orders</small><strong>{taskOrders(t)}</strong></span>
      </div>
      {zones.map((z) => (
        <div key={z} className="mp-group">
          <div className="mp-group-h"><ZoneChip zone={z} /><span className="muted small">{ZONE_TEMPS[z]}</span></div>
          {t.lines.map((l, i) => ({ l, i })).filter(({ l }) => PRODUCTS[l.code].zone === z).map(({ l, i }) => {
            const p = PRODUCTS[l.code];
            return (
              <div className="mp-line" key={l.code}>
                <Seq n={i + 1} l={l} />
                <span className="mono mp-loc">{p.location}</span>
                <span className="grow">
                  <strong>{p.name}</strong>
                  <small className="muted">{l.split.map((s) => `${custName(s.customer)} ${s.qty}`).join(' · ')}</small>
                </span>
                <span className="num mp-qty"><strong>{l.req}</strong> CTN</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function PickingMethodsScreen() {
  const method = useStore((s) => s.method);
  const tasks = useStore((s) => s.tasks);
  const setMethod = useStore((s) => s.setMethod);
  const canConfigure = useCan('picking.configure');
  const methods = Object.keys(METHOD_LABEL) as PickMethod[];
  const [preview, setPreview] = useState<PickMethod>(method);
  const task = tasks.find((t) => t.method === preview);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="lede">Choose how work is grouped. PickFlow builds the tasks, pick sequence and route from the same ERP orders.</p>
        </div>
        <div className="mp-active">
          <small>Active for all pickers</small>
          <strong>{METHOD_LABEL[method]}</strong>
          {!canConfigure && <span className="small muted"><Lock className="icon" style={{ width: 12, verticalAlign: -1 }} /> Managers only</span>}
        </div>
      </div>

      <div className="mp-cards" role="radiogroup" aria-label="Preview a picking method">
        {methods.map((m) => {
          const t = tasks.find((x) => x.method === m);
          const Icon = INFO[m].icon;
          const active = m === method;
          return (
            <div key={m} className={`mp-card ${preview === m ? 'sel' : ''} ${active ? 'active' : ''}`}>
              <button type="button" role="radio" aria-checked={preview === m} className="mp-card-main" onClick={() => setPreview(m)}>
                <span className="mp-card-top">
                  <span className="mp-ico"><Icon className="icon" /></span>
                  {active ? <Chip tone="good">● Active</Chip> : <span className="radio" aria-hidden />}
                </span>
                <span className="mp-name">{METHOD_LABEL[m]}</span>
                <span className="small muted">{INFO[m].one}</span>
                <ul className="mp-how">
                  {INFO[m].how.map((h) => <li key={h}>{h}</li>)}
                </ul>
                {t && (
                  <span className="mp-stats">
                    <span><strong className="num">{t.lines.length}</strong><small>stops</small></span>
                    <span><strong className="num">{taskOrders(t)}</strong><small>orders</small></span>
                    <span><strong className="num">{walk(t)} m</strong><small>walk</small></span>
                  </span>
                )}
                <span className="small"><strong>Best for:</strong> {INFO[m].best}</span>
              </button>
              <div className="mp-card-foot">
                {active ? (
                  <span className="small muted">Pickers are using this method</span>
                ) : (
                  <button
                    type="button"
                    className="btn primary"
                    disabled={!canConfigure}
                    onClick={() => {
                      setMethod(m);
                      setPreview(m);
                    }}
                    data-tip={canConfigure ? 'Switch every picker to this method' : 'Only roles with “Choose picking method” can change this'}
                  >
                    Use this method
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {task && (
        <div className="mp-detail">
          <Panel
            title={`Preview · ${METHOD_LABEL[preview]}`}
            sub={`${task.title} · ${taskRequired(task)} CTN · ${task.lines.length} stops · allocated to ${task.assignee}`}
            actions={preview !== method && <Chip tone="info">Preview only</Chip>}
          >
            {preview === 'order' && <OrderPreview t={task} />}
            {preview === 'run' && <RunPreview t={task} />}
            {preview === 'zone' && <ZonePreview t={task} />}
          </Panel>
          <div className="stack">
            <WarehouseMap site={task.site}
              compact
              stops={task.lines.map((l, i) => ({ code: l.code, state: l.done ? (lineHasIssue(l) ? 'issue' : 'done') : i === task.idx && task.status === 'active' ? 'current' : 'todo' }))}
            />
            <p className="small muted">Numbers are the pick sequence. The route is ≈ {walk(task)} m from and back to the dock.</p>
          </div>
        </div>
      )}

      <Panel title="Compare methods" sub="Same warehouse, different grouping" flush>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Method</th><th className="r">Stops</th><th className="r">Orders</th><th className="r">Cartons</th><th>Zones visited</th><th className="r">Walk</th></tr></thead>
            <tbody>
              {methods.map((m) => {
                const t = tasks.find((x) => x.method === m);
                if (!t) return null;
                const zones = [...new Set(t.lines.map((l) => PRODUCTS[l.code].zone))];
                return (
                  <tr key={m} className={m === method ? 'live' : ''}>
                    <td><strong>{METHOD_LABEL[m]}</strong>{m === method && <> <Chip tone="accent">Active</Chip></>}</td>
                    <td className="r num">{t.lines.length}</td>
                    <td className="r num">{taskOrders(t)}</td>
                    <td className="r num">{taskRequired(t)}</td>
                    <td>{zones.map((z) => ZONES[z].name).join(', ')}</td>
                    <td className="r num">{walk(t)} m</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </main>
  );
}
