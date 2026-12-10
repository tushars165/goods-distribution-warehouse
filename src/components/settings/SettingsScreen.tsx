'use client';

import { type FormEvent, useState } from 'react';
import { Chip, Panel, Switch, ZoneChip } from '@/components/ui';
import { DEFAULT_SITE, PRODUCTS, SITES, ZONES, ZONE_TEMPS } from '@/lib/data';
import { productNeedsUbd, teamBenchmark } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { SiteCode, ZoneCode } from '@/lib/types';

function Benchmarks() {
  const benchmarks = useStore((s) => s.benchmarks);
  const setBenchmark = useStore((s) => s.setBenchmark);
  return (
    <Panel title="Zone benchmarks" sub={`Target cartons per active hour · team benchmark ${teamBenchmark(benchmarks).toFixed(1)}`}>
      <div className="bench-inputs">
        {(Object.keys(benchmarks) as ZoneCode[]).map((z) => (
          <label key={z}>
            <ZoneChip zone={z} />
            <span className="row" style={{ flexWrap: 'nowrap' }}>
              <input className="input num" type="number" min={0} inputMode="numeric" value={benchmarks[z]} onChange={(e) => setBenchmark(z, Number(e.target.value))} aria-label={`${ZONES[z].name} benchmark`} />
              <span className="small muted">CTN/hr</span>
            </span>
          </label>
        ))}
      </div>
    </Panel>
  );
}

