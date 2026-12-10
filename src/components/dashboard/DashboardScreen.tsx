'use client';

import { Boxes, CloudDownload, PackageCheck, Tablet, Timer } from 'lucide-react';
import Link from 'next/link';
import DiscrepancyList from '@/components/supervisor/DiscrepancyList';
import KpiRow from '@/components/supervisor/KpiRow';
import PickersNow from '@/components/supervisor/PickersNow';
import RunProgress from '@/components/supervisor/RunProgress';
import TaskTable from '@/components/supervisor/TaskTable';
import TotalsPanel from '@/components/supervisor/TotalsPanel';
import DeliveriesPanel from '@/components/supervisor/DeliveriesPanel';
import { useBoardRows } from '@/components/supervisor/useBoardRows';
import { Chip, Panel, ProgressBar } from '@/components/ui';
import Banner from '@/components/ui/Banner';
import { PRODUCTS, ZONES } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { inPlay, needsUbd, ubdOk } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { ZoneCode } from '@/lib/types';

function UbdCard() {
  const tasks = useStore((s) => s.tasks);
  const method = useStore((s) => s.method);
  const customers = useStore((s) => s.customers);
  const lines = tasks.filter((t) => inPlay(t, method)).flatMap((t) => t.lines).filter((l) => needsUbd(l, customers));
  const done = lines.filter((l) => l.done && ubdOk(l, customers) && l.picked !== null).length;
  const missing = lines.filter((l) => l.done && !ubdOk(l, customers)).length;
  const flagged = Object.values(customers).filter((c) => c.ubdRequired).length;
  return (
    <Panel title="Use-by dates" sub={`${flagged} customers require UBD`}>
      <div className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="num"><strong style={{ fontSize: '1.6rem', fontFamily: 'var(--f-display)' }}>{done}</strong> / {lines.length} UBD lines captured</span>
          <Chip tone={missing ? 'bad' : 'good'}>{missing ? `${missing} missing` : 'Compliant'}</Chip>
        </div>
        <ProgressBar value={done} max={Math.max(1, lines.length)} tone="good" label="UBD lines captured" />
        <div className="row" style={{ gap: 6 }}>
          {Object.values(customers).filter((c) => c.ubdRequired).map((c) => <span key={c.name} className="chip warn">{c.name}</span>)}
        </div>
        <p className="small muted">Tasks can’t be finished until every perishable line for these customers has dated batches.</p>
      </div>
    </Panel>
  );
}

function UtilisationCard() {
  const view = useStore((s) => s.adminSite);
  const locations = useStore((s) => s.locations).filter((l) => view === 'all' || l.site === view);
  const zones = Object.keys(ZONES) as ZoneCode[];
  const slotted = new Set(Object.values(PRODUCTS).map((p) => p.location));
  return (
    <Panel title="Warehouse utilisation" sub="Pick faces in use by zone">
      <div className="hbar">
        {zones.map((z) => {
          const all = locations.filter((l) => l.zone === z && l.active);
          const used = all.filter((l) => slotted.has(l.code)).length;
          return (
            <div className="hbar-row" key={z} style={{ gridTemplateColumns: '90px minmax(0,1fr) 48px' }}>
              <span>{ZONES[z].name}</span>
              <div className="hbar-track" style={{ ['--bc' as string]: `var(${ZONES[z].color})` }}>
                <span style={{ width: `${all.length ? (used / all.length) * 100 : 0}%` }} />
              </div>
              <span className="num small" style={{ textAlign: 'right' }}>{used}/{all.length}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function ErpCard() {
  const erp = useStore((s) => s.erp);
  const imported = useStore((s) => s.imported);
  const now = useNow(1000) ?? 0;
  const waiting = erp.orders.filter((o) => imported[o.orderNo] === undefined && o.status !== 'dispatched').length;
  const canSync = useCan('integration.manage');
  const { erpPull, erpPush } = useStore.getState();
  return (
    <Panel title="ERP sync" sub={erp.autoSync ? 'Automatic · every 10 s' : 'Manual'} actions={canSync && <Link className="btn sm" href="/integration">Open</Link>}>
      <dl className="kv">
        <dt>Last pull</dt><dd className="num">{Math.max(0, Math.round((now - erp.lastPull) / 1000))}s ago</dd>
        <dt>Last push</dt><dd className="num">{Math.max(0, Math.round((now - erp.lastPush) / 1000))}s ago</dd>
        <dt>New orders waiting</dt><dd className="num">{waiting}</dd>
      </dl>
      {canSync && (
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn sm primary" onClick={() => erpPull()}><CloudDownload className="icon" /> Pull</button>
          <button type="button" className="btn sm" onClick={() => erpPush()}>Push</button>
        </div>
      )}
    </Panel>
  );
}

export default function DashboardScreen() {
  const rows = useBoardRows();
  const session = useStore((s) => s.session);
  const now = useNow(60000);
  const hour = now ? new Date(now).getHours() : 9;
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const orders = rows.reduce((a, r) => a + r.orders, 0);
  const cartons = rows.reduce((a, r) => a + r.cartons, 0);
  const picked = rows.reduce((a, r) => a + r.picked, 0);
  const live = rows.filter((r) => r.status === 'in_progress').length;
  return (
    <main className="page">
      <Banner
        image="/images/produce-shelves.jpg"
        title={`${greet}, ${session?.name.split(' ')[0]}`}
        actions={
          <>
            <Link className="btn primary" href="/picker/login"><Tablet className="icon" /> Open picker app</Link>
            <Link className="btn" href="/reports">Productivity</Link>
          </>
        }
      >
        <p>Live picking for today. Picks made on any iPad show up here within seconds, and flow back to the ERP automatically.</p>
        <div className="row">
          <span className="chip"><Boxes className="icon" style={{ width: 14 }} /> {orders} orders</span>
          <span className="chip"><PackageCheck className="icon" style={{ width: 14 }} /> {picked}/{cartons} CTN picked</span>
          <span className="chip"><Timer className="icon" style={{ width: 14 }} /> {live} tasks in progress</span>
        </div>
      </Banner>
      <KpiRow rows={rows} />
      <div className="dash">
        <TaskTable rows={rows} />
        <div className="dash-side">
          <DiscrepancyList />
          <RunProgress rows={rows} />
          <PickersNow rows={rows} />
        </div>
      </div>
      <div style={{ marginTop: 16 }} className="stack">
        <DeliveriesPanel />
        <TotalsPanel rows={rows} />
      </div>
      <div className="grid-3" style={{ marginTop: 16 }}>
        <UbdCard />
        <UtilisationCard />
        <ErpCard />
      </div>

    </main>
  );
}
