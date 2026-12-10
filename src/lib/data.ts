/* All sample data is fictional. */
import type {
  RolloutPhase,
  ShiftCode,
  SiteCode,
  StockBySite,
  BoardTask,
  Customer,
  Discrepancy,
  PickLine,
  PickTask,
  Product,
  Split,
  ZoneCode,
  RunCode,
  Role,
  AppUser,
  ErpOrder,
  WarehouseLocation,
} from './types';

export const ZONES: Record<ZoneCode, { name: string; color: string }> = {
  FZ: { name: 'Freezer', color: '--z-fz' },
  CH: { name: 'Chiller', color: '--z-ch' },
  DA: { name: 'Dairy', color: '--z-da' },
  DG: { name: 'Dry goods', color: '--z-dg' },
  BK: { name: 'Bakery', color: '--z-bk' },
  GN: { name: 'General', color: '--z-gn' },
};

export const RUNS: Record<RunCode, string> = {
  R1: 'Run 1 – North',
  R2: 'Run 2 – South',
  R3: 'Run 3 – East',
  R4: 'Run 4 – CBD',
};
/** The company's warehouses. They share one slotting template (zones and pick faces) but each has its own stock, runs and roster. */
export const SITES: Record<SiteCode, { name: string; short: string; city: string; runs: RunCode[] }> = {
  MAIN: { name: 'Main warehouse', short: 'Main', city: 'Dandenong South', runs: ['R1', 'R2', 'R3', 'R4'] },
  NORTH: { name: 'North depot', short: 'North', city: 'Epping', runs: ['R1', 'R3'] },
  WEST: { name: 'West cross-dock', short: 'West', city: 'Laverton', runs: ['R2', 'R4'] },
};
export const SITE_CODES = Object.keys(SITES) as SiteCode[];
export const DEFAULT_SITE: SiteCode = 'MAIN';

export const PICKERS = ['Priya S.', 'Aaron K.', 'Mei L.', 'Tomás R.', 'Jordan B.', 'Sam W.'];
export const DEMO_PICKER = 'Priya S.';
export const METHOD_LABEL = { order: 'By order', run: 'By delivery run', zone: 'By zone' } as const;

export const PRODUCTS: Record<string, Product> = {
  FZ1042: { name: 'Garden Peas 2kg', zone: 'FZ', location: 'FZ-01-A2', unitsPerCarton: 6, barcode: '9300601104206', ubd: true, stock: 48 },
  FZ2210: { name: 'Chicken Breast Fillets 5kg', zone: 'FZ', location: 'FZ-02-B1', unitsPerCarton: 2, barcode: '9300601221007', ubd: true, stock: 22 },
  FZ3307: { name: 'Beef Mince 3kg', zone: 'FZ', location: 'FZ-03-A4', unitsPerCarton: 4, barcode: '9300601330709', ubd: true, stock: 4 },
  CH1120: { name: 'Shredded Mozzarella 2kg', zone: 'CH', location: 'CH-01-C2', unitsPerCarton: 6, barcode: '9300601112008', ubd: true, stock: 35 },
  CH1488: { name: 'Leg Ham Sliced 1kg', zone: 'CH', location: 'CH-02-A1', unitsPerCarton: 8, barcode: '9300601148809', ubd: true, stock: 6 },
  DA0410: { name: 'Full Cream Milk 2L', zone: 'DA', location: 'DA-01-A1', unitsPerCarton: 9, barcode: '9300601041001', ubd: true, stock: 60 },
  DA0522: { name: 'Greek Yoghurt 1kg', zone: 'DA', location: 'DA-02-B3', unitsPerCarton: 6, barcode: '9300601052205', ubd: true, stock: 12 },
  DA0630: { name: 'Salted Butter 500g', zone: 'DA', location: 'DA-03-A2', unitsPerCarton: 20, barcode: '9300601063004', ubd: true, stock: 40 },
  DG2001: { name: 'Basmati Rice 10kg', zone: 'DG', location: 'DG-04-C1', unitsPerCarton: 1, barcode: '9300601200103', ubd: false, stock: 80 },
  DG2140: { name: 'Canola Oil 4L', zone: 'DG', location: 'DG-05-A2', unitsPerCarton: 4, barcode: '9300601214001', ubd: false, stock: 25 },
  DG2266: { name: 'Crushed Tomatoes 2.5kg', zone: 'DG', location: 'DG-06-B2', unitsPerCarton: 6, barcode: '9300601226608', ubd: false, stock: 54 },
  BK0105: { name: 'Sourdough Loaf 800g', zone: 'BK', location: 'BK-01-A1', unitsPerCarton: 10, barcode: '9300601010502', ubd: true, stock: 30 },
  BK0212: { name: 'Butter Croissants 12pk', zone: 'BK', location: 'BK-01-B2', unitsPerCarton: 6, barcode: '9300601021201', ubd: true, stock: 18 },
  GN0901: { name: 'Dinner Napkins 1-ply', zone: 'GN', location: 'GN-02-A3', unitsPerCarton: 1, barcode: '9300601090108', ubd: false, stock: 120 },
};

