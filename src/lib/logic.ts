import { CORRIDOR_Y, CUSTOMERS, DOCK, PERIODS, PRODUCTS, REPORT_BASE, RUN_DRIVE, RUN_INFO, RUNS, ZONE_LAYOUT, ZONE_TOTALS, ZONES } from './data';
import type { BoardStatus, BoardTask, CostSettings, Customer, ErpOrder, UbdSettings, ErpStatus, PickEvent, PickLine, PickMethod, PickTask, RunCode, SiteCode, Split, UbdBatch, ZoneCode } from './types';

type Customers = Record<string, Customer>;

/* ---------- use-by date rules ---------- */

/** Per-product overrides from Settings. The store keeps this in step with its `ubd.products`. */
let productUbd: Record<string, boolean> = {};
export const setProductUbdOverrides = (m: Record<string, boolean>) => {
  productUbd = m;
};
/** Whether a product needs a use-by date: the Settings override, else its perishable flag. */
export const productNeedsUbd = (code: string) => productUbd[code] ?? PRODUCTS[code]?.ubd ?? false;

/**
 * PickFlow's working customer list: the ERP's customers with the Settings rules applied.
 * Master switch off → nobody requires use-by dates; otherwise a customer override wins over the ERP flag.
 */
export const effectiveCustomers = (erp: Customers, ubd: UbdSettings): Customers =>
  Object.fromEntries(
    Object.entries(erp).map(([code, c]) => [code, { ...c, ubdRequired: ubd.enabled && (ubd.customers[code] ?? c.ubdRequired) }]),
  );

/** UBD is required when the product needs it AND any customer on the line requires it (both after Settings). */
export const needsUbd = (l: PickLine, customers: Customers = CUSTOMERS) =>
  productNeedsUbd(l.code) && l.split.some((s) => customers[s.customer]?.ubdRequired);

export const ubdSum = (l: PickLine) => l.ubd.reduce((a, b) => a + (Number(b.qty) || 0), 0);

/** Cartons the UBD batches must cover: the picked quantity once confirmed, otherwise the stepper value. */
export const ubdTarget = (l: PickLine) => (l.done ? l.picked ?? 0 : l.qty);

/** A line's UBD is complete when every picked carton is covered by dated batches. Lines picked at 0 need none. */
export const ubdOk = (l: PickLine, customers: Customers = CUSTOMERS) =>
  !needsUbd(l, customers) ||
  !l.done ||
  l.picked === 0 ||
  (ubdSum(l) === l.picked && l.ubd.every((b) => !!b.date));

export const elapsed = (t: PickTask, now = Date.now()) =>
  t.elapsed + (t.status === 'active' ? now - t.activeSince : 0);

export const taskPicked = (t: PickTask) => t.lines.reduce((a, l) => a + (l.done ? l.picked ?? 0 : 0), 0);
export const taskRequired = (t: PickTask) => t.lines.reduce((a, l) => a + l.req, 0);
export const linesDone = (t: PickTask) => t.lines.filter((l) => l.done).length;
export const taskNeedsUbd = (t: PickTask, customers: Customers = CUSTOMERS) =>
  t.lines.some((l) => needsUbd(l, customers));

/** A line with an issue the supervisor needs to look at. */
export const lineHasIssue = (l: PickLine) => l.flags.length > 0 || (l.done && (l.picked ?? 0) < l.req);

/** Reasons the Finish button is disabled. Empty array = can finish. */
export const finishBlockers = (t: PickTask, customers: Customers = CUSTOMERS): string[] => {
  const out: string[] = [];
  const open = t.lines.length - linesDone(t);
  if (open) out.push(`${open} line${open > 1 ? 's' : ''} still to pick`);
  const miss = t.lines.filter((l) => !ubdOk(l, customers)).length;
  if (miss) out.push(`${miss} line${miss > 1 ? 's' : ''} missing use-by dates`);
  return out;
};

/** Index of the next unfinished line after `from`, wrapping around. -1 when all are done. */
export const nextOpenLine = (t: PickTask, from = t.idx) => {
  const n = t.lines.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!t.lines[i].done) return i;
  }
  return -1;
};