function Locations() {
  const all = useStore((s) => s.locations);
  const adminSite = useStore((s) => s.adminSite);
  const [pickedSite, setPickedSite] = useState<SiteCode>(DEFAULT_SITE);
  const site = adminSite === 'all' ? pickedSite : adminSite;
  const locations = all.filter((l) => l.site === site);
  const { addLocation, toggleLocation } = useStore.getState();
  const [code, setCode] = useState('');
  const [zone, setZone] = useState<ZoneCode>('FZ');
  const slotted = Object.fromEntries(Object.values(PRODUCTS).map((p) => [p.location, p.name]));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (addLocation(code, zone, site)) setCode('');
  };
  return (
    <Panel
      title={`Warehouse locations · ${SITES[site].name}`}
      sub="Pick faces by zone · the walk sequence follows location order"
      actions={
        adminSite === 'all' && (
          <select className="input" value={site} onChange={(e) => setPickedSite(e.target.value as SiteCode)} aria-label="Site">
            {(Object.keys(SITES) as SiteCode[]).map((k) => <option key={k} value={k}>{SITES[k].name}</option>)}
          </select>
        )
      }
      flush
    >
      <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <table className="tbl">
          <thead><tr><th>Location</th><th>Zone</th><th>Temp.</th><th>Product</th><th>Active</th></tr></thead>
          <tbody>
            {[...locations].sort((a, b) => a.code.localeCompare(b.code)).map((l) => (
              <tr key={l.code} className={l.active ? '' : 'inactive'}>
                <td className="mono">{l.code}</td>
                <td><ZoneChip zone={l.zone} /></td>
                <td className="small muted">{ZONE_TEMPS[l.zone]}</td>
                <td className="small">{slotted[l.code] ?? <span className="muted">Empty</span>}</td>
                <td><Switch checked={l.active} onChange={() => toggleLocation(l.code, site)} label={`${l.code} active`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="form-row" onSubmit={submit}>
        <input className="input mono" placeholder="FZ-04-A1" value={code} onChange={(e) => setCode(e.target.value)} aria-label="New location code" />
        <select className="input" value={zone} onChange={(e) => setZone(e.target.value as ZoneCode)} aria-label="Zone">
          {(Object.keys(ZONES) as ZoneCode[]).map((z) => <option key={z} value={z}>{ZONES[z].name}</option>)}
        </select>
        <button type="submit" className="btn primary" disabled={!code.trim()}>Add location</button>
      </form>
    </Panel>
  );
}

function Uom() {
  useStore((s) => s.ubd.products); // re-render when product rules change
  return (
    <Panel title="Units of measure" sub="Pickers count cartons (CTN). The ERP receives units = CTN × units per carton." flush>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Code</th><th>Product</th><th className="r">Units/CTN</th><th>Barcode</th><th>UBD</th></tr></thead>
          <tbody>
            {Object.entries(PRODUCTS).map(([code, p]) => (
              <tr key={code}>
                <td className="mono">{code}</td>
                <td>{p.name}</td>
                <td className="r num">{p.unitsPerCarton}</td>
                <td className="mono small">{p.barcode}</td>
                <td>{productNeedsUbd(code) ? <Chip tone="warn">Needs UBD</Chip> : <span className="muted">–</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

const OVERRIDE = [
  ['erp', 'Follow ERP'],
  ['on', 'Always require'],
  ['off', 'Never require'],
] as const;

/** Use-by date rules: a warehouse switch, then per-customer and per-product rules on top of the ERP. */
function UbdSettingsPanel() {
  const ubd = useStore((s) => s.ubd);
  const erpCustomers = useStore((s) => s.erp.customers);
  const customers = useStore((s) => s.customers);
  const { setUbdEnabled, setCustomerUbd, setProductUbd } = useStore.getState();
  const required = Object.values(customers).filter((c) => c.ubdRequired).length;
  const products = Object.entries(PRODUCTS);
  const perishable = products.filter(([c]) => productNeedsUbd(c)).length;

  return (
    <Panel
      title="Use-by dates"
      sub={ubd.enabled ? `On · ${required} customers and ${perishable} products need use-by dates` : 'Off for the whole warehouse'}
      className="ubd-settings"
    >
      <div className="ubd-master">
        <div className="grow">
          <strong>Require use-by dates</strong>
          <p className="small muted">
            A line needs dated batches when this is on, the product needs use-by dates, and a customer on the line requires them. Pickers can&apos;t finish a task until they&apos;re entered.
          </p>
        </div>
        <Switch checked={ubd.enabled} onChange={() => setUbdEnabled(!ubd.enabled)} label="Require use-by dates" />
      </div>

      <div className={`ubd-cols ${ubd.enabled ? '' : 'off'}`} aria-disabled={!ubd.enabled}>
        <section>
          <h3 className="pk-h">Customers</h3>
          <p className="small muted">The ERP flag is the default. Override it here for PickFlow only.</p>
          <div className="ubd-list">
            {Object.entries(erpCustomers).map(([code, c]) => {
              const o = ubd.customers[code];
              const v = o === undefined ? 'erp' : o ? 'on' : 'off';
              return (
                <div className="ubd-row" key={code}>
                  <div className="grow">
                    <strong>{c.name}</strong>
                    <div className="small muted">ERP: {c.ubdRequired ? 'required' : 'not required'}</div>
                  </div>
                  <select
                    className="input"
                    value={v}
                    disabled={!ubd.enabled}
                    onChange={(e) => setCustomerUbd(code, e.target.value === 'erp' ? null : e.target.value === 'on')}
                    aria-label={`Use-by dates for ${c.name}`}
                  >
                    {OVERRIDE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  {customers[code]?.ubdRequired ? <Chip tone="warn">Required</Chip> : <Chip>Not required</Chip>}
                </div>
              );
            })}
          </div>
        </section>
        <section>
          <h3 className="pk-h">Products</h3>
          <p className="small muted">Perishable products need use-by dates by default. Switch any product on or off.</p>
          <div className="ubd-list">
            {products.map(([code, p]) => {
              const over = ubd.products[code] !== undefined;
              return (
                <div className="ubd-row" key={code}>
                  <div className="grow">
                    <strong>{p.name}</strong>
                    <div className="small muted">
                      <span className="mono">{code}</span> · {ZONES[p.zone].name} · default {p.ubd ? 'perishable' : 'not perishable'}
                    </div>
                  </div>
                  {over && (
                    <button type="button" className="btn sm ghost" disabled={!ubd.enabled} onClick={() => setProductUbd(code, null)}>
                      Reset
                    </button>
                  )}
                  <Switch
                    checked={productNeedsUbd(code)}
                    onChange={() => ubd.enabled && setProductUbd(code, !productNeedsUbd(code))}
                    label={`${p.name} needs use-by dates`}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Panel>
  );
}

/** Prices for picking errors and late deliveries, and whether the bay label must be scanned. */
function Costs() {
  const costs = useStore((s) => s.costs);
  const setCosts = useStore((s) => s.setCosts);
  const num = (k: 'labourPerHour' | 'wrongProductMin' | 'wrongBayMin' | 'repickMin' | 'latePenalty', label: string, unit: string) => (
    <label className="cost-field">
      <span>{label}</span>
      <span className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="input num" type="number" min={0} value={costs[k]} onChange={(e) => setCosts({ [k]: Math.max(0, Number(e.target.value) || 0) })} aria-label={label} />
        <span className="small muted">{unit}</span>
      </span>
    </label>
  );
  return (
    <Panel title="Error and delay costs" sub="Used to price wrong picks, re-picks and late deliveries in reports">
      <div className="stack">
        <div className="ubd-master">
          <div className="grow">
            <strong>Bay label scan required</strong>
            <p className="small muted">On: a picker must scan the bay label before confirming a line. Off: scanning is optional and “I’m here” is allowed.</p>
          </div>
          <Switch checked={costs.bayScan === 'required'} onChange={() => setCosts({ bayScan: costs.bayScan === 'required' ? 'optional' : 'required' })} label="Bay label scan required" />
        </div>
        <div className="cost-grid">
          {num('labourPerHour', 'Picker labour', '$ / hour')}
          {num('wrongProductMin', 'Wrong product scanned', 'min lost')}
          {num('wrongBayMin', 'Wrong bay', 'min lost')}
          {num('repickMin', 'Task sent back for re-pick', 'min lost')}
          {num('latePenalty', 'Late delivery', '$ per order')}
        </div>
        <p className="small muted">
          A wrong product costs {((costs.wrongProductMin / 60) * costs.labourPerHour).toFixed(2)} dollars, a wrong bay {((costs.wrongBayMin / 60) * costs.labourPerHour).toFixed(2)}, a re-pick {((costs.repickMin / 60) * costs.labourPerHour).toFixed(2)}, and each late order {costs.latePenalty}.
        </p>
      </div>
    </Panel>
  );
}

export default function SettingsScreen() {
  return (
    <main className="page">
      <div className="stack">
        <UbdSettingsPanel />
        <Costs />
        <div className="cols-2">
          <div>
            <Benchmarks />
            <Uom />
          </div>
          <div>
            <Locations />
          </div>
        </div>
      </div>
    </main>
  );
}