export const CUSTOMERS: Record<string, Customer> = {
  C101: { name: 'Northgate Aged Care', ubdRequired: true },
  C102: { name: 'Harbourside Café', ubdRequired: false },
  C103: { name: 'Summit Primary Canteen', ubdRequired: true },
  C104: { name: 'Marlow St Deli', ubdRequired: false },
  C105: { name: 'Bluebird Bistro', ubdRequired: false },
  C106: { name: 'Riverbend Hospital Kitchen', ubdRequired: true },
  C107: { name: 'Kingsford Pharmacy Café', ubdRequired: false },
  C108: { name: 'Lakeside Childcare', ubdRequired: true },
  C109: { name: 'The Corner Pantry', ubdRequired: false },
  C110: { name: 'Greenway Gym Café', ubdRequired: false },
};

const s = (customer: string, orderNo: string, qty: number): Split => ({ customer, orderNo, qty });
const line = (code: string, split: Split[]): PickLine => {
  const req = split.reduce((a, x) => a + x.qty, 0);
  return { code, split, req, qty: req, done: false, picked: null, scan: null, manual: false, ubd: [], flags: [] };
};
const base = {
  site: 'MAIN' as const,
  status: 'assigned' as const, elapsed: 0, activeSince: 0, idx: 0, startedAt: 0, finishedAt: 0, checked: false,
  assignee: 'Priya S.', lease: null,
};

/** Priya S.'s live tasks: one per picking method. The task list shows the one matching the admin's method. */
export const seedTasks = (): PickTask[] => [
  {
    ...base, id: 'T1', method: 'order', run: 'R1', title: 'SO-48213 · Northgate Aged Care',
    sub: 'Run 1 – North · 8 lines · ambient → chilled → frozen',
    lines: (
      [['DG2001', 2], ['DG2266', 4], ['BK0105', 3], ['CH1488', 2], ['DA0410', 6], ['DA0522', 3], ['FZ2210', 4], ['FZ1042', 3]] as const
    ).map(([c, q]) => line(c, [s('C101', 'SO-48213', q)])),
  },
  {
    ...base, id: 'T2', method: 'run', run: 'R2', title: 'Run 2 – South',
    sub: '3 orders consolidated · ambient, bakery, chiller, dairy',
    lines: [
      line('DG2140', [s('C102', 'SO-48220', 2), s('C104', 'SO-48231', 1)]),
      line('BK0212', [s('C102', 'SO-48220', 2), s('C103', 'SO-48224', 1)]),
      line('CH1120', [s('C102', 'SO-48220', 3), s('C103', 'SO-48224', 2), s('C104', 'SO-48231', 1)]),
      line('CH1488', [s('C103', 'SO-48224', 2), s('C104', 'SO-48231', 3)]),
      line('DA0410', [s('C102', 'SO-48220', 4), s('C103', 'SO-48224', 6)]),
      line('DA0630', [s('C102', 'SO-48220', 1), s('C104', 'SO-48231', 2)]),
    ],
  },
  {
    ...base, id: 'T3', method: 'zone', run: 'R1', title: 'Freezer zone',
    sub: 'Runs 1 & 2 · 4 orders · stay in zone',
    lines: [
      line('FZ1042', [s('C105', 'SO-48217', 2), s('C106', 'SO-48219', 4), s('C103', 'SO-48224', 2)]),
      line('FZ2210', [s('C106', 'SO-48219', 3), s('C102', 'SO-48220', 2)]),
      line('FZ3307', [s('C105', 'SO-48217', 2), s('C103', 'SO-48224', 3)]),
    ],
  },
];