/** Map a live picker task onto the supervisor board status. */
export const boardStatus = (t: PickTask): BoardStatus =>
  t.status === 'assigned'
    ? 'waiting'
    : t.status === 'active'
      ? 'in_progress'
      : t.status === 'paused'
        ? 'paused'
        : t.checked
          ? 'completed'
          : t.lines.some((l) => l.flags.length || (l.picked ?? 0) < l.req)
            ? 'discrepancy'
            : 'awaiting_check';

/** Number of distinct customer orders in a task. */
export const taskOrders = (t: PickTask) => new Set(t.lines.flatMap((l) => l.split.map((s) => s.orderNo))).size;

/**
 * Team benchmark derived from the admin's zone benchmarks, weighted by where today's cartons came from:
 * total cartons ÷ the hours they would take if every zone ran exactly at its benchmark.
 */
export const teamBenchmark = (benchmarks: Record<ZoneCode, number>, zoneTotals: Record<ZoneCode, number> = ZONE_TOTALS) => {
  const zones = Object.keys(zoneTotals) as ZoneCode[];
  const cartons = zones.reduce((a, z) => a + zoneTotals[z], 0);
  const hours = zones.reduce((a, z) => a + (benchmarks[z] > 0 ? zoneTotals[z] / benchmarks[z] : 0), 0);
  return hours > 0 ? cartons / hours : 0;
};

/** Cartons per hour = cartons ÷ active hours (pauses excluded). */
export const cph = (cartons: number, activeMinutes: number) =>
  activeMinutes > 0 ? cartons / (activeMinutes / 60) : 0;

export const fmtDuration = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const x = s % 60;
  return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(x).padStart(2, '0');
};

export const fmtMinutes = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

export const initials = (n: string) =>
  n
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export interface ReportRow {
  name: string;
  cartons: number;
  orders: number;
  tasks: number;
  activeMin: number;
  gapMin: number;
  discrepancies: number;
  delta: number;
  cph: number;
  avgOrderMin: number; // average active minutes per order
}

/** Per-picker report rows for a period. Week/month scale today's figures with a small per-picker variation. */
export const reportRows = (period: keyof typeof PERIODS, only?: string[], live?: LiveFigures): ReportRow[] => {
  const { mult } = PERIODS[period];
  const base = REPORT_BASE.map(([name, cartons, orders, tasks, activeMin, gapMin, discrepancies, delta], i) => {
    const j = mult > 1 ? 1 + (((i * 7) % 5) - 2) * 0.012 : 1;
    return {
      name,
      cartons: Math.round(cartons * mult * j),
      orders: Math.round(orders * mult * j),
      tasks: Math.round(tasks * mult * j),
      activeMin: Math.round(activeMin * mult),
      gapMin,
      discrepancies: Math.round(discrepancies * mult),
      delta,
    };
  });
  // Work finished in PickFlow today is added on top of the earlier figures (it falls in every period).
  const extra = Object.keys(live?.pickers ?? {}).filter((n) => !base.some((b) => b.name === n));
  const rows = [...base, ...extra.map((name) => ({ name, cartons: 0, orders: 0, tasks: 0, activeMin: 0, gapMin: 0, discrepancies: 0, delta: 0 }))];
  return rows
    .filter((r) => !only || only.includes(r.name))
    .map((r) => {
      const l = live?.pickers[r.name];
      const c = r.cartons + (l?.cartons ?? 0);
      const a = r.activeMin + Math.round(l?.activeMin ?? 0);
      const o = r.orders + (l?.orders ?? 0);
      return {
        ...r,
        cartons: c,
        orders: o,
        tasks: r.tasks + (l?.tasks ?? 0),
        activeMin: a,
        discrepancies: r.discrepancies + (l?.discrepancies ?? 0),
        cph: cph(c, a),
        avgOrderMin: a / Math.max(1, o),
      };
    })
    .filter((r) => r.cartons > 0 || r.tasks > 0)
    .sort((a, b) => b.cph - a.cph);
};

/* ---------- live figures from PickFlow itself ---------- */

