'use client';

import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, CloudDownload, CloudUpload, Fingerprint, PlugZap, RefreshCw, ShieldCheck } from 'lucide-react';
import { Chip, Panel, Switch } from '@/components/ui';
import Banner from '@/components/ui/Banner';
import { PRODUCTS, RUNS } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { boardToErp, erpRank, inPlay, taskToErp } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { IntegrationMethod } from '@/lib/types';

const OPTIONS: {
  key: IntegrationMethod; title: string; summary: string; scores: [string, number][]; pros: string; cons: string;
  fields: [string, string][];
}[] = [
  {
    key: 'api', title: 'Vendor REST / SOAP API', summary: 'Best when the ERP vendor exposes order, stock and status endpoints.',
    scores: [['Near real-time', 5], ['Build effort', 4], ['Risk', 5], ['Vendor support', 5]],
    pros: 'Supported, secure, write-back built in.', cons: 'Not every ERP has one; may cost a licence.',
    fields: [['baseUrl', 'Base URL'], ['auth', 'Auth (OAuth client ID)'], ['schedule', 'Poll every (s)']],
  },
  {
    key: 'db', title: 'Read-only DB views + staging table', summary: 'Read orders and stock from views; write picks to a staging table the ERP imports.',
    scores: [['Near real-time', 4], ['Build effort', 4], ['Risk', 3], ['Vendor support', 3]],
    pros: 'Works with most on-prem ERPs; no ERP changes beyond views.', cons: 'Needs DBA approval; never write to ERP tables directly.',
    fields: [['host', 'Host'], ['database', 'Database'], ['views', 'Views'], ['user', 'Read-only user'], ['writeback', 'Write-back'], ['schedule', 'Poll every (s)']],
  },
  {
    key: 'file', title: 'File / EDI exchange (SFTP, CSV)', summary: 'ERP exports orders on a schedule; PickFlow drops pick-result files back.',
    scores: [['Near real-time', 2], ['Build effort', 5], ['Risk', 4], ['Vendor support', 4]],
    pros: 'Almost every ERP can do it; simple to approve.', cons: 'Batch latency (minutes); file-format drift.',
    fields: [['sftp', 'SFTP host'], ['inbox', 'Inbound folder'], ['outbox', 'Outbound folder'], ['schedule', 'Every (s)']],
  },
  {
    key: 'ipaas', title: 'Middleware / iPaaS', summary: 'Existing integration platform (e.g. a message bus) maps ERP events to PickFlow.',
    scores: [['Near real-time', 5], ['Build effort', 3], ['Risk', 4], ['Vendor support', 4]],
    pros: 'Retries, monitoring and mapping handled centrally.', cons: 'Extra platform cost if not already in place.',
    fields: [['endpoint', 'Endpoint'], ['topic', 'Topic / queue'], ['schedule', 'Fallback poll (s)']],
  },
];

const ENTITIES: [string, string][] = [
  ['Customer orders', 'Order no., customer, delivery run, required date'],
  ['Products', 'Codes, descriptions, units per carton, barcodes'],
  ['Quantities', 'Ordered cartons per line, with units for the ERP'],
  ['Warehouse locations', 'Pick faces and zones'],
  ['Stock on hand', 'Per product, refreshed every pull'],
  ['Delivery runs', 'Run, dock, departure time'],
];