/** Other pickers' tasks shown on the supervisor board (static). */
export const seedBoard: BoardTask[] = [
  { id: 'D1', site: 'MAIN', label: 'SO-48201 · Bluebird Bistro', method: 'order', run: 'R1', picker: 'Aaron K.', cartons: 18, orders: 1, picked: 18, status: 'completed', ubd: false },
  { id: 'D2', site: 'MAIN', label: 'SO-48205 · Harbourside Café', method: 'order', run: 'R2', picker: 'Mei L.', cartons: 22, orders: 1, picked: 22, status: 'awaiting_check', ubd: false },
  { id: 'D3', site: 'NORTH', label: 'Run 3 – East (consolidated)', method: 'run', run: 'R3', picker: 'Tomás R.', cartons: 64, orders: 6, picked: 41, status: 'in_progress', ubd: true },
  { id: 'D4', site: 'NORTH', label: 'Chiller zone · Runs 3–4', method: 'zone', run: 'R3', picker: 'Jordan B.', cartons: 38, orders: 9, picked: 12, status: 'in_progress', ubd: true },
  { id: 'D5', site: 'WEST', label: 'SO-48227 · Kingsford Pharmacy Café', method: 'order', run: 'R4', picker: 'Sam W.', cartons: 9, orders: 1, picked: 6, status: 'discrepancy', ubd: false },
  { id: 'D6', site: 'MAIN', label: 'SO-48229 · Lakeside Childcare', method: 'order', run: 'R4', picker: '', cartons: 14, orders: 1, picked: 0, status: 'waiting', ubd: true },
  { id: 'D7', site: 'MAIN', label: 'SO-48233 · The Corner Pantry', method: 'order', run: 'R4', picker: '', cartons: 26, orders: 1, picked: 0, status: 'waiting', ubd: false },
  { id: 'D8', site: 'MAIN', label: 'Run 4 – CBD (consolidated)', method: 'run', run: 'R4', picker: 'Aaron K.', cartons: 71, orders: 7, picked: 0, status: 'waiting', ubd: true },
  { id: 'D9', site: 'MAIN', label: 'Dry goods · Runs 1–2', method: 'zone', run: 'R1', picker: 'Mei L.', cartons: 45, orders: 12, picked: 45, status: 'completed', ubd: false },
  { id: 'D10', site: 'NORTH', label: 'SO-48210 · Riverbend Hospital Kitchen', method: 'order', run: 'R1', picker: 'Tomás R.', cartons: 31, orders: 1, picked: 29, status: 'discrepancy', ubd: true },
  { id: 'D11', site: 'NORTH', label: 'Bakery zone · all runs', method: 'zone', run: 'R2', picker: 'Jordan B.', cartons: 24, orders: 15, picked: 24, status: 'completed', ubd: true },
  { id: 'D12', site: 'NORTH', label: 'SO-48236 · Greenway Gym Café', method: 'order', run: 'R3', picker: '', cartons: 7, orders: 1, picked: 0, status: 'waiting', ubd: false },
];

export const seedDiscrepancies: Discrepancy[] = [
  { id: 'X1', task: 'SO-48210 · Riverbend Hospital Kitchen', who: 'Tomás R.', status: 'open',
    text: 'Beef Mince 3kg: picked 3 of 5 CTN. Out of stock at FZ-03-A4.' },
  { id: 'X2', task: 'SO-48227 · Kingsford Pharmacy Café', who: 'Sam W.', status: 'open',
    text: 'Greek Yoghurt 1kg: 1 CTN damaged (split lid). Requested substitute: Natural Yoghurt 1kg.' },
];

export const BENCHMARKS: Record<ZoneCode, number> = { FZ: 30, CH: 36, DA: 40, DG: 42, BK: 45, GN: 50 }; // CTN/hr per zone
export const TEAM_BENCHMARK = 38;

