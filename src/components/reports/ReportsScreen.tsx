'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';
import { type CSSProperties } from 'react';
import { Chip, Panel, Segmented } from '@/components/ui';
import { COMPANY, METHOD_LABEL, SITES, HOURS, PERIODS, PRODUCTS, RUN_INFO, RUNS, RUN_TOTALS, ZONES, ZONE_MINUTES, ZONE_TOTALS } from '@/lib/data';
import { cph, type ErrorCosts, errorCosts, fmtMinutes, type LiveFigures, reportRows, teamBenchmark, type ReportRow } from '@/lib/logic';
import { useLiveFigures } from '@/lib/hooks';
import { type Period, useCan, useStore } from '@/lib/store';
import type { RunCode, ZoneCode } from '@/lib/types';
import { downloadXlsx, type Sheet } from '@/lib/xlsx';

const RUN_ORDERS: Record<RunCode, number> = { R1: 19, R2: 18, R3: 15, R4: 14 };
const RUN_ON_TIME: Record<RunCode, number> = { R1: 100, R2: 100, R3: 96, R4: 92 };

const PERIOD_OPTS = Object.entries(PERIODS).map(([k, v]) => [k as Period, v.label] as const);
const fmt = (n: number) => Math.round(n).toLocaleString('en-AU');

/** Round up to a 1/2/5 × 10ⁿ step. */
const niceStep = (x: number) => {
  const p = 10 ** Math.floor(Math.log10(Math.max(x, 1)));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= x) ?? 10 * p;
};

function ReportKpis({ rows, period, bench }: { rows: ReportRow[]; period: Period; bench: number }) {
  const cartons = rows.reduce((a, r) => a + r.cartons, 0);
  const minutes = rows.reduce((a, r) => a + r.activeMin, 0);
  const orders = rows.reduce((a, r) => a + r.orders, 0);
  const disc = rows.reduce((a, r) => a + r.discrepancies, 0);
  const rate = cph(cartons, minutes);
  return (
    <div className="kpi-4">
      <div className="kpi">
        <div className="k-label">Cartons picked</div>
        <div className="k-val num">{fmt(cartons)}</div>
        <div className="k-sub">{PERIODS[period].label.toLowerCase()} · all pickers</div>
      </div>
      <div className="kpi">
        <div className="k-label">Team CTN/hr</div>
        <div className="k-val num">{rate.toFixed(1)}</div>
        <div className="k-sub">
          benchmark {bench.toFixed(1)} · <span className={rate >= bench ? 'delta-up' : 'delta-down'}>{rate >= bench ? 'on target' : 'below'}</span>
        </div>
      </div>
      <div className="kpi">
        <div className="k-label">Orders picked</div>
        <div className="k-val num">{fmt(orders)}</div>
        <div className="k-sub">{fmtMinutes(minutes)} active · {(minutes / Math.max(orders, 1)).toFixed(1)} min per order</div>
      </div>
      <div className="kpi">
        <div className="k-label">Discrepancies</div>
        <div className="k-val num">{fmt(disc)}</div>
        <div className="k-sub">{((disc / Math.max(orders, 1)) * 100).toFixed(1)}% of orders</div>
      </div>
    </div>
  );
}