export default function IntegrationScreen() {
  const erp = useStore((s) => s.erp);
  const s = useStore();
  const now = useNow(1000) ?? 0;
  const { erpPull, erpPush, setAutoSync, setIntegrationMethod, setIntegrationConfig, testConnection } = useStore.getState();
  const opt = OPTIONS.find((o) => o.key === erp.method)!;

  // Push queue preview (what the next push will send).
  let pendingPicks = 0;
  for (const t of s.tasks.filter((x) => inPlay(x, s.method)))
    for (const l of t.lines) if ((l.done ? l.picked ?? 0 : 0) !== (s.pushed[`${t.id}:${l.code}`] ?? 0)) pendingPicks++;
  const byNo = new Map(erp.orders.map((o) => [o.orderNo, o]));
  let pendingStatus = 0;
  for (const t of s.tasks.filter((x) => inPlay(x, s.method)))
    for (const no of new Set(t.lines.flatMap((l) => l.split.map((x) => x.orderNo)))) {
      const o = byNo.get(no);
      if (o && erpRank(taskToErp(t)) > erpRank(o.status)) pendingStatus++;
    }
  for (const id of s.boardOrder) {
    const b = s.board[id];
    const o = b.label.startsWith('SO-') ? byNo.get(b.label.split(' · ')[0]) : undefined;
    if (o && erpRank(boardToErp(b)) > erpRank(o.status)) pendingStatus++;
  }
  const newOrders = erp.orders.filter((o) => s.imported[o.orderNo] === undefined && o.status !== 'dispatched').length;
  const notes = erp.orders.flatMap((o) => o.notes.map((n) => ({ no: o.orderNo, n })));

  return (
    <main className="page">
      <Banner image="/images/warehouse-floor.jpg" title="ERP integration">
        <p>The ERP stays the source of truth. PickFlow pulls orders, products, locations, stock and runs, then pushes picks, status changes and discrepancies back. Every message is deduplicated.</p>
        <div className="row">
          <span className="chip"><PlugZap className="icon" style={{ width: 14 }} /> {opt.title}</span>
          <span className="chip">{erp.autoSync ? 'Auto-sync every 10 s' : 'Manual sync'}</span>
          <span className="chip">Pulled {Math.round((now - erp.lastPull) / 1000)}s ago</span>
        </div>
      </Banner>

      <div className="stack">
        <Panel title="1 · Assess the integration options" sub="The method depends on what the ERP supports and IT approves.">
          <div className="option-grid" role="radiogroup" aria-label="Integration method">
            {OPTIONS.map((o) => (
              <button key={o.key} type="button" role="radio" aria-checked={erp.method === o.key} className="option" onClick={() => setIntegrationMethod(o.key)}>
                <strong>{o.title}</strong>
                <span className="small muted">{o.summary}</span>
                <div className="score">
                  {o.scores.map(([k, v]) => (
                    <FragmentScore key={k} k={k} v={v} />
                  ))}
                </div>
                <span className="small"><strong>+</strong> {o.pros}</span>
                <span className="small"><strong>−</strong> {o.cons}</span>
              </button>
            ))}
          </div>
          <div className="callout" style={{ marginTop: 14 }}>
            <strong>Recommended order of preference</strong>
            <span className="small">Vendor API → read-only views with a staging table for write-back → middleware → file/EDI. If there’s no public API, we never write into ERP tables directly: picks go to a staging table or file that the ERP’s own import validates, so the ERP stays in control.</span>
          </div>
        </Panel>

        <div className="grid-2">
          <Panel
            title="2 · Connection"
            sub={opt.title}
            actions={<button type="button" className="btn sm" onClick={testConnection}><RefreshCw className="icon" /> Test</button>}
          >
            <div className="kv2">
              {opt.fields.map(([k, label]) => (
                <label key={k}>{label}
                  <input className="input" value={erp.config[k] ?? ''} onChange={(e) => setIntegrationConfig(k, e.target.value)} placeholder="—" />
                </label>
              ))}
            </div>
            <div className="sw-row" style={{ padding: '14px 0 0', borderBottom: 0 }}>
              <div className="grow">
                <strong>Automatic sync</strong>
                <div className="small muted">Pull and push every 10 seconds (near real-time)</div>
              </div>
              <Switch checked={erp.autoSync} onChange={() => setAutoSync(!erp.autoSync)} label="Automatic sync" />
            </div>
          </Panel>

          <Panel title="3 · Sync now" sub="Manual controls; the scheduler does the same automatically">
            <div className="flow" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
              <div>
                <ArrowDownToLine className="icon" style={{ color: 'var(--accent)' }} />
                <strong>Pull from ERP</strong>
                <span className="muted">{newOrders} new order{newOrders === 1 ? '' : 's'} waiting · {erp.resent.length} duplicate message{erp.resent.length === 1 ? '' : 's'}</span>
                <button type="button" className="btn primary sm" onClick={() => erpPull()}><CloudDownload className="icon" /> Pull now</button>
              </div>
              <div>
                <ArrowUpFromLine className="icon" style={{ color: 'var(--accent-2)' }} />
                <strong>Push to ERP</strong>
                <span className="muted">{pendingPicks} pick line{pendingPicks === 1 ? '' : 's'} · {pendingStatus} status update{pendingStatus === 1 ? '' : 's'} queued</span>
                <button type="button" className="btn sm" onClick={() => erpPush()}><CloudUpload className="icon" /> Push now</button>
              </div>
            </div>
          </Panel>
        </div>

        <div className="grid-2">
          <Panel title="What is pulled" sub="ERP → PickFlow" flush>
            {ENTITIES.map(([k, v]) => (
              <div className="sw-row" key={k}>
                <CheckCircle2 className="icon" style={{ color: 'var(--good)' }} />
                <div className="grow"><strong>{k}</strong><div className="small muted">{v}</div></div>
              </div>
            ))}
          </Panel>
          <Panel title="What is pushed back" sub="PickFlow → ERP, as picking progresses" flush>
            {[
              ['Picked quantities', 'Per order line, split by customer for run/zone picks'],
              ['Order status', 'Allocated → Picking → Picked → Checked'],
              ['Use-by dates', 'Batch dates per order line'],
              ['Shortages & substitutions', 'Added to the order as notes for the office'],
              ['Discrepancies', 'Damaged stock, out of stock, supervisor decisions'],
              ['Stock movements', 'ERP stock reduced by each picked carton, once'],
            ].map(([k, v]) => (
              <div className="sw-row" key={k}>
                <CheckCircle2 className="icon" style={{ color: 'var(--accent-2)' }} />
                <div className="grow"><strong>{k}</strong><div className="small muted">{v}</div></div>
              </div>
            ))}
          </Panel>
        </div>

        <Panel title="Duplicate guard" sub="Why duplicate orders and duplicate picks can’t happen">
          <div className="strategy">
            <div>
              <Fingerprint className="icon" style={{ color: 'var(--accent)' }} />
              <strong>Orders imported once</strong>
              <span className="small muted">Keyed by ERP order number + version. Re-sent messages are skipped; a higher version updates the task instead of creating a new one.</span>
              <span className="num"><strong>{Object.keys(s.imported).length}</strong> orders imported</span>
            </div>
            <div>
              <ShieldCheck className="icon" style={{ color: 'var(--accent)' }} />
              <strong>Every pick has a unique ID</strong>
              <span className="small muted">Each scan, pick and flag is a command with its own ID. The server remembers applied IDs, so a retry after lost Wi-Fi is ignored.</span>
              <span className="num"><strong>{s.processedOps.length}</strong> command IDs recorded</span>
            </div>
            <div>
              <RefreshCw className="icon" style={{ color: 'var(--accent)' }} />
              <strong>Idempotent push</strong>
              <span className="small muted">Picks are pushed as absolute quantities keyed by task + product. Pushing twice changes nothing; editing a line sends only the difference.</span>
              <span className="num"><strong>{Object.keys(s.pushed).length}</strong> lines tracked</span>
            </div>
          </div>
        </Panel>

        <div className="grid-2">
          <Panel title="Flags sent to the ERP" sub="Shortages, substitutions and discrepancies on orders" flush>
            {notes.length ? notes.map(({ no, n }) => (
              <div className="sw-row" key={no + n}>
                <Chip tone="bad">⚑</Chip>
                <div className="grow"><strong className="mono small">{no}</strong><div className="small">{n}</div></div>
              </div>
            )) : <p className="empty">No flags yet. Short-pick a line in the picker app.</p>}
          </Panel>
          <Panel title="Sync log" sub="Most recent first" flush>
            <div className="log-list" style={{ maxHeight: 420, overflowY: 'auto' }}>
              {[...s.syncLog].reverse().slice(0, 40).map((e) => (
                <div className="log-item" key={e.id}>
                  <span className="ts">{new Date(e.at).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                  <span>
                    <Chip tone={e.dir === 'pull' ? 'accent' : e.dir === 'push' ? 'orange' : 'info'}>{e.dir}</Chip>{' '}
                    {!e.ok && <Chip tone="bad">attention</Chip>} <strong className="small">{e.entity}</strong>
                  </span>
                  <span className="small muted">{e.text}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <p className="small muted">Products: {Object.keys(PRODUCTS).length} · Runs: {Object.keys(RUNS).length} · Locations: {s.locations.length}</p>
      </div>
    </main>
  );
}

function FragmentScore({ k, v }: { k: string; v: number }) {
  return (
    <>
      <span className="muted">{k}</span>
      <span className="meter" aria-label={`${k}: ${v} of 5`}><span style={{ width: `${v * 20}%` }} /></span>
    </>
  );
}