/** Demo accounts. Pickers sign in with a PIN; staff with email + password. All fictional. */
export const DEMO_PASSWORD = 'Harvest@2026';
export const DEMO_PIN = '1234';
const u = (name: string, role: Role, email: string, badge: string, homeSite: SiteCode, sites: SiteCode[] = [homeSite]): AppUser => ({
  id: email.split('@')[0], name, role, email, badge, pin: DEMO_PIN, password: DEMO_PASSWORD, active: true, homeSite, sites,
});
export const SEED_USERS: AppUser[] = [
  { ...u('Priya S.', 'Picker', 'priya@harvestlane.com', '1001', 'MAIN', ['MAIN', 'NORTH']), pilot: true },
  u('Aaron K.', 'Picker', 'aaron@harvestlane.com', '1002', 'MAIN'),
  { ...u('Mei L.', 'Picker', 'mei@harvestlane.com', '1003', 'MAIN', ['MAIN', 'WEST']), pilot: true },
  u('Tomás R.', 'Picker', 'tomas@harvestlane.com', '1004', 'NORTH', ['NORTH', 'MAIN']),
  u('Jordan B.', 'Picker', 'jordan@harvestlane.com', '1005', 'NORTH'),
  u('Sam W.', 'Picker', 'sam@harvestlane.com', '1006', 'WEST', ['WEST', 'MAIN']),
  u('Dana M.', 'Supervisor', 'dana@harvestlane.com', '2001', 'MAIN', [...Object.keys(SITES)] as SiteCode[]),
  u('Chris V.', 'Admin', 'chris@harvestlane.com', '3001', 'MAIN', [...Object.keys(SITES)] as SiteCode[]),
];

/** Opening stock per site: the main warehouse holds the most. */
export const seedStock = (): StockBySite => ({
  MAIN: Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, p.stock])),
  NORTH: Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, Math.round(p.stock * 0.5)])),
  WEST: Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, Math.round(p.stock * 0.4)])),
});
export const COMPANY = 'Harvest Lane Foods';

/** Reports: today's base figures. [name, cartons, orders, tasks, activeMin, avgGapMin, discrepancies, deltaVsPrev] */
export const REPORT_BASE: [string, number, number, number, number, number, number, number][] = [
  ['Priya S.', 236, 14, 8, 322, 4.8, 0, 0.04], ['Aaron K.', 214, 12, 7, 318, 6.5, 1, 0.07],
  ['Mei L.', 198, 13, 8, 296, 5.5, 1, 0.01], ['Tomás R.', 171, 9, 6, 305, 9.2, 3, -0.03],
  ['Jordan B.', 162, 8, 5, 288, 7.1, 2, -0.06], ['Sam W.', 143, 10, 6, 270, 11.4, 4, 0.02],
];

export const PERIODS = {
  today: { mult: 1, label: 'Today', prev: 'yesterday' },
  week: { mult: 4.8, label: 'This week', prev: 'last week' },
  month: { mult: 20.4, label: 'This month', prev: 'last month' },
} as const;

export const HOURS: [string, number][] = [
  ['05', 42], ['06', 118], ['07', 164], ['08', 171], ['09', 149], ['10', 96], ['11', 138], ['12', 122], ['13', 71], ['14', 53],
];
export const ZONE_TOTALS: Record<ZoneCode, number> = { FZ: 212, CH: 248, DA: 196, DG: 304, BK: 88, GN: 76 }; // sums to 1,124
export const RUN_TOTALS: Record<RunCode, number> = { R1: 312, R2: 298, R3: 276, R4: 238 }; // sums to 1,124

/** Cartons Priya had already picked today before the demo started. */
export const PRIYA_BASE_CARTONS = 182;
export const PRIYA_BASE_ORDERS = 11;
/** Static "Pickers now" figures for the other pickers: [cartons, orders] today. */
export const PICKER_TODAY: Record<string, [number, number]> = {
  'Aaron K.': [168, 9], 'Mei L.': [155, 10], 'Tomás R.': [131, 7], 'Jordan B.': [120, 6], 'Sam W.': [104, 8],
};

/** Active picking minutes per zone today (sums to the pickers' 1,799 active minutes). */
export const ZONE_MINUTES: Record<ZoneCode, number> = { FZ: 439, CH: 402, DA: 302, DG: 424, BK: 120, GN: 112 };

export const ZONE_TEMPS: Record<ZoneCode, string> = {
  FZ: '−18 °C', CH: '0–4 °C', DA: '2–5 °C', DG: 'Ambient', BK: 'Ambient', GN: 'Ambient',
};