export interface FinishedTask {
  id: string;
  title: string;
  picker: string;
  site: SiteCode;
  method: PickMethod;
  run: RunCode;
  cartons: number;
  required: number;
  orders: number;
  activeMin: number;
  discrepancies: number;
  finishedAt: number;
  checked: boolean;
}
export interface LiveFigures {
  pickers: Record<string, { cartons: number; orders: number; tasks: number; activeMin: number; discrepancies: number }>;
  zones: Partial<Record<ZoneCode, { cartons: number; minutes: number }>>;
  runs: Partial<Record<RunCode, { cartons: number; orders: number }>>;
  hours: Record<string, number>; // "HH" → cartons confirmed in that hour
  finished: FinishedTask[]; // newest first
}

/**
 * Today's figures from the tasks and pick events in PickFlow: cartons as lines are confirmed,
 * tasks and orders as tasks finish, active time from the task timers (pauses excluded).
 */
export function liveFigures(tasks: PickTask[], events: PickEvent[], now: number): LiveFigures {
  const today = isoDatePlus(0, new Date(now));
  const isToday = (ms: number) => ms > 0 && isoDatePlus(0, new Date(ms)) === today;
  const out: LiveFigures = { pickers: {}, zones: {}, runs: {}, hours: {}, finished: [] };
  const ids = new Set<string>();
  for (const t of tasks) {
    if (!isToday(t.startedAt) && !isToday(t.finishedAt)) continue;
    ids.add(t.id);
    const who = t.assignee || 'Unassigned';
    const p = (out.pickers[who] ??= { cartons: 0, orders: 0, tasks: 0, activeMin: 0, discrepancies: 0 });
    const ctn = taskPicked(t);
    const mins = elapsed(t, now) / 60000;
    const issues = t.lines.filter(lineHasIssue).length;
    p.cartons += ctn;
    p.activeMin += mins;
    const run = (out.runs[t.run] ??= { cartons: 0, orders: 0 });
    run.cartons += ctn;
    for (const l of t.lines) {
      if (!l.done) continue;
      const z = PRODUCTS[l.code].zone;
      const zz = (out.zones[z] ??= { cartons: 0, minutes: 0 });
      zz.cartons += l.picked ?? 0;
      zz.minutes += ctn ? (mins * (l.picked ?? 0)) / ctn : 0;
    }
    if (t.status === 'done' && isToday(t.finishedAt)) {
      p.tasks += 1;
      p.orders += taskOrders(t);
      p.discrepancies += issues;
      run.orders += taskOrders(t);
      out.finished.push({
        id: t.id, title: t.title, picker: who, site: t.site, method: t.method, run: t.run, cartons: ctn, required: taskRequired(t),
        orders: taskOrders(t), activeMin: mins, discrepancies: issues, finishedAt: t.finishedAt, checked: t.checked,
      });
    }
  }
  for (const e of events) {
    const d = e.detail as { task?: string; qty?: number } | null;
    if (e.type !== 'pick' || !d?.task || !ids.has(d.task) || !isToday(e.at)) continue;
    const h = String(new Date(e.at).getHours()).padStart(2, '0');
    out.hours[h] = (out.hours[h] ?? 0) + (d.qty ?? 0);
  }
  out.finished.sort((a, b) => b.finishedAt - a.finishedAt);
  return out;
}