function PickerTable({ rows, period, bench }: { rows: ReportRow[]; period: Period; bench: number }) {
  return (
    <Panel title="By picker" sub="Sorted by cartons per hour" flush>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Picker</th>
              <th className="r">Cartons</th>
              <th className="r">Orders</th>
              <th className="r">Tasks</th>
              <th className="r">Active time</th>
              <th className="r">Avg / order</th>
              <th className="r">Avg gap</th>
              <th className="r">CTN/hr</th>
              <th>Benchmark</th>
              <th className="r">vs {PERIODS[period].prev}</th>
              <th className="r">Discrep.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td><strong>{r.name}</strong></td>
                <td className="r num">{fmt(r.cartons)}</td>
                <td className="r num">{fmt(r.orders)}</td>
                <td className="r num">{fmt(r.tasks)}</td>
                <td className="r num">{fmtMinutes(r.activeMin)}</td>
                <td className="r num">{r.avgOrderMin.toFixed(1)} min</td>
                <td className="r num">{r.gapMin.toFixed(1)} min</td>
                <td className="r num"><strong>{r.cph.toFixed(1)}</strong></td>
                <td>
                  <Chip tone={r.cph >= bench ? 'good' : 'warn'}>{r.cph >= bench ? 'On target' : 'Below'}</Chip>
                </td>
                <td className={`r num ${r.delta >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {r.delta >= 0 ? '▲' : '▼'} {Math.abs(r.delta * 100).toFixed(0)}%
                </td>
                <td className="r num">{r.discrepancies}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function CphBenchmarkChart({ rows, bench }: { rows: ReportRow[]; bench: number }) {
  const max = Math.max(60, ...rows.map((r) => r.cph)) * 1.05;
  return (
    <Panel title="CTN/hr vs benchmark" sub={`Team benchmark ${bench.toFixed(1)} CTN/hr, weighted from the zone benchmarks in Admin`}>
      <div className="bench">
        {rows.map((r) => (
          <div className="bench-row" key={r.name}>
            <span>{r.name}</span>
            <div className="bench-track" data-tip={`${r.name}: ${r.cph.toFixed(1)} CTN/hr (benchmark ${bench.toFixed(1)})`}>
              <div className={`bench-fill ${r.cph < bench ? 'below' : ''}`} style={{ width: `${(r.cph / max) * 100}%` }} />
              <div className="bench-mark" style={{ left: `${(bench / max) * 100}%` }} aria-hidden />
            </div>
            <span className="num r" style={{ textAlign: 'right' }}>{r.cph.toFixed(1)}</span>
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--accent)' }} /> On target</span>
        <span><i style={{ background: 'var(--warn)' }} /> Below benchmark</span>
        <span><i className="line" /> Benchmark ({bench.toFixed(1)})</span>
      </div>
    </Panel>
  );
}

/* Earlier figures (scaled for the period) plus what has been picked in PickFlow today. */
const hourData = (mult: number, live?: LiveFigures) => {
  const m = new Map(HOURS.map(([h, v]) => [h, Math.round(v * mult)]));
  for (const [h, v] of Object.entries(live?.hours ?? {})) m.set(h, (m.get(h) ?? 0) + v);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
};
const runCtn = (r: RunCode, mult: number, live?: LiveFigures) => Math.round(RUN_TOTALS[r] * mult) + (live?.runs[r]?.cartons ?? 0);
const runOrders = (r: RunCode, mult: number, live?: LiveFigures) => Math.round(RUN_ORDERS[r] * mult) + (live?.runs[r]?.orders ?? 0);
const zoneCtn = (z: ZoneCode, mult: number, live?: LiveFigures) => Math.round(ZONE_TOTALS[z] * mult) + (live?.zones[z]?.cartons ?? 0);
const zoneRate = (z: ZoneCode, mult: number, live?: LiveFigures) => cph(zoneCtn(z, mult, live), ZONE_MINUTES[z] * mult + (live?.zones[z]?.minutes ?? 0));

function HourColumns({ mult, live }: { mult: number; live: LiveFigures }) {
  const data = hourData(mult, live);
  const step = niceStep(Math.max(...data.map((d) => d[1])) / 2);
  const top = step * 2;
  return (
    <Panel title="Cartons by hour" sub={mult > 1 ? 'Total for the period, by hour of day' : 'Today, by hour of day · updates as lines are confirmed'}>
      <div className="cols">
        {[step, top].map((g) => (
          <div className="gl" key={g} style={{ bottom: `${(g / top) * 100}%` }} aria-hidden>
            <span className="num">{fmt(g)}</span>
          </div>
        ))}
        {data.map(([h, v]) => (
          <div className={`col ${live.hours[h] ? 'live' : ''}`} key={h} data-tip={`${h}:00–${h}:59 · ${fmt(v)} CTN${live.hours[h] ? ` (${live.hours[h]} picked in PickFlow)` : ''}`}>
            <span style={{ height: `${(v / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="col-labels" aria-hidden>
        {data.map(([h]) => (
          <span key={h}>{h}</span>
        ))}
      </div>
    </Panel>
  );
}

function RunPanel({ mult, live }: { mult: number; live: LiveFigures }) {
  const runs = Object.keys(RUN_TOTALS) as RunCode[];
  const max = Math.max(...runs.map((r) => runCtn(r, mult, live)));
  const onTime = RUN_ON_TIME;
  return (
    <Panel title="By delivery run" sub="Cartons, orders and on-time departures">
      <div className="hbar">
        {runs.map((r) => (
          <div key={r} className="stack" style={{ gap: 4 }}>
            <div className="hbar-row" style={{ gridTemplateColumns: '110px minmax(0,1fr) 54px' }}>
              <span>{RUNS[r]}</span>
              <div className="hbar-track" style={{ '--bc': `var(${RUN_INFO[r].color})` } as CSSProperties} data-tip={`${RUNS[r]}: ${fmt(runCtn(r, mult, live))} CTN`}>
                <span style={{ width: `${(runCtn(r, mult, live) / max) * 100}%` }} />
              </div>
              <span className="num" style={{ textAlign: 'right' }}>{fmt(runCtn(r, mult, live))}</span>
            </div>
            <div className="row small muted" style={{ paddingLeft: 120, gap: 6 }}>
              <span>{fmt(runOrders(r, mult, live))} orders</span>·<span>{RUN_INFO[r].dock}</span>·
              <Chip tone={onTime[r] === 100 ? 'good' : 'warn'}>{onTime[r]}% on time</Chip>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function ZonePanel({ mult, benchmarks, live }: { mult: number; benchmarks: Record<ZoneCode, number>; live: LiveFigures }) {
  const zones = Object.keys(ZONE_TOTALS) as ZoneCode[];
  const max = Math.max(...zones.map((z) => zoneCtn(z, mult, live)));
  return (
    <Panel title="By zone" sub="Cartons, and CTN/hr against each zone’s benchmark">
      <div className="hbar">
        {zones.map((z) => {
          const rate = zoneRate(z, mult, live);
          const ok = rate >= benchmarks[z];
          return (
            <div className="hbar-row zone-row" key={z}>
              <span>{ZONES[z].name}</span>
              <div
                className="hbar-track"
                style={{ '--bc': `var(${ZONES[z].color})` } as CSSProperties}
                data-tip={`${ZONES[z].name}: ${fmt(zoneCtn(z, mult, live))} CTN · ${rate.toFixed(1)} CTN/hr (benchmark ${benchmarks[z]})`}
              >
                <span style={{ width: `${(zoneCtn(z, mult, live) / max) * 100}%` }} />
              </div>
              <span className="num" style={{ textAlign: 'right' }}>{fmt(zoneCtn(z, mult, live))}</span>
              <Chip tone={ok ? 'good' : 'warn'}>
                {rate.toFixed(0)}/{benchmarks[z]} hr
              </Chip>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const money = (n: number) => n.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });

/** What wrong picks, re-picks and late deliveries cost today, by picker. */
function ErrorsPanel({ costs }: { costs: ErrorCosts }) {
  const sum = (k: 'wrongProduct' | 'wrongBay' | 'repicks') => costs.pickers.reduce((a, r) => a + r[k], 0);
  return (
    <Panel title="Errors and delays · cost today" sub="Time lost to wrong products, wrong bays and re-picks at the labour rate, plus a penalty per late order (Settings)" flush>
      <div className="dl-states" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
        <span className="dl-state t-bad"><strong className="num">{money(costs.total)}</strong>Total cost</span>
        <span className="dl-state t-neutral"><strong className="num">{Math.round(costs.minutes)} min</strong>Picking time lost</span>
        <span className="dl-state t-warn"><strong className="num">{sum('wrongProduct')}</strong>Wrong products</span>
        <span className="dl-state t-warn"><strong className="num">{sum('wrongBay')}</strong>Wrong bays</span>
        <span className="dl-state t-warn"><strong className="num">{sum('repicks')}</strong>Re-picks</span>
        <span className="dl-state t-bad"><strong className="num">{costs.late.orders.length}</strong>Late orders · {money(costs.late.cost)}</span>
      </div>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Picker</th><th className="r">Wrong product</th><th className="r">Wrong bay</th><th className="r">Re-picks</th><th className="r">Time lost</th><th className="r">Cost</th></tr></thead>
          <tbody>
            {costs.pickers.map((r) => (
              <tr key={r.name}>
                <td><strong>{r.name}</strong></td>
                <td className="r num">{r.wrongProduct}</td>
                <td className="r num">{r.wrongBay}</td>
                <td className="r num">{r.repicks}</td>
                <td className="r num">{Math.round(r.minutes)} min</td>
                <td className="r num"><strong>{money(r.cost)}</strong></td>
              </tr>
            ))}
            {costs.late.orders.length > 0 && (
              <tr>
                <td><strong>Late deliveries</strong><div className="task-meta">{costs.late.orders.join(', ')}</div></td>
                <td colSpan={4} />
                <td className="r num"><strong>{money(costs.late.cost)}</strong></td>
              </tr>
            )}
            {!costs.pickers.length && !costs.late.orders.length && <tr><td colSpan={6} className="empty">No errors or late deliveries today.</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Every task finished in PickFlow today, as it lands: the per-task report. */
function CompletedToday({ live, bench }: { live: LiveFigures; bench: number }) {
  const users = useStore((s) => s.users);
  const rows = live.finished;
  return (
    <Panel
      title="Completed today"
      sub={rows.length ? `${rows.length} task${rows.length === 1 ? '' : 's'} finished in PickFlow · added to every figure on this page` : 'Tasks appear here the moment a picker finishes them'}
      flush
    >
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Finished</th><th>Task</th><th>Picker</th><th>Site</th><th className="r">Cartons</th><th className="r">Orders</th>
              <th className="r">Active time</th><th className="r">CTN/hr</th><th className="r">Issues</th><th>Check</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const rate = cph(t.cartons, t.activeMin);
              return (
                <tr key={t.id}>
                  <td className="num">{new Date(t.finishedAt).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td><strong>{t.title}</strong><div className="task-meta">{METHOD_LABEL[t.method]} · {RUNS[t.run]}</div></td>
                  <td>{t.picker}{users.find((u) => u.name === t.picker)?.pilot && <> <Chip tone="accent">Pilot</Chip></>}</td>
                  <td className="small">{SITES[t.site]?.short}</td>
                  <td className="r num">{t.cartons}{t.cartons < t.required && <span className="delta-down"> /{t.required}</span>}</td>
                  <td className="r num">{t.orders}</td>
                  <td className="r num">{fmtMinutes(Math.round(t.activeMin))}</td>
                  <td className={`r num ${rate >= bench ? '' : 'delta-down'}`}><strong>{rate.toFixed(1)}</strong></td>
                  <td className="r num">{t.discrepancies ? <Chip tone="bad">{t.discrepancies}</Chip> : '0'}</td>
                  <td>{t.checked ? <Chip tone="good">Checked</Chip> : <Chip tone="warn">Awaiting check</Chip>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={10} className="empty">No tasks finished in PickFlow yet today.</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function PeriodCompare({ bench, only, live }: { bench: number; only?: string[]; live: LiveFigures }) {
  const periods = Object.keys(PERIODS) as Period[];
  const byPeriod = Object.fromEntries(periods.map((p) => [p, reportRows(p, only, live)])) as Record<Period, ReportRow[]>;
  const names = byPeriod.today.map((r) => r.name);
  return (
    <Panel title="Compare pickers across periods" sub="CTN/hr and rank in each period" flush>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Picker</th>
              {periods.map((p) => (
                <th key={p} className="r">{PERIODS[p].label}</th>
              ))}
              <th className="r">Trend</th>
            </tr>
          </thead>
          <tbody>
            {names.map((n) => {
              const vals = periods.map((p) => {
                const rows = byPeriod[p];
                const i = rows.findIndex((r) => r.name === n);
                return { rate: rows[i].cph, rank: i + 1 };
              });
              const trend = vals[0].rate - vals[2].rate;
              return (
                <tr key={n}>
                  <td><strong>{n}</strong></td>
                  {vals.map((v, i) => (
                    <td key={i} className="r num">
                      <span className={v.rate >= bench ? '' : 'delta-down'}>{v.rate.toFixed(1)}</span>{' '}
                      <span className="muted small">#{v.rank}</span>
                    </td>
                  ))}
                  <td className={`r num ${trend >= 0 ? 'delta-up' : 'delta-down'}`}>
                    {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ padding: '10px 16px' }}>Trend = today’s CTN/hr minus this month’s. Red figures are below the team benchmark.</p>
    </Panel>
  );
}

const periodTotals = (p: Period, only?: string[], live?: LiveFigures) => {
  const rows = reportRows(p, only, live);
  const cartons = rows.reduce((a, r) => a + r.cartons, 0);
  const minutes = rows.reduce((a, r) => a + r.activeMin, 0);
  return {
    cartons,
    minutes,
    orders: rows.reduce((a, r) => a + r.orders, 0),
    tasks: rows.reduce((a, r) => a + r.tasks, 0),
    disc: rows.reduce((a, r) => a + r.discrepancies, 0),
    rate: cph(cartons, minutes),
  };
};
const DAYS: Record<Period, number> = { today: 1, week: 5, month: 21 };

function WarehouseTotals({ period, bench, only, live }: { period: Period; bench: number; only?: string[]; live: LiveFigures }) {
  const periods = Object.keys(PERIODS) as Period[];
  return (
    <Panel title="Warehouse totals" sub="Daily, weekly and monthly · all pickers" flush>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Period</th>
              <th className="r">Cartons</th>
              <th className="r">Avg CTN / day</th>
              <th className="r">Orders</th>
              <th className="r">Tasks</th>
              <th className="r">Active time</th>
              <th className="r">CTN/hr</th>
              <th className="r">Discrep.</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => {
              const t = periodTotals(p, only, live);
              return (
                <tr key={p} className={p === period ? 'live' : ''}>
                  <td><strong>{PERIODS[p].label}</strong></td>
                  <td className="r num">{fmt(t.cartons)}</td>
                  <td className="r num">{fmt(t.cartons / DAYS[p])}</td>
                  <td className="r num">{fmt(t.orders)}</td>
                  <td className="r num">{fmt(t.tasks)}</td>
                  <td className="r num">{fmtMinutes(t.minutes)}</td>
                  <td className={`r num ${t.rate >= bench ? '' : 'delta-down'}`}><strong>{t.rate.toFixed(1)}</strong></td>
                  <td className="r num">{fmt(t.disc)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** One unit of measure for reporting: cartons. Units only come from each product's units per carton. */
function UomPanel() {
  const tasks = useStore((s) => s.tasks);
  const picked: Record<string, number> = {};
  for (const t of tasks) for (const l of t.lines) if (l.done) picked[l.code] = (picked[l.code] ?? 0) + (l.picked ?? 0);
  const codes = Object.keys(PRODUCTS);
  return (
    <Panel title="Unit of measure" sub="Every figure is reported in cartons (CTN)" flush>
      <div className="uom-rules">
        <div><strong>1</strong><span>Pick, count and report in <b>cartons</b>. Rates are CTN per active hour.</span></div>
        <div><strong>2</strong><span>Units are derived only as CTN × the product’s <b>units per carton</b>, never typed in.</span></div>
        <div><strong>3</strong><span>Part cartons aren’t picked. Shortfalls are recorded as whole-carton discrepancies.</span></div>
      </div>
      <div className="table-wrap" style={{ maxHeight: 300 }}>
        <table className="tbl">
          <thead>
            <tr><th>Product</th><th>Code</th><th>Zone</th><th className="r">Units / CTN</th><th className="r">Picked (live)</th><th className="r">= Units</th></tr>
          </thead>
          <tbody>
            {codes.map((c) => (
              <tr key={c}>
                <td>{PRODUCTS[c].name}</td>
                <td className="mono small">{c}</td>
                <td className="small">{ZONES[PRODUCTS[c].zone].name}</td>
                <td className="r num">{PRODUCTS[c].unitsPerCarton}</td>
                <td className="r num">{picked[c] ?? 0} CTN</td>
                <td className="r num">{(picked[c] ?? 0) * PRODUCTS[c].unitsPerCarton}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Every table on the page, as Excel sheets. */
function reportSheets(period: Period, bench: number, benchmarks: Record<ZoneCode, number>, only?: string[], live?: LiveFigures, errs?: ErrorCosts): Sheet[] {
  const rows = reportRows(period, only, live);
  const mult = PERIODS[period].mult;
  const periods = Object.keys(PERIODS) as Period[];
  const byPeriod = Object.fromEntries(periods.map((p) => [p, reportRows(p, only, live)])) as Record<Period, ReportRow[]>;
  return [
    {
      name: 'By picker',
      widths: [16, 10, 9, 8, 12, 14, 12, 9, 12, 14, 12],
      rows: [
        ['Picker', 'Cartons', 'Orders', 'Tasks', 'Active min', 'Avg min / order', 'Avg gap min', 'CTN/hr', 'Benchmark', 'vs benchmark', `vs ${PERIODS[period].prev} %`, 'Discrepancies'],
        ...rows.map((r) => [r.name, r.cartons, r.orders, r.tasks, r.activeMin, +r.avgOrderMin.toFixed(1), +r.gapMin.toFixed(1), +r.cph.toFixed(1), +bench.toFixed(1), r.cph >= bench ? 'On target' : 'Below', Math.round(r.delta * 100), r.discrepancies]),
      ],
    },
    {
      name: 'Compare periods',
      widths: [16, 14, 10, 14, 10, 14, 10],
      rows: [
        ['Picker', ...periods.flatMap((p) => [`${PERIODS[p].label} CTN/hr`, 'Rank'])],
        ...byPeriod.today.map((r) => [r.name, ...periods.flatMap((p) => {
          const i = byPeriod[p].findIndex((x) => x.name === r.name);
          return [+byPeriod[p][i].cph.toFixed(1), i + 1];
        })]),
      ],
    },
    {
      name: 'Warehouse totals',
      widths: [14, 10, 14, 9, 8, 11, 9, 12],
      rows: [
        ['Period', 'Cartons', 'Avg CTN / day', 'Orders', 'Tasks', 'Active min', 'CTN/hr', 'Discrepancies'],
        ...periods.map((p) => {
          const t = periodTotals(p, only, live);
          return [PERIODS[p].label, t.cartons, Math.round(t.cartons / DAYS[p]), t.orders, t.tasks, t.minutes, +t.rate.toFixed(1), t.disc];
        }),
      ],
    },
    {
      name: 'By zone',
      widths: [14, 10, 10, 10, 12],
      rows: [
        ['Zone', 'Cartons', 'CTN/hr', 'Benchmark', 'vs benchmark'],
        ...(Object.keys(ZONE_TOTALS) as ZoneCode[]).map((z) => {
          const rate = zoneRate(z, mult, live);
          return [ZONES[z].name, zoneCtn(z, mult, live), +rate.toFixed(1), benchmarks[z], rate >= benchmarks[z] ? 'On target' : 'Below'];
        }),
      ],
    },
    {
      name: 'By delivery run',
      widths: [16, 10, 10, 10, 12],
      rows: [
        ['Run', 'Dock', 'Cartons', 'Orders', 'On time %'],
        ...(Object.keys(RUN_TOTALS) as RunCode[]).map((r) => [RUNS[r], RUN_INFO[r].dock, runCtn(r, mult, live), runOrders(r, mult, live), RUN_ON_TIME[r]]),
      ],
    },
    {
      name: 'By time of day',
      widths: [12, 10],
      rows: [['Hour', 'Cartons'], ...hourData(mult, live).map(([h, v]) => [`${h}:00`, v])],
    },
    {
      name: 'Completed today',
      widths: [10, 34, 14, 10, 9, 8, 11, 8, 8, 14],
      rows: [
        ['Finished', 'Task', 'Picker', 'Site', 'Cartons', 'Orders', 'Active min', 'CTN/hr', 'Issues', 'Status'],
        ...(live?.finished ?? []).map((t) => [
          new Date(t.finishedAt).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }), t.title, t.picker, SITES[t.site]?.name ?? t.site,
          t.cartons, t.orders, Math.round(t.activeMin), +cph(t.cartons, t.activeMin).toFixed(1), t.discrepancies, t.checked ? 'Checked' : 'Awaiting check',
        ]),
      ],
    },
    {
      name: 'Errors and cost',
      widths: [16, 14, 10, 10, 12, 12],
      rows: [
        ['Picker', 'Wrong product', 'Wrong bay', 'Re-picks', 'Minutes lost', 'Cost $'],
        ...(errs?.pickers ?? []).map((r) => [r.name, r.wrongProduct, r.wrongBay, r.repicks, Math.round(r.minutes), Math.round(r.cost)]),
        ['Late deliveries', (errs?.late.orders ?? []).join(' '), '', '', '', Math.round(errs?.late.cost ?? 0)],
        ['Total', '', '', '', Math.round(errs?.minutes ?? 0), Math.round(errs?.total ?? 0)],
      ],
    },
    {
      name: 'Unit of measure',
      widths: [28, 10, 12, 12],
      rows: [['Product', 'Code', 'Zone', 'Units / CTN'], ...Object.entries(PRODUCTS).map(([c, p]) => [p.name, c, ZONES[p.zone].name, p.unitsPerCarton])],
    },
  ];
}

export default function ReportsScreen() {
  const period = useStore((s) => s.period);
  const setPeriod = useStore((s) => s.setPeriod);
  const showToast = useStore((s) => s.showToast);
  const benchmarks = useStore((s) => s.benchmarks);
  const bench = teamBenchmark(benchmarks);
  const canExport = useCan('reports.export');
  const users = useStore((s) => s.users);
  const site = useStore((s) => s.adminSite);
  // A site view reports on the pickers based there (home site).
  const only = site === 'all' ? undefined : users.filter((u) => u.homeSite === site).map((u) => u.name);
  const live = useLiveFigures(site);
  const events = useStore((s) => s.events);
  const erpOrders = useStore((s) => s.erp.orders);
  const costSettings = useStore((s) => s.costs);
  const errCosts = errorCosts(events, erpOrders.filter((o) => site === 'all' || o.site === site), costSettings, Date.now(), only);
  const rows = reportRows(period, only, live);
  const mult = PERIODS[period].mult;
  const stamp = new Date().toISOString().slice(0, 10);
  const exportExcel = () => {
    downloadXlsx(`pickflow-productivity-${period}-${stamp}.xlsx`, reportSheets(period, bench, benchmarks, only, live, errCosts));
    showToast('Excel report downloaded · one sheet per table');
  };
  const exportPdf = () => {
    showToast('Choose “Save as PDF” as the printer');
    setTimeout(() => window.print(), 300);
  };

  return (
    <main className="page">
      <div className="print-only print-head">
        <strong>{COMPANY} · Picker productivity</strong>
        <span>{PERIODS[period].label} · team benchmark {bench.toFixed(1)} CTN/hr · printed {new Date().toLocaleString('en-AU')}</span>
      </div>
      <div className="page-head no-print">
        <div>
          <p className="lede">Cartons per active hour, against the benchmark{site === 'all' ? ', all sites' : ` · pickers based at ${SITES[site].name}`}.</p>
        </div>
        <div className="row">
          <Segmented options={PERIOD_OPTS} value={period} onChange={setPeriod} label="Period" />
          <span className="row" data-tip={canExport ? undefined : 'Exports need the “Export Excel / PDF” permission'}>
            <button type="button" className="btn" disabled={!canExport} onClick={exportExcel}><FileSpreadsheet className="icon" /> Export Excel</button>
            <button type="button" className="btn" disabled={!canExport} onClick={exportPdf}><FileText className="icon" /> Export PDF</button>
          </span>
        </div>
      </div>

      <ReportKpis rows={rows} period={period} bench={bench} />
      <div className="stack">
        <CompletedToday live={live} bench={bench} />
        <ErrorsPanel costs={errCosts} />
        <PickerTable rows={rows} period={period} bench={bench} />
        <PeriodCompare bench={bench} only={only} live={live} />
        <WarehouseTotals period={period} bench={bench} only={only} live={live} />
        <div className="grid-2">
          <CphBenchmarkChart rows={rows} bench={bench} />
          <HourColumns mult={mult} live={live} />
        </div>
        <div className="grid-2">
          <ZonePanel mult={mult} benchmarks={benchmarks} live={live} />
          <RunPanel mult={mult} live={live} />
        </div>
        <UomPanel />
        <div className="callout">
          <h3>How time is measured</h3>
          <ul>
            <li>The clock starts when a picker taps <strong>Start</strong> on a task and stops at <strong>Finish</strong>.</li>
            <li>Paused time and time between tasks are excluded, so CTN/hr = cartons ÷ active hours.</li>
            <li>Avg gap is the average time between finishing one task and starting the next. Avg / order = active minutes ÷ orders.</li>
            <li>Everything is counted in cartons (CTN). Units are only used when sending quantities to the ERP, using each product’s units per carton (see Unit of measure).</li>
            <li>The team benchmark is weighted from the zone benchmarks set in Admin, by where the cartons were picked.</li>
            <li>Each pick is an audit event with a timestamp, so every figure can be traced back to the scans.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