/** Pick locations: every product's slot plus a few empty slots. */
export const seedLocations = (): WarehouseLocation[] =>
  (Object.keys(SITES) as SiteCode[]).flatMap((site) => [
    ...Object.values(PRODUCTS).map((p) => ({ code: p.location, zone: p.zone, active: true, site })),
    { code: 'FZ-03-B1', zone: 'FZ' as const, active: site !== 'WEST', site },
    { code: 'CH-03-A1', zone: 'CH' as const, active: false, site },
    { code: 'DG-07-A1', zone: 'DG' as const, active: true, site },
  ]);

/* ---------- delivery runs ---------- */

export const RUN_INFO: Record<RunCode, { area: string; dock: string; departs: string; driver: string; color: string }> = {
  R1: { area: 'Northern suburbs', dock: 'Dock 1', departs: '13:30', driver: 'Truck 12 · Lee', color: '--accent' },
  R2: { area: 'Southern suburbs', dock: 'Dock 2', departs: '14:00', driver: 'Truck 07 · Ana', color: '--accent-2' },
  R3: { area: 'Eastern suburbs', dock: 'Dock 3', departs: '14:30', driver: 'Truck 15 · Raj', color: '--accent-3' },
  R4: { area: 'City centre', dock: 'Dock 4', departs: '15:00', driver: 'Van 03 · Kim', color: '--warn' },
};
/** Typical drive time from the dock to the run's customers, in minutes (sets the delivery estimate). */
export const RUN_DRIVE: Record<RunCode, number> = { R1: 60, R2: 45, R3: 50, R4: 30 };
/** Default prices for errors and delays (Settings → Error & delay costs). */
export const DEFAULT_COSTS = { labourPerHour: 38, wrongProductMin: 2, wrongBayMin: 3, repickMin: 15, latePenalty: 120, bayScan: 'optional' as const };

/* ---------- mini ERP seed ---------- */

const ORDER_RUN: Record<string, RunCode> = {
  'SO-48213': 'R1', 'SO-48217': 'R1', 'SO-48219': 'R1', 'SO-48220': 'R2', 'SO-48224': 'R2', 'SO-48231': 'R2',
};