/** Today + `days` as yyyy-mm-dd (local time). */
export const isoDatePlus = (days: number, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/* ---------- shifts ---------- */

/** Local YYYY-MM-DD for a date. */
export const isoDay = (d: Date | number) => isoDatePlus(0, new Date(d));
/** Monday (local) of the week containing `d`. */
export const mondayOf = (d: Date | number) => {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const addDays = (d: Date | number, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
/** Epoch ms of "HH:MM" on a YYYY-MM-DD date. */
export const atTime = (date: string, hhmm: string) => {
  const [y, m, dd] = date.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, dd, h, mi).getTime();
};
export const shiftHours = (start: string, end: string) => {
  const [a, b] = [start, end].map((t) => t.split(':').map(Number)).map(([h, m]) => h * 60 + m);
  return (b - a) / 60;
};
/** Minutes late a clock-in was against a shift start (0 when on time, 5 min grace). */
export const minutesLate = (clockIn: number, date: string, start: string) => {
  const late = Math.round((clockIn - atTime(date, start)) / 60000);
  return late > 5 ? late : 0;
};

/* ---------- audit trail ---------- */

const d = (e: PickEvent) => (e.detail ?? {}) as Record<string, string | number | boolean | undefined>;
const prod = (code: unknown) => (typeof code === 'string' && PRODUCTS[code] ? PRODUCTS[code].name : String(code ?? ''));

export const EVENT_LABEL: Record<PickEvent['type'], string> = {
  login: 'Signed in',
  task_start: 'Task started',
  task_pause: 'Task paused',
  task_resume: 'Task resumed',
  task_finish: 'Task finished',
  scan_ok: 'Barcode matched',
  scan_mismatch: 'Wrong product scanned',
  pick: 'Line picked',
  flag: 'Issue flagged',
  ubd_entry: 'Use-by date entered',
  ubd_scan: 'Use-by label scanned',
  task_checked: 'Task checked',
  reassign: 'Task reassigned',
  priority: 'Priority changed',
  discrepancy_resolved: 'Discrepancy resolved',
  setting: 'Setting changed',
  erp_sync: 'ERP sync',
  clock_in: 'Clocked in',
  clock_out: 'Clocked out',
  shift_change: 'Roster changed',
  bay_ok: 'Arrived at bay',
  bay_mismatch: 'Wrong bay',
  task_returned: 'Sent back for re-pick',
  task_loaded: 'Loaded on truck',
  signed: 'Signed',
  order_delivered: 'Order delivered',
  order_rescheduled: 'Order moved to another run',
  customer_notified: 'Customer notified',
};

/** One-line human description of an audit event. */
export const describeEvent = (e: PickEvent): string => {
  const x = d(e);
  switch (e.type) {
    case 'login':
      return `iPad ${x.device ?? ''}`.trim();
    case 'pick':
      return `${prod(x.code)}: ${x.qty} of ${x.req} CTN${x.manual ? ' · manual confirm' : ' · scanned'}`;
    case 'scan_ok':
      return `${prod(x.code)} · ${x.barcode ?? ''}`;
    case 'scan_mismatch':
      return `Expected ${prod(x.expected)}, got ${prod(x.got)}`;
    case 'flag':
      return `${prod(x.code)}: ${x.reason}`;
    case 'bay_ok':
      return `${prod(x.code)} · ${x.bay}${x.manual ? ' · confirmed without scanning' : ''}`;
    case 'bay_mismatch':
      return `Scanned ${x.got}, expected ${x.bay} for ${prod(x.code)}`;
    case 'ubd_entry':
    case 'ubd_scan':
      return `${prod(x.code)}: ${x.date}${x.qty ? ` · ${x.qty} CTN` : ''}`;
    default:
      return String(x.text ?? x.task ?? '');
  }
};

/* ---------- task locks (leases) ---------- */

export const LEASE_MS = 10 * 60_000;

/** Why a device may not change a task right now, or null if it may. */
export const leaseBlock = (t: PickTask, device: string, who: string, now: number): string | null => {
  if (t.assignee && t.assignee !== who) return `This task is allocated to ${t.assignee}.`;
  if (t.lease && t.lease.device !== device && t.lease.expiresAt > now)
    return `Already open on ${t.lease.device} (${t.lease.picker}). One task, one iPad.`;
  return null;
};

/* ---------- ERP status mapping ---------- */

export const ERP_STATUS_ORDER: ErpStatus[] = ['new', 'allocated', 'picking', 'picked', 'checked', 'dispatched', 'delivered'];
export const ERP_STATUS_LABEL: Record<ErpStatus, string> = {
  new: 'New', allocated: 'Allocated', picking: 'Picking', picked: 'Picked', checked: 'Checked', dispatched: 'Dispatched', delivered: 'Delivered',
};
export const erpRank = (s: ErpStatus) => ERP_STATUS_ORDER.indexOf(s);

export const taskToErp = (t: PickTask): ErpStatus =>
  t.status === 'assigned' ? 'allocated' : t.status === 'done' ? (t.loadedAt ? 'dispatched' : t.checked ? 'checked' : 'picked') : 'picking';

export const boardToErp = (b: BoardTask): ErpStatus =>
  b.status === 'waiting' ? 'allocated'
  : b.status === 'in_progress' || b.status === 'paused' ? 'picking'
  : b.status === 'completed' ? 'checked' : 'picked';

/** How many of a line's picked cartons go to each customer split (fills splits in order). */
export const splitPicked = (l: PickLine): number[] => {
  let left = l.picked ?? 0;
  return l.split.map((s) => {
    const n = Math.min(s.qty, left);
    left -= n;
    return n;
  });
};

/** Share a line's UBD batches across its splits, carton by carton. */
export const splitUbd = (batches: UbdBatch[], shares: number[]): UbdBatch[][] => {
  const pool = batches.map((b) => ({ ...b, qty: Number(b.qty) || 0 }));
  return shares.map((need) => {
    const out: UbdBatch[] = [];
    for (const b of pool) {
      if (need <= 0) break;
      const n = Math.min(need, b.qty);
      if (n > 0) {
        out.push({ date: b.date, qty: n });
        b.qty -= n;
        need -= n;
      }
    }
    return out;
  });
};

/* ---------- warehouse map ---------- */

/** Position of a location code like "FZ-02-B1" on the floor plan. */
export const locationXY = (code: string) => {
  const [zone, aisle, bay] = code.split('-');
  const z = ZONE_LAYOUT[zone as ZoneCode];
  if (!z) return { x: DOCK.x, y: DOCK.y };
  const a = Math.max(1, parseInt(aisle, 10) || 1);
  const aisles = zone === 'DG' ? 7 : 4;
  const col = ((a - 1) % aisles) + 0.5;
  const rowIdx = Math.max(0, (bay?.charCodeAt(0) ?? 65) - 65); // A, B, C
  return {
    x: Math.round(z.x + (col / aisles) * z.w),
    y: Math.round(z.y + 40 + (rowIdx + 0.5) * ((z.h - 60) / 3)),
  };
};

/** Walking route through the pick locations in order, via the main corridor, ending at the dock. */
export const routePoints = (codes: string[]) => {
  const pts: { x: number; y: number }[] = [{ ...DOCK }];
  let cur = { ...DOCK };
  for (const c of codes) {
    const p = locationXY(c);
    pts.push({ x: cur.x, y: CORRIDOR_Y }, { x: p.x, y: CORRIDOR_Y }, p);
    cur = p;
  }
  pts.push({ x: cur.x, y: CORRIDOR_Y }, { x: DOCK.x, y: CORRIDOR_Y }, { ...DOCK });
  return pts;
};

/** Approximate walking distance in metres (1 SVG unit ≈ 0.1 m). */
export const routeMetres = (codes: string[]) => {
  const p = routePoints(codes);
  let d = 0;
  for (let i = 1; i < p.length; i++) d += Math.abs(p[i].x - p[i - 1].x) + Math.abs(p[i].y - p[i - 1].y);
  return Math.round(d / 10);
};

/* ---------- task builder: ERP orders → pick tasks ---------- */

/** Pick sequence: ambient first, then chilled, frozen last so cold goods spend the least time out. */
const STAGE_RANK: Record<ZoneCode, number> = { DG: 0, BK: 0, GN: 0, CH: 1, DA: 1, FZ: 2 };
const STAGE_NAME = ['ambient', 'chilled', 'frozen'];

/** Tasks the builder made (as opposed to seeded demo tasks). */
export const isBuilt = (t: PickTask) => /^[ORZ]-/.test(t.id);

/** Order numbers a task covers. */
export const taskOrderNos = (t: PickTask) => new Set(t.lines.flatMap((l) => l.split.map((x) => x.orderNo)));

/** A task belongs on today's board: it matches the method, or someone has already started it. */
export const inPlay = (t: PickTask, method: PickMethod) => t.method === method || t.status !== 'assigned';

/** ERP orders that are imported, not started in the ERP, and not in any task yet. */
export const openOrders = (orders: ErpOrder[], imported: Record<string, number>, tasks: PickTask[]) => {
  const covered = new Set(tasks.flatMap((t) => [...taskOrderNos(t)]));
  return orders.filter(
    (o) => imported[o.orderNo] !== undefined && (o.status === 'new' || o.status === 'allocated') && !covered.has(o.orderNo) && o.lines.some((l) => l.qty > 0),
  );
};

/** Merge order lines into pick lines (one per product, split per order) in pick sequence. */
const toLines = (parts: { code: string; split: Split }[]): PickLine[] => {
  const by = new Map<string, Split[]>();
  for (const p of parts) by.set(p.code, [...(by.get(p.code) ?? []), p.split]);
  return [...by.entries()]
    .map(([code, split]) => {
      const req = split.reduce((a, x) => a + x.qty, 0);
      return { code, split, req, qty: req, done: false, picked: null, scan: null, manual: false, ubd: [], flags: [] } as PickLine;
    })
    .sort((a, b) => STAGE_RANK[PRODUCTS[a.code].zone] - STAGE_RANK[PRODUCTS[b.code].zone] || PRODUCTS[a.code].location.localeCompare(PRODUCTS[b.code].location));
};

const stages = (lines: PickLine[]) => [...new Set(lines.map((l) => STAGE_RANK[PRODUCTS[l.code].zone]))].sort().map((i) => STAGE_NAME[i]).join(' → ');
const runsLabel = (runs: RunCode[]) => (runs.length === 1 ? RUNS[runs[0]] : `Runs ${runs.map((r) => r.slice(1)).join(' & ')}`);
const earliestRun = (runs: RunCode[]) => [...runs].sort((a, b) => RUN_INFO[a].departs.localeCompare(RUN_INFO[b].departs))[0];

const blank = (site: SiteCode, id: string, method: PickMethod, run: RunCode, title: string, sub: string, lines: PickLine[]): PickTask => ({
  id, site, method, run, title, sub, lines,
  status: 'assigned', elapsed: 0, activeSince: 0, idx: 0, startedAt: 0, finishedAt: 0, checked: false, assignee: '', lease: null,
});

/**
 * Group ERP orders into pick tasks for a picking method:
 * - order: one task per order
 * - run: one task per delivery run, quantities combined with a per-customer split
 * - zone: one task per warehouse zone across all the orders
 * New tasks are unassigned; a supervisor allocates them.
 */
export function buildTasks(orders: ErpOrder[], method: PickMethod, customers: Customers = CUSTOMERS): PickTask[] {
  // Each warehouse picks its own orders: group per site first.
  const sites = [...new Set(orders.map((o) => o.site))];
  return sites.flatMap((site) => buildForSite(site, orders.filter((o) => o.site === site), method, customers));
}

function buildForSite(site: SiteCode, orders: ErpOrder[], method: PickMethod, customers: Customers): PickTask[] {
  const parts = (o: ErpOrder) =>
    o.lines.filter((l) => l.qty > 0 && PRODUCTS[l.code]).map((l) => ({ code: l.code, split: { customer: o.customer, orderNo: o.orderNo, qty: l.qty } }));
  if (method === 'order')
    return orders.map((o) => {
      const lines = toLines(parts(o));
      return blank(site, `O-${o.orderNo}`, 'order', o.run, `${o.orderNo} · ${customers[o.customer]?.name ?? o.customer}`, `${RUNS[o.run]} · ${lines.length} lines · ${stages(lines)}`, lines);
    });
  if (method === 'run') {
    const runs = [...new Set(orders.map((o) => o.run))];
    return runs.map((r) => {
      const os = orders.filter((o) => o.run === r);
      const lines = toLines(os.flatMap(parts));
      const zones = [...new Set(lines.map((l) => ZONES[PRODUCTS[l.code].zone].name.toLowerCase()))].join(', ');
      return blank(site, `R-${site}-${r}-${os[0].orderNo}`, 'run', r, RUNS[r], `${os.length} order${os.length === 1 ? '' : 's'} consolidated · ${zones}`, lines);
    });
  }
  const all = orders.flatMap((o) => parts(o).map((p) => ({ ...p, run: o.run })));
  const zones = (Object.keys(ZONES) as ZoneCode[]).filter((z) => all.some((p) => PRODUCTS[p.code].zone === z));
  return zones.map((z) => {
    const ps = all.filter((p) => PRODUCTS[p.code].zone === z);
    const runs = [...new Set(ps.map((p) => p.run))].sort();
    const nos = [...new Set(ps.map((p) => p.split.orderNo))];
    return blank(site, `Z-${site}-${z}-${nos[0]}`, 'zone', earliestRun(runs), `${ZONES[z].name} zone`, `${runsLabel(runs)} · ${nos.length} order${nos.length === 1 ? '' : 's'} · stay in zone`, toLines(ps));
  });
}

/* ---------- delivery dates and lateness ---------- */

/** When the truck leaves and the delivery window (estimated arrival ± 30 min) for an order. */
export const deliveryWindow = (o: Pick<ErpOrder, 'run' | 'deliveryDate'>) => {
  const departs = atTime(o.deliveryDate, RUN_INFO[o.run].departs);
  const eta = departs + RUN_DRIVE[o.run] * 60000;
  return { departs, eta, from: eta - 30 * 60000, to: eta + 30 * 60000 };
};

export type DeliveryState = 'on_track' | 'at_risk' | 'missed_run' | 'late' | 'delivered' | 'delivered_late';
export const DELIVERY_LABEL: Record<DeliveryState, string> = {
  on_track: 'On track', at_risk: 'At risk', missed_run: 'Missed its truck', late: 'Late', delivered: 'Delivered', delivered_late: 'Delivered late',
};

/**
 * Where an order stands against its promised delivery:
 * not loaded 45 min before departure = at risk; not loaded when the truck leaves = missed its truck;
 * past the window and not delivered = late.
 */
export const deliveryState = (o: Pick<ErpOrder, 'run' | 'deliveryDate' | 'deliveredAt' | 'loadedAt' | 'status'>, now: number): DeliveryState => {
  const w = deliveryWindow(o);
  if (o.deliveredAt) return o.deliveredAt > w.to ? 'delivered_late' : 'delivered';
  if (now > w.to) return 'late';
  const loaded = !!o.loadedAt || o.status === 'dispatched';
  if (!loaded && now > w.departs) return 'missed_run';
  if (!loaded && now > w.departs - 45 * 60000) return 'at_risk';
  return 'on_track';
};

/** The next departure of a run from `now`: today if the truck hasn't left, otherwise tomorrow. */
export const nextDeliveryDate = (run: RunCode, now: number) => {
  const today = isoDatePlus(0, new Date(now));
  return now < atTime(today, RUN_INFO[run].departs) ? today : isoDatePlus(1, new Date(now));
};

/* ---------- cost of errors and delays ---------- */

export interface CostRow {
  name: string;
  wrongProduct: number;
  wrongBay: number;
  repicks: number;
  minutes: number;
  cost: number;
}
export interface ErrorCosts {
  pickers: CostRow[];
  late: { orders: string[]; cost: number };
  total: number;
  minutes: number;
}

/**
 * Today's cost of picking errors (time lost × labour rate) and late deliveries (penalty per order).
 * Wrong products and wrong bays come from scan events; re-picks from tasks sent back by a supervisor.
 */
export function errorCosts(events: PickEvent[], orders: ErpOrder[], costs: CostSettings, now: number, only?: string[]): ErrorCosts {
  const today = isoDatePlus(0, new Date(now));
  const by: Record<string, CostRow> = {};
  const row = (n: string) => (by[n] ??= { name: n, wrongProduct: 0, wrongBay: 0, repicks: 0, minutes: 0, cost: 0 });
  for (const e of events) {
    if (isoDatePlus(0, new Date(e.at)) !== today) continue;
    const who = e.type === 'task_returned' ? String((e.detail as { picker?: string })?.picker ?? '') : e.who ?? '';
    if (!who || (only && !only.includes(who))) continue;
    if (e.type === 'scan_mismatch') row(who).wrongProduct++;
    if (e.type === 'bay_mismatch') row(who).wrongBay++;
    if (e.type === 'task_returned') row(who).repicks++;
  }
  const pickers = Object.values(by).map((r) => {
    const minutes = r.wrongProduct * costs.wrongProductMin + r.wrongBay * costs.wrongBayMin + r.repicks * costs.repickMin;
    return { ...r, minutes, cost: (minutes / 60) * costs.labourPerHour };
  }).sort((a, b) => b.cost - a.cost);
  const lateOrders = orders
    .filter((o) => o.deliveryDate === today)
    .filter((o) => ['late', 'delivered_late'].includes(deliveryState(o, now)))
    .map((o) => o.orderNo);
  const lateCost = lateOrders.length * costs.latePenalty;
  const pickCost = pickers.reduce((a, r) => a + r.cost, 0);
  return { pickers, late: { orders: lateOrders, cost: lateCost }, total: pickCost + lateCost, minutes: pickers.reduce((a, r) => a + r.minutes, 0) };
}