/** ERP sales orders. The live demo orders are built from Priya's tasks so both sides always agree. */
export const seedErpOrders = (now = Date.now()): ErpOrder[] => {
  const map = new Map<string, ErpOrder>();
  const tasks = seedTasks();
  // Use the zone task and the run task (they cover different products), plus the order task.
  for (const t of tasks) {
    for (const l of t.lines) {
      for (const sp of l.split) {
        let o = map.get(sp.orderNo);
        if (!o) {
          o = { orderNo: sp.orderNo, site: 'MAIN', deliveryDate: day(0), customer: sp.customer, run: ORDER_RUN[sp.orderNo] ?? t.run, lines: [], status: 'allocated', createdAt: now - 5 * 3600e3, version: 1, notes: [] };
          map.set(sp.orderNo, o);
        }
        const ex = o.lines.find((x) => x.code === l.code);
        if (ex) ex.qty = Math.max(ex.qty, sp.qty);
        else o.lines.push({ code: l.code, qty: sp.qty, picked: null, ubd: [] });
      }
    }
  }
  const o = (orderNo: string, customer: string, run: RunCode, lines: [string, number][], status: ErpOrder['status'], hoursAgo: number, picked = false, site: SiteCode = 'MAIN'): ErpOrder => ({
    orderNo, site, deliveryDate: day(0), customer, run, status, createdAt: now - hoursAgo * 3600e3, version: 1, notes: [],
    lines: lines.map(([code, qty]) => ({ code, qty, picked: picked ? qty : null, ubd: [] })),
  });
  const extra: ErpOrder[] = [
    o('SO-48201', 'C105', 'R1', [['DG2140', 4], ['DG2266', 6], ['BK0105', 8]], 'checked', 6, true),
    o('SO-48205', 'C102', 'R2', [['CH1120', 6], ['DA0410', 10], ['DA0522', 6]], 'picked', 5.5, true),
    o('SO-48210', 'C106', 'R1', [['FZ3307', 5], ['FZ2210', 8], ['DA0410', 12], ['BK0105', 6]], 'picked', 5.2, true, 'NORTH'),
    o('SO-48227', 'C107', 'R4', [['DA0522', 3], ['DG2001', 2], ['GN0901', 4]], 'picking', 4.5, false, 'WEST'),
    o('SO-48229', 'C108', 'R4', [['DA0410', 6], ['BK0212', 4], ['FZ1042', 4]], 'allocated', 4),
    o('SO-48233', 'C109', 'R4', [['DG2266', 10], ['DG2140', 6], ['CH1488', 4], ['GN0901', 6]], 'allocated', 3.8),
    o('SO-48236', 'C110', 'R3', [['DA0522', 3], ['DG2001', 4]], 'allocated', 3.5, false, 'NORTH'),
    o('SO-48245', 'C108', 'R1', [['DA0410', 5], ['BK0105', 3], ['DG2266', 4]], 'allocated', 3.2, false, 'NORTH'),
    o('SO-48246', 'C110', 'R2', [['CH1120', 2], ['DG2140', 3], ['GN0901', 2]], 'allocated', 3, false, 'WEST'),
    // Not yet pulled into PickFlow: these arrive on the next ERP pull.
    o('SO-48240', 'C101', 'R1', [['DA0410', 4], ['BK0105', 2], ['FZ1042', 2]], 'new', 0.4),
    o('SO-48241', 'C103', 'R2', [['CH1120', 3], ['DG2266', 5]], 'new', 0.2),
    o('SO-48247', 'C105', 'R4', [['DG2001', 3], ['DA0630', 2]], 'new', 0.1, false, 'WEST'),
  ];
  extra[0].notes = [];
  extra[2].notes = ['Beef Mince 3kg: picked 3 of 5 CTN. Out of stock at FZ-03-A4.'];
  // Delivery dates that make sense at any time of day: open orders go on the run's next truck;
  // checked orders whose truck has already left are shown as loaded (and delivered once past the arrival time).
  const at = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  };
  for (const ord of [...map.values(), ...extra]) {
    const departs = at(RUN_INFO[ord.run].departs);
    if (ord.status === 'checked' && now > departs) {
      ord.deliveryDate = day(0);
      ord.loadedAt = departs - 10 * 60000;
      ord.status = 'dispatched';
      const eta = departs + RUN_DRIVE[ord.run] * 60000;
      if (now > eta) {
        ord.deliveredAt = eta - 5 * 60000;
        ord.status = 'delivered';
      }
    } else {
      ord.deliveryDate = now < departs ? day(0) : day(1);
    }
  }
  return [...map.values(), ...extra].sort((a, b) => a.orderNo.localeCompare(b.orderNo));
};

/** Orders PickFlow has already imported (order number → ERP version). */
export const seedImported = (): Record<string, number> =>
  Object.fromEntries(seedErpOrders(0).filter((o) => o.status !== 'new').map((o) => [o.orderNo, 1]));

/* ---------- warehouse floor plan (SVG units, 1000 × 640) ---------- */

export const ZONE_LAYOUT: Record<ZoneCode, { x: number; y: number; w: number; h: number }> = {
  FZ: { x: 20, y: 20, w: 300, h: 230 },
  CH: { x: 340, y: 20, w: 300, h: 230 },
  DA: { x: 660, y: 20, w: 320, h: 230 },
  DG: { x: 20, y: 300, w: 460, h: 220 },
  BK: { x: 500, y: 300, w: 230, h: 220 },
  GN: { x: 750, y: 300, w: 230, h: 220 },
};
export const CORRIDOR_Y = 275;
export const DOCK = { x: 490, y: 604 }; // the gap between Dry goods and Bakery, between Docks 2 and 3

/* ---------- shifts ---------- */

export const SHIFT_TYPES: Record<ShiftCode, { label: string; start: string; end: string; tone: 'info' | 'accent' | 'berry' }> = {
  E: { label: 'Early', start: '05:00', end: '13:30', tone: 'info' },
  D: { label: 'Day', start: '08:00', end: '16:30', tone: 'accent' },
  L: { label: 'Late', start: '13:00', end: '21:30', tone: 'berry' },
};

/** Weekly pattern per picker, Monday first. '' = day off. */
const PATTERN: Record<string, string> = {
  'Priya S.': 'DDDDD--',
  'Aaron K.': 'EEEEE--',
  'Mei L.': '-DDDDD-',
  'Tomás R.': 'LLLLL--',
  'Jordan B.': '--EEEEE',
  'Sam W.': 'LL---LL',
};

/** Where each picker works on a rostered day: their home site, except Priya at North depot on Thursdays. */
export const seedRosterSites = (roster: Record<string, Record<string, ShiftCode>>): Record<string, Record<string, SiteCode>> => {
  const out: Record<string, Record<string, SiteCode>> = {};
  for (const date of Object.keys(roster['Priya S.'] ?? {})) {
    const [y, m, d] = date.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() === 4) (out['Priya S.'] ??= {})[date] = 'NORTH';
  }
  return out;
};

/** Roster for the previous week through four weeks ahead, from each picker's usual pattern. */
export const seedRoster = (now = Date.now()): Record<string, Record<string, ShiftCode>> => {
  const p = (n: number) => String(n).padStart(2, '0');
  const iso = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const mon = new Date(now);
  mon.setHours(12, 0, 0, 0);
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - 7);
  const out: Record<string, Record<string, ShiftCode>> = {};
  for (const [name, pat] of Object.entries(PATTERN)) {
    out[name] = {};
    for (let i = 0; i < 35; i++) {
      const d = new Date(mon);
      d.setDate(d.getDate() + i);
      const c = pat[i % 7];
      if (c !== '-') out[name][iso(d)] = c as ShiftCode;
    }
  }
  return out;
};

/* ---------- rollout plan ---------- */

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const items = (prefix: string, list: [string, boolean][]) => list.map(([text, done], i) => ({ id: `${prefix}-${i}`, text, done }));

/** The delivery process, step by step. Dates are relative to today so the demo always sits mid-rollout. */
export const seedRollout = (): RolloutPhase[] => [
  { id: 'p1', title: 'Review our ERP setup', goal: 'Agree what PickFlow reads and writes', owner: 'Chris V.', start: day(-56), end: day(-49), status: 'done',
    checklist: items('p1', [['ERP version and hosting confirmed', true], ['Order, product, customer and stock fields mapped', true], ['Use-by date customers identified', true], ['Sign-off from finance and IT', true]]) },
  { id: 'p2', title: 'Establish integration', goal: 'Orders flow in, picks flow back', owner: 'Chris V.', start: day(-48), end: day(-35), status: 'done',
    checklist: items('p2', [['Read-only ERP views created', true], ['Write-back staging table agreed', true], ['Pull every 10 s, duplicates skipped', true], ['Stock and status round-trip tested', true]]) },
  { id: 'p3', title: 'Design the iPad UI', goal: 'Fast, large-button picking for the floor', owner: 'Dana M.', start: day(-42), end: day(-28), status: 'done',
    checklist: items('p3', [['Sign-in, task list and pick screens agreed', true], ['Tested with gloves in the freezer', true], ['Barcode scanner pairing checked', true]]) },
  { id: 'p4', title: 'Build dashboard, picking and reporting', goal: 'Supervisor dashboard, picking methods, reports', owner: 'Chris V.', start: day(-35), end: day(-10), status: 'done',
    checklist: items('p4', [['Live dashboard and allocation', true], ['Three picking methods', true], ['Use-by date entry', true], ['Productivity reports and exports', true], ['Shifts and multiple warehouses', true]]) },
  { id: 'p5', title: 'Test with real customer orders', goal: 'Pick real orders side by side with paper', owner: 'Dana M.', start: day(-9), end: day(4), status: 'in_progress',
    checklist: items('p5', [['50 orders picked in PickFlow and on paper', true], ['Quantities match the ERP', true], ['Use-by dates checked by QA', false], ['Offline picking tested in the freezer', false]]) },
  { id: 'p6', title: 'Pilot with a small group of pickers', goal: 'Two pickers use PickFlow for all their work', owner: 'Dana M.', start: day(5), end: day(19), status: 'not_started',
    checklist: items('p6', [['Pilot group chosen in Users & roles', true], ['Pilot pickers trained', false], ['Two weeks of picking in PickFlow', false], ['Pilot review meeting', false]]) },
  { id: 'p7', title: 'Refine based on feedback', goal: 'Fix what the pilot found', owner: 'Chris V.', start: day(20), end: day(30), status: 'not_started',
    checklist: items('p7', [['Every feedback item triaged', false], ['Fixes released to the iPads', false], ['Pilot pickers confirm fixes', false]]) },
  { id: 'p8', title: 'Full rollout', goal: 'Every picker at every warehouse on PickFlow', owner: 'Dana M.', start: day(31), end: day(45), status: 'not_started',
    checklist: items('p8', [['Main warehouse live', false], ['North depot live', false], ['West cross-dock live', false], ['Paper pick slips retired', false]]) },
  { id: 'p9', title: 'Training, documentation and support', goal: 'Everyone trained, help on hand', owner: 'Dana M.', start: day(25), end: day(60), status: 'not_started',
    checklist: items('p9', [['Every picker has finished the guides', false], ['Supervisor handbook published', false], ['Support contact and hours agreed', false]]) },
];

/* ---------- help & training ---------- */

export interface Guide {
  id: string;
  title: string;
  minutes: number;
  for: 'picker' | 'staff';
  steps: string[];
}
export const GUIDES: Guide[] = [
  { id: 'g-signin', title: 'Sign in and clock in', minutes: 2, for: 'picker', steps: [
    'Check the iPad shows your warehouse under “This iPad is at”.',
    'Scan your badge or type your employee ID, then enter your 4-digit PIN.',
    'On the dashboard, tap Clock in. The time is checked against your rostered start.',
  ] },
  { id: 'g-pick', title: 'Pick a line', minutes: 3, for: 'picker', steps: [
    'Open your task and go to the location shown in large letters.',
    'Scan a carton barcode. A wrong product is rejected straight away.',
    'Set the cartons you actually picked with − and +, then tap Confirm.',
    'If you can’t scan, Confirm still works and is recorded as a manual confirm.',
  ] },
  { id: 'g-ubd', title: 'Enter use-by dates', minutes: 2, for: 'picker', steps: [
    'Lines marked UBD need dates before the task can finish.',
    'Scan the GS1 label, or type the date for each batch.',
    'Add another batch if cartons have different dates. The batches must add up to the cartons picked.',
  ] },
  { id: 'g-flag', title: 'Flag an issue', minutes: 1, for: 'picker', steps: [
    'Tap Flag issue on the line.',
    'Choose out of stock, damaged, short, substitution or needs supervisor.',
    'Your supervisor sees it straight away. Follow it under Issues.',
  ] },
  { id: 'g-offline', title: 'No Wi-Fi in the freezer', minutes: 1, for: 'picker', steps: [
    'Keep picking: changes are saved on the iPad.',
    'They sync by themselves when you are back in range. Nothing is counted twice.',
  ] },
  { id: 'g-finish', title: 'Finish, pause and clock out', minutes: 1, for: 'picker', steps: [
    'Tap Pause for breaks; paused time doesn’t count against your cartons per hour.',
    'Finish unlocks when every line and use-by date is done.',
    'Clock out at the end of your shift. A running task is paused for you.',
  ] },
  { id: 's-allocate', title: 'Allocate and prioritise tasks', minutes: 3, for: 'staff', steps: [
    'Dashboard → Pick tasks. New ERP orders arrive as unassigned tasks.',
    'Choose a picker; the list shows who is clocked in at that warehouse.',
    'Use ▲ to move a task up, or URGENT to put it first.',
  ] },
  { id: 's-roster', title: 'Build the roster', minutes: 3, for: 'staff', steps: [
    'Shifts & roster → choose the warehouse at the top.',
    'Set Early, Day or Late per picker and day, or copy last week.',
    'Attendance shows who is in, late or missing today.',
  ] },
  { id: 's-check', title: 'Check tasks and resolve issues', minutes: 2, for: 'staff', steps: [
    'Flags and short picks appear under Discrepancies on the dashboard.',
    'Accept or send back each one, then mark the task Checked.',
    'Checked orders are pushed to the ERP.',
  ] },
  { id: 's-reports', title: 'Reports and exports', minutes: 2, for: 'staff', steps: [
    'Productivity reports → choose today, this week or this month.',
    'Compare pickers against the benchmark; choose a warehouse at the top to narrow it.',
    'Export Excel downloads every table; Export PDF prints the page.',
  ] },
];

export const SUPPORT = { email: 'support@pickflow.example', phone: '1300 000 000', hours: 'Mon–Sat, 5:00 am – 9:00 pm' };
