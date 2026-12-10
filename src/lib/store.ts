'use client';

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  BENCHMARKS,
  CUSTOMERS,
  METHOD_LABEL,
  PERIODS,
  PRODUCTS,
  SEED_USERS,
  seedBoard,
  seedDiscrepancies,
  seedErpOrders,
  seedImported,
  seedLocations,
  DEFAULT_COSTS,
  DEFAULT_SITE,
  seedRollout,
  seedRoster,
  seedRosterSites,
  seedStock,
  RUNS,
  SITES,
  seedTasks,
  SHIFT_TYPES,
} from './data';
import {
  boardToErp,
  erpRank,
  finishBlockers,
  isoDatePlus,
  LEASE_MS,
  leaseBlock,
  needsUbd,
  nextOpenLine,
  splitPicked,
  splitUbd,
  taskToErp,
  ubdOk,
  ubdSum,
  ubdTarget,
  addDays,
  atTime,
  buildTasks as groupOrders,
  deliveryState,
  nextDeliveryDate,
  effectiveCustomers,
  setProductUbdOverrides,
  inPlay,
  isBuilt,
  isoDay,
  openOrders,
  taskOrderNos,
} from './logic';
import { ADMIN_LOCKED, BUILT_IN_ROLES, DEFAULT_ROLES } from './permissions';
import type {
  AppUser,
  BoardStatus,
  BoardTask,
  ClockEntry,
  Cmd,
  CmdKind,
  Conflict,
  Customer,
  Discrepancy,
  ErpOrder,
  IntegrationMethod,
  Permission,
  PickEvent,
  PickMethod,
  PickTask,
  Role,
  RunCode,
  Session,
  CostSettings,
  Feedback,
  FeedbackCategory,
  FeedbackStatus,
  RolloutPhase,
  ShiftCode,
  SignRole,
  SiteCode,
  StockBySite,
  UbdSettings,
  SyncLogEntry,
  WarehouseLocation,
  ZoneCode,
} from './types';

export type Screen = 'login' | 'tasks' | 'task' | 'summary';
export type PickerTab = 'pick' | 'map' | 'timeline' | 'log';
/** Sidebar sections of the picker panel. */
export type PickerSection = 'dashboard' | 'shifts' | 'tasks' | 'pick' | 'scan' | 'issues' | 'activity' | 'performance' | 'help';
export type LineOp = 'plus' | 'minus' | 'confirm' | 'edit' | 'flag';
export type Period = keyof typeof PERIODS;
export type BoardFilter = 'all' | Exclude<BoardStatus, 'paused'>;
export type FlagReason = 'oos' | 'dmg' | 'short' | 'sub' | 'sup';

export const FLAG_LABEL: Record<FlagReason, string> = {
  oos: 'Out of stock',
  dmg: 'Damaged stock',
  short: 'Short',
  sub: 'Substitution needed',
  sup: 'Needs supervisor',
};

/* ================= State shape ================= */

interface Erp {
  orders: ErpOrder[];
  customers: Record<string, Customer>;
  stock: StockBySite;
  resent: string[]; // order messages the ERP sent twice (duplicates to be skipped)
  method: IntegrationMethod;
  config: Record<string, string>;
  autoSync: boolean;
  lastPull: number;
  lastPush: number;
}

/** Shared across every tab (stands in for the server database). */
interface Shared {
  method: PickMethod;
  tasks: PickTask[];
  board: Record<string, BoardTask>;
  boardOrder: string[];
  urgent: Record<string, boolean>;
  discrepancies: Discrepancy[];
  liveDiscrepancies: Discrepancy[];
  lastSync: number;
  customers: Record<string, Customer>; // PickFlow's copy, pulled from the ERP
  benchmarks: Record<ZoneCode, number>;
  events: PickEvent[];
  users: AppUser[];
  roles: Record<Role, Permission[]>;
  locations: WarehouseLocation[];
  stock: StockBySite; // PickFlow's view of stock per site (ERP stock minus unpushed picks)
  processedOps: string[]; // command IDs the server has applied (duplicate guard)
  imported: Record<string, number>; // ERP order number → version imported
  pushed: Record<string, number>; // `${taskId}:${code}` → cartons already pushed to the ERP
  conflicts: Conflict[];
  syncLog: SyncLogEntry[];
  erp: Erp;
  roster: Record<string, Record<string, ShiftCode>>; // picker → YYYY-MM-DD → shift
  rosterSites: Record<string, Record<string, SiteCode>>; // picker → date → site, when not their home site
  clocks: ClockEntry[];
  ubd: UbdSettings; // use-by date rules applied on top of the ERP
  rollout: RolloutPhase[]; // the delivery plan, step by step
  feedback: Feedback[]; // from pickers in the app
  training: Record<string, Record<string, number>>; // person → guide id → completed at
  costs: CostSettings; // prices for errors and late deliveries
}

/** Per tab / device (sessionStorage). */
interface Device {
  session: Session | null;
  deviceId: string;
  offline: boolean;
  outbox: Cmd[];
  lastBatch: Cmd[];
  localTasks: Record<string, PickTask>;
  user: string | null; // picker signed in on this iPad
  recent: string[]; // employee IDs recently signed in on this iPad
  failed: number; // wrong PINs in a row on this iPad
  lockedUntil: number; // sign-in locked after too many wrong PINs
  screen: Screen;
  tab: PickerTab;
  section: PickerSection;
  autoTime: boolean; // start/finish timestamps recorded automatically (manual buttons always work)
  taskId: string | null;
  sheetOpen: boolean;
  scanErr: boolean;
  badScan: string; // last barcode that didn't match
  bayErr: string; // last bay label that didn't match the line's location
  period: Period;
  filter: BoardFilter;
  site: SiteCode; // warehouse this iPad is registered to
  adminSite: SiteCode | 'all'; // site filter in the admin panel
}

type Data = Shared & Device & { toast: { msg: string; id: number } | null };

interface Actions {
  showToast(msg: string): void;
  clearToast(id: number): void;
  resetDemo(): void;
  // auth
  login(email: string, password: string): { ok: true; session: Session } | { ok: false; error: string };
  findPicker(badge: string): { ok: true; name: string } | { ok: false; error: string };
  badgeLogin(badge: string, pin: string): { ok: true } | { ok: false; error: string };
  logout(): void;
  // picker device
  pickerLogout(): void;
  setTab(t: PickerTab): void;
  setSection(s: PickerSection): void;
  setAutoTime(on: boolean): void;
  /** Start / pause / resume / finish a task straight from the task list. */
  taskAction(id: string, kind: 'start' | 'pause' | 'resume' | 'finish'): void;
  /** Act on one line of a task from the task list (quantity, mark picked, undo, flag). */
  lineAction(id: string, i: number, op: LineOp): void;
  /** Scan any carton: finds the open line it belongs to across the picker's tasks. */
  scanAny(code: string): { ok: true; taskId: string; line: number } | { ok: false; error: string };
  startTask(): void;
  goOffline(): void;
  goOnline(): void;
  toggleWifi(): void;
  replayLastBatch(): void;
  renewLease(): void;
  // picker task flow
  dispatch(kind: CmdKind, args?: Cmd['args']): boolean;
  openTask(id: string): void;
  backToTasks(): void;
  pause(): void;
  resume(): void;
  goto(i: number): void;
  next(): void;
  scan(): void;
  scanWrong(): void;
  scanBarcode(code: string): void;
  setQty(delta: number): void;
  confirm(): void;
  editLine(): void;
  ubdAdd(): void;
  ubdScan(): void;
  ubdSetDate(i: number, v: string): void;
  ubdQty(i: number, d: number): void;
  ubdRemove(i: number): void;
  openSheet(): void;
  closeSheet(): void;
  flag(reason: FlagReason): void;
  finish(): void;
  // supervisor
  setFilter(f: BoardFilter): void;
  moveUp(id: string): void;
  toggleUrgent(id: string): void;
  reassign(id: string, picker: string): void;
  checkTask(id: string, sig?: { name: string; image: string }): void;
  scanBay(code: string): void;
  hereAtBay(): void;
  signTask(id: string, role: SignRole, name: string, image: string): void;
  loadTask(id: string, driver: string, image: string): void;
  sendBack(id: string, reason: string): void;
  markDelivered(orderNo: string): void;
  rescheduleOrder(orderNo: string, run: RunCode, date: string): void;
  notifyCustomer(orderNo: string, note: string): void;
  setCosts(patch: Partial<CostSettings>): void;
  resolveDiscrepancy(id: string, mode: 'ok' | 'back'): void;
  releaseLease(taskId: string): void;
  simulateSecondDevice(taskId: string): void;
  // admin
  setMethod(m: PickMethod): void;
  setBenchmark(zone: ZoneCode, n: number): void;
  addUser(u: Omit<AppUser, 'id' | 'active' | 'badge' | 'homeSite' | 'sites'> & Partial<Pick<AppUser, 'homeSite' | 'sites'>>): string | null;
  updateUser(id: string, patch: Partial<AppUser>): void;
  toggleUserActive(id: string): void;
  togglePermission(role: Role, perm: Permission): void;
  addRole(name: string, copyFrom: Role): boolean;
  deleteRole(name: Role): void;
  addLocation(code: string, zone: ZoneCode, site: SiteCode): boolean;
  toggleLocation(code: string, site: SiteCode): void;
  // ERP + integration
  erpPull(quiet?: boolean): void;
  erpPush(quiet?: boolean): void;
  setAutoSync(on: boolean): void;
  setIntegrationMethod(m: IntegrationMethod): void;
  setIntegrationConfig(key: string, v: string): void;
  testConnection(): void;
  erpCreateOrder(customer: string, run: RunCode, lines: [string, number][], site?: SiteCode): string;
  erpToggleCustomerUbd(code: string): void;
  erpAddCustomer(c: { name: string; ubdRequired: boolean; site: SiteCode; run: RunCode; address?: string }): string | { error: string };
  erpResend(orderNo: string): void;
  erpSetStock(code: string, n: number, site?: SiteCode): void;
  erpDispatch(orderNo: string): void;
  // reports
  setPeriod(p: Period): void;
  // shifts
  setShift(name: string, date: string, code: ShiftCode | null, site?: SiteCode): void;
  setDeviceSite(site: SiteCode): void;
  setAdminSite(site: SiteCode | 'all'): void;
  copyWeek(monday: string): void;
  clockIn(): void;
  clockOut(): void;
  // task builder
  buildTasks(): void;
  // use-by date settings
  setUbdEnabled(on: boolean): void;
  setProductUbd(code: string, value: boolean | null): void;
  setCustomerUbd(code: string, value: boolean | null): void;
  // rollout
  updatePhase(id: string, patch: Partial<Pick<RolloutPhase, 'status' | 'owner' | 'start' | 'end'>>): void;
  togglePhaseItem(phaseId: string, itemId: string): void;
  addPhaseItem(phaseId: string, text: string): void;
  sendFeedback(category: FeedbackCategory, text: string, screen: string): boolean;
  setFeedbackStatus(id: string, status: FeedbackStatus, reply?: string): void;
  completeGuide(guideId: string, who?: string): void;
}

export type PickState = Data & Actions;

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

const DEVICE_KEYS: (keyof Device)[] = [
  'session', 'deviceId', 'offline', 'outbox', 'lastBatch', 'localTasks', 'user', 'recent', 'failed', 'lockedUntil',
  'screen', 'tab', 'section', 'autoTime', 'taskId', 'sheetOpen', 'scanErr', 'badScan', 'bayErr', 'period', 'filter', 'site', 'adminSite',
];

/** Pickers already on the floor when the demo starts (the signed-in demo picker clocks in themselves). */
function seedClocks(roster: Record<string, Record<string, ShiftCode>>, now = Date.now()): ClockEntry[] {
  const today = isoDay(now);
  const offsets: Record<string, number> = { 'Aaron K.': -4, 'Mei L.': 9, 'Tomás R.': -2, 'Jordan B.': 1, 'Sam W.': 14 };
  return Object.entries(offsets).flatMap(([who, off]) => {
    const code = roster[who]?.[today];
    if (!code) return [];
    const at = atTime(today, SHIFT_TYPES[code].start) + off * 60000;
    const site = SEED_USERS.find((u) => u.name === who)?.homeSite ?? DEFAULT_SITE;
    return at < now ? [{ id: `seed-${who}`, who, date: today, in: at, out: null, device: `iPad-${site === 'MAIN' ? 12 : site === 'NORTH' ? 31 : 52}`, site }] : [];
  });
}

type BuildIn = Pick<Shared, 'tasks' | 'board' | 'boardOrder' | 'imported' | 'customers'> & { orders: ErpOrder[] };

/**
 * Turn every open ERP order into pick tasks for `method`. Waiting rows on the board for the same
 * orders are replaced by the real task (keeping any picker already chosen for a single order).
 */
function applyBuild(s: BuildIn, method: PickMethod) {
  const open = openOrders(s.orders, s.imported, s.tasks);
  if (!open.length) return { tasks: s.tasks, board: s.board, boardOrder: s.boardOrder, built: 0, orders: 0 };
  const fresh = groupOrders(open, method, s.customers);
  const nos = new Set(open.map((o) => o.orderNo));
  const board = { ...s.board };
  const dropped: string[] = [];
  for (const id of s.boardOrder) {
    const b = board[id];
    const no = b ? boardOrderNo(b) : null;
    if (!no || !nos.has(no) || b.status !== 'waiting') continue;
    const t = fresh.find((x) => taskOrderNos(x).has(no));
    if (t && method === 'order' && b.picker) t.assignee = b.picker;
    delete board[id];
    dropped.push(id);
  }
  return { tasks: [...s.tasks, ...fresh], board, boardOrder: s.boardOrder.filter((id) => !dropped.includes(id)), built: fresh.length, orders: open.length };
}

const boardOrderNo = (b: BoardTask) => (b.label.startsWith('SO-') ? b.label.split(' · ')[0] : null);

/** Built tasks nobody has started yet: safe to regroup when the method or the order changes. */
const regroupable = (t: PickTask) => isBuilt(t) && t.status === 'assigned' && !t.lines.some((l) => l.done || l.flags.length);

const initialShared = (): Shared => {
  const orders = seedErpOrders();
  const roster = seedRoster();
  const seeded = applyBuild(
    {
      tasks: seedTasks(),
      board: Object.fromEntries(seedBoard.map((b) => [b.id, { ...b }])),
      boardOrder: seedBoard.map((b) => b.id),
      imported: seedImported(),
      customers: structuredClone(CUSTOMERS),
      orders,
    },
    'order',
  );
  const now = Date.now();
  return {
    rollout: seedRollout(),
    costs: { ...DEFAULT_COSTS },
    feedback: [
      { id: 'fb1', at: now - 3 * 864e5, who: 'Mei L.', site: 'MAIN', category: 'slow', screen: 'Pick', text: 'Scanning the yoghurt labels takes two or three tries in the dairy chiller.', status: 'planned', reply: 'Trialling a brighter scanner setting this week.' },
      { id: 'fb2', at: now - 2 * 864e5, who: 'Priya S.', site: 'MAIN', category: 'idea', screen: 'Task list', text: 'Show the next location on the lock screen so I don’t have to open the task.', status: 'new' },
      { id: 'fb3', at: now - 864e5, who: 'Priya S.', site: 'MAIN', category: 'confusing', screen: 'Use-by dates', text: 'Not obvious that two batches need two separate dates.', status: 'fixed', reply: 'Added an “Add another batch” hint under the date field.' },
      { id: 'fb4', at: now - 5 * 3600e3, who: 'Mei L.', site: 'WEST', category: 'bug', screen: 'Dashboard', text: 'The truck countdown showed the Main warehouse runs while I was at West.', status: 'fixed', reply: 'The shift board now shows runs for the warehouse your iPad is at.' },
    ],
    training: {
      'Priya S.': { 'g-signin': now - 6 * 864e5, 'g-pick': now - 6 * 864e5 },
      'Mei L.': { 'g-signin': now - 7 * 864e5, 'g-pick': now - 7 * 864e5, 'g-ubd': now - 7 * 864e5, 'g-flag': now - 7 * 864e5, 'g-offline': now - 7 * 864e5, 'g-finish': now - 7 * 864e5 },
      'Aaron K.': { 'g-signin': now - 2 * 864e5 },
    },
    ubd: { enabled: true, products: {}, customers: {} },
    rosterSites: seedRosterSites(roster),
    roster,
    clocks: seedClocks(roster),
    method: 'order',
    tasks: seeded.tasks,
    board: seeded.board,
    boardOrder: seeded.boardOrder,
    urgent: {},
    discrepancies: seedDiscrepancies.map((d) => ({ ...d })),
    liveDiscrepancies: [],
    lastSync: Date.now() - 38000,
    customers: structuredClone(CUSTOMERS),
    benchmarks: { ...BENCHMARKS },
    events: seedEvents(),
    users: SEED_USERS.map((u) => ({ ...u })),
    roles: structuredClone(DEFAULT_ROLES),
    locations: seedLocations(),
    stock: seedStock(),
    processedOps: [],
    imported: seedImported(),
    pushed: {},
    conflicts: [],
    syncLog: [
      { id: uid(), at: Date.now() - 38000, dir: 'pull', entity: 'orders', ok: true, text: 'Scheduled pull · 128 orders checked · 0 new · 2 duplicates skipped' },
    ],
    erp: {
      orders,
      customers: structuredClone(CUSTOMERS),
      stock: seedStock(),
      resent: [],
      method: 'db',
      config: { host: 'erp-db.internal', database: 'ERP_LIVE', views: 'vw_pick_orders, vw_stock', user: 'pickflow_ro', schedule: '30', writeback: 'Staging table pf_pick_results' },
      autoSync: true,
      lastPull: Date.now() - 38000,
      lastPush: Date.now() - 38000,
    },
  };
};

const initialDevice = (): Device => ({
  session: null,
  deviceId: `iPad-${String(10 + Math.floor(Math.random() * 89))}`,
  offline: false,
  outbox: [],
  lastBatch: [],
  localTasks: {},
  user: null,
  recent: [],
  failed: 0,
  lockedUntil: 0,
  screen: 'login',
  tab: 'pick',
  section: 'dashboard',
  autoTime: true,
  taskId: null,
  sheetOpen: false,
  scanErr: false,
  badScan: '',
  bayErr: '',
  period: 'today',
  filter: 'all',
  site: DEFAULT_SITE,
  adminSite: 'all',
});

/** A few earlier events from other staff so the audit trail isn't empty at the start of the demo. */
function seedEvents(): PickEvent[] {
  const now = Date.now();
  const rows: [string, PickEvent['type'], Record<string, unknown>, number][] = [
    ['Aaron K.', 'login', { device: 'iPad-02' }, 196],
    ['Aaron K.', 'task_start', { text: 'SO-48201 · Bluebird Bistro' }, 190],
    ['Aaron K.', 'pick', { code: 'DG2140', qty: 4, req: 4, manual: false }, 184],
    ['Tomás R.', 'flag', { code: 'FZ3307', reason: 'Out of stock' }, 96],
    ['Sam W.', 'flag', { code: 'DA0522', reason: 'Damaged stock' }, 61],
    ['Mei L.', 'task_finish', { text: 'SO-48205 · Harbourside Café' }, 42],
    ['Dana M.', 'reassign', { text: 'Run 4 – CBD (consolidated) assigned to Aaron K.' }, 27],
    // Last bay check-ins: where each picker is now, plus a couple of picking errors that are costed in reports.
    ['Tomás R.', 'scan_mismatch', { expected: 'DG2140', got: 'DG2266', site: 'NORTH' }, 18],
    ['Sam W.', 'bay_mismatch', { code: 'DA0522', bay: 'DA-02-B3', got: 'DA-03-A2', site: 'WEST' }, 14],
    ['Jordan B.', 'bay_ok', { code: 'CH1488', bay: 'CH-02-A1', site: 'NORTH' }, 6],
    ['Tomás R.', 'bay_ok', { code: 'DG2140', bay: 'DG-05-A2', site: 'NORTH' }, 4],
    ['Mei L.', 'bay_ok', { code: 'DA0522', bay: 'DA-02-B3', site: 'MAIN' }, 3],
    ['Sam W.', 'bay_ok', { code: 'DA0630', bay: 'DA-03-A2', site: 'WEST' }, 2],
  ];
  return rows.map(([who, type, detail, min], i) => ({ id: `seed-${i}`, at: now - min * 60000, who, type, detail, synced: true }));
}

/* ================= Helpers ================= */

const toast = (msg: string) => ({ toast: { msg, id: Date.now() + Math.random() } });
const cap = <T,>(a: T[], n: number) => (a.length > n ? a.slice(a.length - n) : a);

/** Name of whoever is signed in on the dashboard (for audit entries). */
const actor = (s: Data) => s.session?.name ?? 'System';

const evStaff = (s: Data, type: PickEvent['type'], text: string) => ({
  events: [...s.events, { id: uid(), at: Date.now(), who: actor(s), type, detail: { text }, synced: true }],
});

const logSync = (s: Data, dir: SyncLogEntry['dir'], entity: string, ok: boolean, text: string) => ({
  syncLog: cap([...s.syncLog, { id: uid(), at: Date.now(), dir, entity, ok, text }], 200),
});

/** The task the picker has open: the device's offline copy wins over the server copy. */
const curTask = (s: Data) => (s.taskId ? s.localTasks[s.taskId] ?? s.tasks.find((t) => t.id === s.taskId) ?? null : null);

/* ================= Command reducer =================
 * Every picker action is a Cmd. The same pure reducer runs on the device (offline, optimistic)
 * and on the "server" (online, or when the outbox is replayed). Event IDs = command IDs, so a
 * replayed command can be recognised and ignored. */

interface Slice {
  tasks: PickTask[];
  stock: StockBySite;
  liveDiscrepancies: Discrepancy[];
  events: PickEvent[];
  customers: Record<string, Customer>;
}
interface Out {
  slice: Slice;
  toast?: string;
  ui?: Partial<Pick<Device, 'screen' | 'scanErr' | 'sheetOpen' | 'bayErr'>>;
}

const sliceOf = (s: Data): Slice => ({
  tasks: s.tasks,
  stock: s.stock,
  liveDiscrepancies: s.liveDiscrepancies,
  events: s.events,
  customers: s.customers,
});

export function reduceCmd(sl: Slice, c: Cmd, synced: boolean): Out {
  const ti = sl.tasks.findIndex((t) => t.id === c.taskId);
  if (ti < 0) return { slice: sl };
  const t = structuredClone(sl.tasks[ti]);
  const l = t.lines[t.idx];
  const p = PRODUCTS[l.code];
  let stock = sl.stock;
  let live = sl.liveDiscrepancies;
  let events = sl.events;
  let msg: string | undefined;
  const ui: Out['ui'] = {};
  const log = (type: PickEvent['type'], detail: Record<string, unknown> = {}) => {
    events = [...events, { id: c.opId, at: c.at, who: c.who, type, detail: { task: t.id, text: t.title, ...detail }, synced }];
  };
  const disc = (text: string, id: string) => {
    live = [...live.filter((d) => d.id !== id), { id, task: t.title, who: c.who, text, status: 'open' }];
  };
  t.lease = { device: c.device, picker: c.who, expiresAt: c.at + LEASE_MS };
  const a = c.args ?? {};

  switch (c.kind) {
    case 'start':
      if (t.status !== 'assigned') break;
      t.status = 'active';
      t.activeSince = c.at;
      t.startedAt = t.startedAt || c.at;
      log('task_start', { mode: a.v === 'auto' ? 'auto' : 'manual' });
      break;
    case 'resume':
      if (t.status !== 'paused') break;
      t.status = 'active';
      t.activeSince = c.at;
      log('task_resume', { mode: a.v === 'auto' ? 'auto' : 'manual' });
      break;
    case 'pause':
      if (t.status !== 'active') break;
      t.status = 'paused';
      t.elapsed += c.at - t.activeSince;
      log('task_pause');
      break;
    case 'scan':
      l.scan = 'ok';
      ui.scanErr = false;
      log('scan_ok', { code: l.code, barcode: p.barcode });
      break;
    case 'bay': {
      // Check-in at the bay: the scanned label must match the line's location (or "I'm here" when scanning isn't required).
      const manual = a.reason === 'manual';
      const got = (a.v ?? '').trim().toUpperCase();
      if (manual || got === p.location) {
        l.bayAt = c.at;
        l.bayManual = manual;
        ui.bayErr = '';
        log('bay_ok', { code: l.code, bay: p.location, manual });
      } else {
        ui.bayErr = got;
        log('bay_mismatch', { code: l.code, bay: p.location, got });
        msg = `Wrong bay: ${got || 'nothing scanned'}. Go to ${p.location}.`;
      }
      break;
    }
    case 'scanWrong':
      ui.scanErr = true;
      log('scan_mismatch', { expected: l.code, got: Object.keys(PRODUCTS).find((k) => PRODUCTS[k].barcode === a.v) ?? a.v ?? '' });
      break;
    case 'setQty':
      if (!l.done) l.qty = Math.max(0, l.qty + (a.d ?? 0));
      break;
    case 'confirm': {
      if (t.status !== 'active' || l.done || l.qty > l.req) return { slice: sl };
      const short = l.req - l.qty;
      l.done = true;
      l.picked = l.qty;
      l.manual = l.scan !== 'ok';
      l.flags = l.flags.filter((f) => !f.startsWith('Short'));
      const discId = `L-${t.id}-${l.code}-short`;
      if (short > 0) {
        l.flags.push(`Short ${short}`);
        disc(`${p.name}: picked ${l.qty} of ${l.req} CTN. Short ${short} at ${p.location}.`, discId);
      } else live = live.filter((d) => d.id !== discId);
      stock = { ...stock, [t.site]: { ...stock[t.site], [l.code]: (stock[t.site]?.[l.code] ?? 0) - l.qty } };
      const stay = needsUbd(l, sl.customers) && !ubdOk(l, sl.customers);
      if (!stay) {
        const n = nextOpenLine(t);
        if (n >= 0) t.idx = n;
      }
      ui.scanErr = false;
      ui.bayErr = '';
      log('pick', { code: l.code, qty: l.qty, req: l.req, manual: l.manual });
      msg = short > 0 ? `Short ${short} CTN flagged · supervisor notified` : stay ? 'Picked · now add the use-by dates for this line' : undefined;
      break;
    }
    case 'editLine':
      if (!l.done) break;
      stock = { ...stock, [t.site]: { ...stock[t.site], [l.code]: (stock[t.site]?.[l.code] ?? 0) + (l.picked ?? 0) } };
      l.done = false;
      l.qty = l.picked ?? l.qty;
      l.picked = null;
      break;
    case 'ubdAdd':
      l.ubd.push({ date: '', qty: Math.max(0, ubdTarget(l) - ubdSum(l)) });
      break;
    case 'ubdScan': {
      const rem = ubdTarget(l) - ubdSum(l);
      if (rem <= 0) {
        msg = 'Every carton on this line already has a use-by date';
        break;
      }
      l.ubd.push({ date: a.date ?? '', qty: rem });
      log('ubd_scan', { code: l.code, date: a.date, qty: rem });
      msg = `GS1-128 label read · use-by ${a.date} · ${rem} CTN`;
      break;
    }
    case 'ubdSetDate':
      if (l.ubd[a.i ?? -1]) {
        l.ubd[a.i!].date = a.v ?? '';
        log('ubd_entry', { code: l.code, date: a.v });
      }
      break;
    case 'ubdQty':
      if (l.ubd[a.i ?? -1]) l.ubd[a.i!].qty = Math.max(0, (Number(l.ubd[a.i!].qty) || 0) + (a.d ?? 0));
      break;
    case 'ubdRemove':
      if (l.ubd[a.i ?? -1]) l.ubd.splice(a.i!, 1);
      break;
    case 'flag': {
      const reason = (a.reason ?? 'sup') as FlagReason;
      const shortBy = l.req - l.qty;
      const label = reason === 'short' && shortBy > 0 ? `Short ${shortBy}` : FLAG_LABEL[reason];
      const text: Record<FlagReason, string> = {
        oos: `${p.name}: picked 0 of ${l.req} CTN. Out of stock at ${p.location}.`,
        dmg: `${p.name}: damaged stock at ${p.location}. Check before dispatch.`,
        short: shortBy > 0 ? `${p.name}: short ${shortBy} CTN at ${p.location}.` : `${p.name}: stock short at ${p.location}.`,
        sub: `${p.name}: substitution needed (${l.req} CTN required).`,
        sup: `${p.name}: picker asked for a supervisor at ${p.location}.`,
      };
      if (!l.flags.includes(label)) l.flags.push(label);
      if (reason === 'oos') {
        l.done = true;
        l.qty = 0;
        l.picked = 0;
        l.manual = l.scan !== 'ok';
        l.ubd = [];
        const n = nextOpenLine(t);
        if (n >= 0) t.idx = n;
      }
      disc(text[reason], `F-${c.opId}`);
      ui.sheetOpen = false;
      ui.scanErr = false;
      log('flag', { code: l.code, reason: label });
      msg = `Flagged: ${label} · supervisor notified`;
      break;
    }
    case 'finish':
      if (finishBlockers(t, sl.customers).length) return { slice: sl };
      if (t.status === 'active') t.elapsed += c.at - t.activeSince;
      t.status = 'done';
      t.finishedAt = c.at;
      t.lease = null;
      ui.screen = 'summary';
      ui.sheetOpen = false;
      log('task_finish', { mode: a.v === 'auto' ? 'auto' : 'manual' });
      break;
  }

  const tasks = [...sl.tasks];
  tasks[ti] = t;
  return { slice: { ...sl, tasks, stock, liveDiscrepancies: live, events }, toast: msg, ui };
}

/** Replay a batch of commands on the server state with duplicate and lock checks. */
function replay(s: Data, batch: Cmd[]) {
  let sl = sliceOf(s);
  const processed = new Set(s.processedOps);
  let applied = 0;
  let dup = 0;
  const conflicts: Conflict[] = [];
  const now = Date.now();
  for (const c of batch) {
    if (processed.has(c.opId)) {
      dup++;
      continue;
    }
    const t = sl.tasks.find((x) => x.id === c.taskId);
    const block = t ? leaseBlock(t, c.device, c.who, now) : 'The task no longer exists.';
    if (block) {
      conflicts.push({ id: uid(), at: now, device: c.device, who: c.who, taskId: c.taskId, text: `${c.kind} rejected: ${block}` });
      continue;
    }
    sl = reduceCmd(sl, c, true).slice;
    processed.add(c.opId);
    applied++;
  }
  return { sl, processed: cap([...processed], 2000), applied, dup, conflicts };
}

/** Cartons picked in PickFlow but not yet pushed to the ERP, per product. */
const unpushed = (s: Data) => {
  const out: Partial<Record<SiteCode, Record<string, number>>> = {};
  for (const t of s.tasks)
    for (const l of t.lines) {
      const cur = l.done ? l.picked ?? 0 : 0;
      const d = cur - (s.pushed[`${t.id}:${l.code}`] ?? 0);
      if (d) {
        const m = (out[t.site] ??= {});
        m[l.code] = (m[l.code] ?? 0) + d;
      }
    }
  return out;
};

const orderNoOf = boardOrderNo;

/* ================= Split storage: shared → localStorage, device → sessionStorage ================= */

const STORE_KEY = 'pickflow';
const splitStorage: StateStorage = {
  getItem: (name) => {
    const shared = localStorage.getItem(name);
    const dev = sessionStorage.getItem(`${name}:device`);
    if (!shared && !dev) return null;
    const a = shared ? JSON.parse(shared) : { state: {} };
    const b = dev ? JSON.parse(dev) : { state: {} };
    return JSON.stringify({ state: { ...a.state, ...b.state }, version: a.version ?? b.version });
  },
  setItem: (name, value) => {
    const { state, version } = JSON.parse(value);
    const shared: Record<string, unknown> = {};
    const dev: Record<string, unknown> = {};
    for (const k of Object.keys(state)) ((DEVICE_KEYS as string[]).includes(k) ? dev : shared)[k] = state[k];
    localStorage.setItem(name, JSON.stringify({ state: shared, version }));
    sessionStorage.setItem(`${name}:device`, JSON.stringify({ state: dev, version }));
  },
  removeItem: (name) => {
    localStorage.removeItem(name);
    sessionStorage.removeItem(`${name}:device`);
  },
};

/* ================= Store ================= */

export const useStore = create<PickState>()(
  persist(
    (set, get) => {
      /** Navigation inside a task (no command, no sync needed). */
      const navTask = (fn: (t: PickTask) => void) =>
        set((s) => {
          const t = curTask(s);
          if (!t) return {};
          const c = structuredClone(t);
          fn(c);
          return s.localTasks[c.id]
            ? { localTasks: { ...s.localTasks, [c.id]: c }, scanErr: false, sheetOpen: false, bayErr: '' }
            : { tasks: s.tasks.map((x) => (x.id === c.id ? { ...x, idx: c.idx } : x)), scanErr: false, sheetOpen: false, bayErr: '' };
        });

      /** Make `id` the current task if this iPad may work on it (one task, one iPad). */
      const select = (id: string): PickTask | null => {
        const s = get();
        const t = s.localTasks[id] ?? s.tasks.find((x) => x.id === id);
        if (!t) return null;
        if (t.site !== s.site) {
          set(toast(`This task is picked at ${SITES[t.site].name}. Open it on an iPad there.`));
          return null;
        }
        const server = s.tasks.find((x) => x.id === id);
        const block = server && s.user && !s.localTasks[id] && t.status !== 'done' ? leaseBlock(server, s.deviceId, s.user, Date.now()) : null;
        if (block) {
          set({
            conflicts: cap([...s.conflicts, { id: uid(), at: Date.now(), device: s.deviceId, who: s.user ?? '', taskId: id, text: `open blocked: ${block}` }], 100),
            ...toast(block),
          });
          return null;
        }
        if (s.taskId !== id) set({ taskId: id, scanErr: false, sheetOpen: false });
        return t;
      };

      /** Picking needs a running timer. In auto mode the first pick starts (or resumes) the task for you. */
      const ensureActive = (): boolean => {
        const s = get();
        const t = curTask(s);
        if (!t || t.status === 'done') return false;
        if (t.status === 'active') return true;
        if (!s.autoTime) {
          set(toast(t.status === 'assigned' ? 'Tap Start first · manual timing is on' : 'Tap Resume first · manual timing is on'));
          return false;
        }
        const ok = get().dispatch(t.status === 'assigned' ? 'start' : 'resume', { v: 'auto' });
        if (ok && t.status === 'assigned') set(toast(`Task started automatically · ${new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}`));
        return ok;
      };

      /** When Settings require it, a line can't be confirmed until the picker has checked in at its bay. */
      const bayGate = (): boolean => {
        const s = get();
        const t = curTask(s);
        if (!t) return false;
        const l = t.lines[t.idx];
        if (s.costs.bayScan === 'required' && !l.bayAt) {
          set(toast(`Scan the bay label at ${PRODUCTS[l.code].location} first`));
          return false;
        }
        return true;
      };

      /** In auto mode the task finishes (and is timestamped) as soon as nothing blocks it. */
      const autoFinish = () => {
        const s = get();
        const t = curTask(s);
        if (!s.autoTime || !t || t.status !== 'active' || finishBlockers(t, s.customers).length) return;
        if (get().dispatch('finish', { v: 'auto' })) set(toast('All lines picked · task finished and timestamped automatically'));
      };

      return {
        ...initialShared(),
        ...initialDevice(),
        toast: null,

        showToast: (msg) => set(toast(msg)),
        clearToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : {})),
        resetDemo: () => {
          setProductUbdOverrides({});
          set((s) => ({ ...initialShared(), ...initialDevice(), session: s.session, deviceId: s.deviceId, ...toast('Data reset') }));
        },

        /* ----- auth ----- */
        login: (email, password) => {
          const s = get();
          const u = s.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
          if (!u || u.password !== password) return { ok: false, error: 'Email or password is incorrect.' };
          if (!u.active) return { ok: false, error: 'This account has been deactivated. Ask an admin.' };
          const perms = s.roles[u.role] ?? [];
          // The admin panel is for office staff; pickers sign in on the picker app with their PIN.
          if (!perms.some((p) => p !== 'tasks.pick' && p !== 'tasks.flag' && p !== 'ubd.enter'))
            return { ok: false, error: 'This account is for the picker app. Sign in there with your PIN.' };
          const session = { name: u.name, role: u.role };
          set({
            session,
            events: [...s.events, { id: uid(), at: Date.now(), who: u.name, type: 'login', detail: { device: 'Admin panel' }, synced: true }],
          });
          return { ok: true, session };
        },
        findPicker: (badge) => {
          const s = get();
          const id = badge.replace(/\D/g, '');
          const u = s.users.find((x) => x.badge === id);
          if (!id) return { ok: false, error: 'Enter your employee ID or scan your badge.' };
          if (!u) return { ok: false, error: `No employee with ID ${id}.` };
          if (!u.active) return { ok: false, error: 'This account is deactivated. See your supervisor.' };
          if (!(s.roles[u.role] ?? []).includes('tasks.pick')) return { ok: false, error: 'This ID can’t use the picker app. Use the admin panel.' };
          if (!(u.sites ?? [u.homeSite]).includes(s.site))
            return { ok: false, error: `${u.name} isn’t set up to work at ${SITES[s.site].name}. Ask a supervisor to add this site.` };
          return { ok: true, name: u.name };
        },
        badgeLogin: (badge, pin) => {
          const s = get();
          const now = Date.now();
          if (s.lockedUntil > now) return { ok: false, error: `Too many attempts. Try again in ${Math.ceil((s.lockedUntil - now) / 1000)} s.` };
          const found = get().findPicker(badge);
          if (!found.ok) return found;
          const u = s.users.find((x) => x.name === found.name)!;
          if (u.pin !== pin) {
            const failed = s.failed + 1;
            if (failed >= 5) {
              set({ failed: 0, lockedUntil: now + 60_000 });
              return { ok: false, error: 'Too many wrong PINs. Sign-in is locked for 60 seconds.' };
            }
            set({ failed });
            return { ok: false, error: `Incorrect PIN · ${5 - failed} attempt${5 - failed === 1 ? '' : 's'} left` };
          }
          set({
            user: u.name,
            screen: 'tasks',
            failed: 0,
            lockedUntil: 0,
            recent: [u.badge, ...s.recent.filter((b) => b !== u.badge)].slice(0, 3),
            events: [...s.events, { id: uid(), at: now, who: u.name, type: 'login', detail: { device: s.deviceId }, synced: !s.offline }],
            ...toast(`Signed in · ${u.name}`),
          });
          return { ok: true };
        },
        logout: () => set({ session: null }),

        /* ----- picker device ----- */
        pickerLogout: () => {
          const s = get();
          const t = curTask(s);
          if (t?.status === 'active') get().dispatch('pause');
          set(() => ({
            user: null,
            screen: 'login',
            taskId: null,
            sheetOpen: false,
            scanErr: false,
          }));
        },
        setTab: (tab) => set({ tab }),
        goOffline: () => set({ offline: true, ...toast('Offline · picks are saved on this iPad and sync when Wi-Fi returns') }),
        goOnline: () => {
          const s = get();
          if (!s.offline) return;
          const { sl, processed, applied, dup, conflicts } = replay(s, s.outbox);
          set({
            ...sl,
            processedOps: processed,
            outbox: [],
            localTasks: {},
            lastBatch: s.outbox,
            offline: false,
            lastSync: Date.now(),
            conflicts: cap([...s.conflicts, ...conflicts], 100),
            liveDiscrepancies: [
              ...sl.liveDiscrepancies,
              ...conflicts.map((c) => ({ id: `C-${c.id}`, task: c.taskId, who: c.who, text: `Offline change from ${c.device} needs review: ${c.text}`, status: 'open' as const })),
            ],
            ...logSync(s, 'device', s.deviceId, conflicts.length === 0, `Reconnected · ${applied} change${applied === 1 ? '' : 's'} applied · ${dup} duplicate${dup === 1 ? '' : 's'} ignored · ${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'}`),
            ...toast(
              conflicts.length
                ? `Back online · ${applied} synced · ${conflicts.length} change(s) sent to the supervisor for review`
                : `Back online · ${applied} change${applied === 1 ? '' : 's'} synced · 0 duplicates`,
            ),
          });
        },
        toggleWifi: () => (get().offline ? get().goOnline() : get().goOffline()),
        replayLastBatch: () => {
          const s = get();
          if (!s.lastBatch.length) return set(toast('Nothing to re-send'));
          const { sl, processed, applied, dup } = replay(s, s.lastBatch);
          set({
            ...sl,
            processedOps: processed,
            ...logSync(s, 'device', s.deviceId, true, `Re-sent ${s.lastBatch.length} commands (lost acknowledgement) · ${dup} duplicates ignored · ${applied} applied`),
            ...toast(`Re-sent ${s.lastBatch.length} commands · ${dup} recognised as duplicates and ignored`),
          });
        },
        renewLease: () =>
          set((s) => {
            const t = s.tasks.find((x) => x.id === s.taskId);
            if (s.offline || !t || t.status !== 'active' || t.lease?.device !== s.deviceId) return {};
            return { tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, lease: { ...x.lease!, expiresAt: Date.now() + LEASE_MS } } : x)) };
          }),

        /* ----- commands ----- */
        dispatch: (kind, args) => {
          const s = get();
          const t = curTask(s);
          if (!t || !s.user) return false;
          const c: Cmd = { opId: uid(), at: Date.now(), device: s.deviceId, who: s.user, taskId: t.id, kind, args };
          if (s.offline) {
            if (kind === 'start') {
              set(toast('No Wi-Fi: new tasks need a connection so two pickers can’t take the same task. Continue a task already on this iPad.'));
              return false;
            }
            const server = s.tasks.find((x) => x.id === t.id)!;
            const block = s.localTasks[t.id] ? null : leaseBlock(server, s.deviceId, s.user, c.at);
            if (block) {
              set(toast(block));
              return false;
            }
            const r = reduceCmd({ tasks: [t], stock: s.stock, liveDiscrepancies: [], events: [], customers: s.customers }, c, false);
            set({ localTasks: { ...s.localTasks, [t.id]: r.slice.tasks[0] }, outbox: [...s.outbox, c], ...r.ui, ...(r.toast ? toast(r.toast) : {}) });
            return true;
          }
          const server = s.tasks.find((x) => x.id === t.id)!;
          const block = leaseBlock(server, s.deviceId, s.user, c.at);
          if (block) {
            set({
              conflicts: cap([...s.conflicts, { id: uid(), at: c.at, device: s.deviceId, who: s.user, taskId: t.id, text: `${kind} blocked: ${block}` }], 100),
              ...toast(block),
            });
            return false;
          }
          const r = reduceCmd(sliceOf(s), c, true);
          set({ ...r.slice, processedOps: cap([...s.processedOps, c.opId], 2000), lastSync: c.at, ...r.ui, ...(r.toast ? toast(r.toast) : {}) });
          return true;
        },
        openTask: (id) => {
          const s = get();
          const t = s.localTasks[id] ?? s.tasks.find((x) => x.id === id);
          if (!t) return;
          if (t.site !== s.site) return set(toast(`This task is picked at ${SITES[t.site].name}. Open it on an iPad there.`));
          if (t.status === 'done') return set({ taskId: id, screen: 'summary', section: 'pick' });
          // One task, one iPad: don't even open a task another device is holding.
          const server = s.tasks.find((x) => x.id === id);
          const block = server && s.user && !s.localTasks[id] ? leaseBlock(server, s.deviceId, s.user, Date.now()) : null;
          if (block) {
            set({
              conflicts: cap([...s.conflicts, { id: uid(), at: Date.now(), device: s.deviceId, who: s.user ?? '', taskId: id, text: `open blocked: ${block}` }], 100),
              ...toast(block),
            });
            return;
          }
          set({ taskId: id, scanErr: false, sheetOpen: false, tab: 'pick', section: 'pick' });
          // Auto timing: opening a task starts the clock. Manual timing: the picker taps Start.
          const auto = s.autoTime && t.status !== 'active';
          const ok = auto ? get().dispatch(t.status === 'assigned' ? 'start' : 'resume', { v: 'auto' }) : true;
          set(ok ? { screen: 'task' } : { screen: 'tasks', taskId: null, section: 'tasks' });
        },
        backToTasks: () => {
          const t = curTask(get());
          if (t?.status === 'active' && get().dispatch('pause')) set(toast('Task paused · the timer stops until you resume'));
          set({ screen: 'tasks', section: 'tasks', sheetOpen: false, scanErr: false });
        },
        pause: () => void get().dispatch('pause'),
        resume: () => void get().dispatch('resume'),
        startTask: () => void get().dispatch('start'),
        setSection: (section) => set({ section, sheetOpen: false }),
        setAutoTime: (autoTime) =>
          set({ autoTime, ...toast(autoTime ? 'Auto timing on · tasks start on the first pick and finish on the last' : 'Manual timing · use Start, Pause and Finish yourself') }),
        taskAction: (id, kind) => {
          if (!select(id)) return;
          const msg = { start: 'Task started · time recorded', pause: 'Paused · the timer has stopped', resume: 'Resumed', finish: 'Task finished · time recorded' }[kind];
          if (get().dispatch(kind)) set(toast(msg));
        },
        lineAction: (id, i, op) => {
          const t = select(id);
          if (!t || !t.lines[i]) return;
          if (t.idx !== i) get().goto(i);
          const l = t.lines[i];
          if (op === 'flag') return set({ sheetOpen: true });
          if (op === 'plus' || op === 'minus') return void get().dispatch('setQty', { d: op === 'plus' ? 1 : -1 });
          if (op === 'edit') return void get().dispatch('editLine');
          if (l.qty > l.req) return set(toast(`Over by ${l.qty - l.req} CTN · reduce the quantity first`));
          if (!bayGate()) return;
          if (!ensureActive()) return;
          get().dispatch('confirm');
          autoFinish();
        },
        scanAny: (code) => {
          const s = get();
          const v = code.replace(/\s/g, '');
          if (!v) return { ok: false, error: 'Scan or type a barcode.' };
          const product = Object.keys(PRODUCTS).find((k) => PRODUCTS[k].barcode === v || k === v.toUpperCase());
          if (!product) return { ok: false, error: `Barcode ${v} isn’t a product PickFlow knows.` };
          const mine = s.tasks.filter((t) => t.assignee === s.user && t.site === s.site && inPlay(t, s.method)).map((t) => s.localTasks[t.id] ?? t);
          // Prefer the task already open on this iPad, then any open task.
          const order = [...mine.filter((t) => t.id === s.taskId), ...mine.filter((t) => t.id !== s.taskId)];
          for (const t of order) {
            if (t.status === 'done') continue;
            const i = t.lines.findIndex((l) => l.code === product && !l.done);
            if (i < 0) continue;
            if (!select(t.id)) return { ok: false, error: 'That task is open on another iPad.' };
            get().goto(i);
            if (s.autoTime && !ensureActive()) return { ok: false, error: 'Could not start the task.' };
            set({ badScan: '' });
            get().dispatch('scan');
            set({ screen: 'task', tab: 'pick', section: 'pick' });
            return { ok: true, taskId: t.id, line: i };
          }
          return { ok: false, error: `${PRODUCTS[product].name} isn’t on any of your open lines.` };
        },
        goto: (i) => navTask((t) => void (t.idx = i)),
        next: () =>
          navTask((t) => {
            const n = nextOpenLine(t);
            t.idx = n >= 0 ? n : (t.idx + 1) % t.lines.length;
          }),
        scan: () => void get().dispatch('scan'),
        scanWrong: () => void get().dispatch('scanWrong'),
        scanBarcode: (code) => {
          const t = curTask(get());
          if (!t) return;
          const v = code.replace(/\s/g, '');
          // An empty submit is the scanner trigger reading the carton in front of the picker.
          if (!v || v === PRODUCTS[t.lines[t.idx].code].barcode) {
            set({ badScan: '' });
            get().dispatch('scan');
          } else {
            set({ badScan: v });
            get().dispatch('scanWrong', { v });
          }
        },
        setQty: (d) => void get().dispatch('setQty', { d }),
        confirm: () => {
          if (!bayGate()) return;
          if (!ensureActive()) return;
          get().dispatch('confirm');
          autoFinish();
        },
        editLine: () => void get().dispatch('editLine'),
        ubdAdd: () => void get().dispatch('ubdAdd'),
        ubdScan: () => void get().dispatch('ubdScan', { date: isoDatePlus(6 + Math.floor(Math.random() * 20)) }),
        ubdSetDate: (i, v) => void get().dispatch('ubdSetDate', { i, v }),
        ubdQty: (i, d) => void get().dispatch('ubdQty', { i, d }),
        ubdRemove: (i) => void get().dispatch('ubdRemove', { i }),
        openSheet: () => set({ sheetOpen: true }),
        closeSheet: () => set({ sheetOpen: false }),
        flag: (reason) => {
          get().dispatch('flag', { reason });
          if (reason === 'oos') autoFinish();
        },
        finish: () => void get().dispatch('finish'),

        /* ----- task builder ----- */
        buildTasks: () =>
          set((s) => {
            const b = applyBuild({ ...s, orders: s.erp.orders }, s.method);
            if (!b.built) return toast('No ERP orders waiting for a task');
            const text = `Built ${b.built} ${METHOD_LABEL[s.method].toLowerCase()} task${b.built === 1 ? '' : 's'} from ${b.orders} ERP order${b.orders === 1 ? '' : 's'}`;
            return { tasks: b.tasks, board: b.board, boardOrder: b.boardOrder, ...evStaff(s, 'erp_sync', text), ...toast(`${text} · allocate them to pickers`) };
          }),

        /* ----- rollout ----- */
        updatePhase: (id, patch) =>
          set((s) => {
            const ph = s.rollout.find((p) => p.id === id);
            if (!ph) return {};
            const what = patch.status ? `status → ${patch.status.replace('_', ' ')}` : Object.keys(patch).join(', ');
            return { rollout: s.rollout.map((p) => (p.id === id ? { ...p, ...patch } : p)), ...evStaff(s, 'setting', `Rollout · ${ph.title}: ${what}`) };
          }),
        togglePhaseItem: (phaseId, itemId) =>
          set((s) => ({
            rollout: s.rollout.map((p) =>
              p.id !== phaseId ? p : { ...p, checklist: p.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) },
            ),
          })),
        addPhaseItem: (phaseId, text) =>
          set((s) => {
            const t = text.trim();
            if (!t) return {};
            return { rollout: s.rollout.map((p) => (p.id !== phaseId ? p : { ...p, checklist: [...p.checklist, { id: uid(), text: t, done: false }] })) };
          }),
        sendFeedback: (category, text, screen) => {
          const s = get();
          const t = text.trim();
          if (!s.user || t.length < 3) return false;
          set({
            feedback: [{ id: uid(), at: Date.now(), who: s.user, site: s.site, category, screen, text: t, status: 'new' }, ...s.feedback],
            ...toast('Thanks · your supervisor will see this straight away'),
          });
          return true;
        },
        setFeedbackStatus: (id, status, reply) =>
          set((s) => ({
            feedback: s.feedback.map((f) => (f.id === id ? { ...f, status, reply: reply === undefined ? f.reply : reply.trim() || undefined } : f)),
          })),
        completeGuide: (guideId, who) =>
          set((s) => {
            const name = who ?? s.user ?? s.session?.name;
            if (!name) return {};
            const mine = { ...(s.training[name] ?? {}) };
            if (mine[guideId]) delete mine[guideId];
            else mine[guideId] = Date.now();
            return { training: { ...s.training, [name]: mine } };
          }),

        /* ----- use-by date settings ----- */
        setUbdEnabled: (enabled) =>
          set((s) => {
            const ubd = { ...s.ubd, enabled };
            return {
              ubd,
              customers: effectiveCustomers(s.erp.customers, ubd),
              ...evStaff(s, 'setting', `Use-by dates ${enabled ? 'turned on' : 'turned off'} for the warehouse`),
              ...toast(enabled ? 'Use-by dates on · rules apply to every open line' : 'Use-by dates off · no line needs a use-by date'),
            };
          }),
        setProductUbd: (code, value) =>
          set((s) => {
            const products = { ...s.ubd.products };
            if (value === null || value === PRODUCTS[code]?.ubd) delete products[code];
            else products[code] = value;
            // Keep the rule the pick logic reads in step before anything re-renders.
            setProductUbdOverrides(products);
            const on = value ?? PRODUCTS[code]?.ubd;
            return {
              ubd: { ...s.ubd, products },
              ...evStaff(s, 'setting', `${PRODUCTS[code]?.name ?? code}: use-by dates ${on ? 'required' : 'not required'}`),
            };
          }),
        setCustomerUbd: (code, value) =>
          set((s) => {
            const customers = { ...s.ubd.customers };
            if (value === null) delete customers[code];
            else customers[code] = value;
            const ubd = { ...s.ubd, customers };
            const name = s.erp.customers[code]?.name ?? code;
            return {
              ubd,
              customers: effectiveCustomers(s.erp.customers, ubd),
              ...evStaff(s, 'setting', `${name}: use-by dates ${value === null ? 'follow the ERP' : value ? 'required (override)' : 'not required (override)'}`),
            };
          }),

        /* ----- shifts ----- */
        setShift: (name, date, code, site) =>
          set((s) => {
            const row = { ...(s.roster[name] ?? {}) };
            if (code) row[date] = code;
            else delete row[date];
            // Where the shift is worked: stored only when it isn't the picker's home site.
            const home = s.users.find((u) => u.name === name)?.homeSite ?? DEFAULT_SITE;
            const where = { ...(s.rosterSites[name] ?? {}) };
            if (code && site && site !== home) where[date] = site;
            else delete where[date];
            const at = code ? ` at ${SITES[(code && site) || home].name}` : '';
            const text = `${name} · ${date} → ${code ? `${SHIFT_TYPES[code].label} ${SHIFT_TYPES[code].start}–${SHIFT_TYPES[code].end}${at}` : 'Off'}`;
            return { roster: { ...s.roster, [name]: row }, rosterSites: { ...s.rosterSites, [name]: where }, ...evStaff(s, 'shift_change', text) };
          }),
        setDeviceSite: (site) =>
          set((s) => (s.user ? toast('Sign out first to move this iPad to another site') : { site, ...toast(`This iPad is now at ${SITES[site].name}`) })),
        setAdminSite: (adminSite) => set({ adminSite }),
        copyWeek: (monday) =>
          set((s) => {
            const roster: Shared['roster'] = {};
            const rosterSites: Shared['rosterSites'] = {};
            for (const [name, days] of Object.entries(s.roster)) {
              const row = { ...days };
              const where = { ...(s.rosterSites[name] ?? {}) };
              for (let i = 0; i < 7; i++) {
                const to = isoDay(addDays(new Date(`${monday}T12:00`), i));
                const from = isoDay(addDays(new Date(`${monday}T12:00`), i - 7));
                if (days[from]) row[to] = days[from];
                else delete row[to];
                if (where[from]) where[to] = where[from];
                else delete where[to];
              }
              roster[name] = row;
              rosterSites[name] = where;
            }
            return { roster, rosterSites, ...evStaff(s, 'shift_change', `Copied last week's roster into the week of ${monday}`), ...toast('Last week copied into this week') };
          }),
        clockIn: () =>
          set((s) => {
            if (!s.user) return {};
            if (s.clocks.some((c) => c.who === s.user && c.out === null)) return toast('You are already clocked in');
            const now = Date.now();
            const today = isoDay(now);
            const entry: ClockEntry = { id: uid(), who: s.user, date: today, in: now, out: null, device: s.deviceId, site: s.site };
            const code = s.roster[s.user]?.[today];
            return {
              clocks: [...s.clocks, entry],
              events: [...s.events, { id: entry.id, at: now, who: s.user, type: 'clock_in', detail: { device: s.deviceId, text: code ? `${SHIFT_TYPES[code].label} shift ${SHIFT_TYPES[code].start}–${SHIFT_TYPES[code].end}` : 'Unrostered' }, synced: !s.offline }],
              ...toast(`Clocked in at ${SITES[s.site].name} · ${new Date(now).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}`),
            };
          }),
        clockOut: () => {
          const s = get();
          const open = s.clocks.find((c) => c.who === s.user && c.out === null);
          if (!open || !s.user) return;
          // Pause any running task first so active picking time stays accurate.
          const t = curTask(s);
          if (t?.status === 'active') get().dispatch('pause');
          const now = Date.now();
          const hrs = ((now - open.in) / 3600000).toFixed(1);
          set((st) => ({
            clocks: st.clocks.map((c) => (c.id === open.id ? { ...c, out: now } : c)),
            events: [...st.events, { id: uid(), at: now, who: st.user, type: 'clock_out', detail: { device: st.deviceId, text: `${hrs} h on shift` }, synced: !st.offline }],
            ...toast(`Clocked out · ${hrs} h on shift`),
          }));
        },

        /* ----- supervisor ----- */
        setFilter: (f) => set((s) => ({ filter: s.filter === f ? 'all' : f })),
        moveUp: (id) =>
          set((s) => {
            // Live tasks: their order in the list is the queue pickers and the board both follow.
            const ti = s.tasks.findIndex((t) => t.id === id);
            if (ti >= 0) {
              const prev = s.tasks.findLastIndex((t, j) => j < ti && inPlay(t, s.method));
              if (prev < 0) return {};
              const tasks = [...s.tasks];
              [tasks[prev], tasks[ti]] = [tasks[ti], tasks[prev]];
              return { tasks, ...evStaff(s, 'priority', `${tasks[prev].title} moved up the queue`), ...toast(`${tasks[prev].title} moved up`) };
            }
            const i = s.boardOrder.indexOf(id);
            if (i <= 0) return {};
            const o = [...s.boardOrder];
            [o[i - 1], o[i]] = [o[i], o[i - 1]];
            return { boardOrder: o, ...evStaff(s, 'priority', `${s.board[id].label} moved up the queue`), ...toast(`${s.board[id].label} moved up`) };
          }),
        toggleUrgent: (id) =>
          set((s) => ({
            urgent: { ...s.urgent, [id]: !s.urgent[id] },
            ...evStaff(s, 'priority', `${s.board[id]?.label ?? s.tasks.find((t) => t.id === id)?.title} ${s.urgent[id] ? 'no longer urgent' : 'marked urgent'}`),
            ...toast(s.urgent[id] ? 'Urgent flag removed' : 'Marked urgent · moved to the top of the queue'),
          })),
        reassign: (id, picker) =>
          set((s) => {
            const live = s.tasks.find((t) => t.id === id);
            if (live) {
              const held = live.lease && live.lease.expiresAt > Date.now();
              if (live.status === 'active' || held)
                return toast(`${live.assignee} has this task open on ${live.lease?.device ?? 'an iPad'}. Release the lock first (Sync & offline).`);
              if (live.status === 'done') return toast('This task is already finished.');
              const text = `${live.title} allocated to ${picker || 'nobody'}`;
              return { tasks: s.tasks.map((t) => (t.id === id ? { ...t, assignee: picker } : t)), ...evStaff(s, 'reassign', text), ...toast(text) };
            }
            const row = s.board[id];
            if (row.status === 'in_progress' && row.picker && picker !== row.picker)
              return toast(`${row.picker} is picking this task right now. Ask them to pause it before reassigning.`);
            const text = picker ? `${row.label} assigned to ${picker}` : `${row.label} unassigned`;
            return { board: { ...s.board, [id]: { ...row, picker } }, ...evStaff(s, 'reassign', text), ...toast(text) };
          }),
        checkTask: (id, sig) =>
          set((s) => {
            const live = s.tasks.find((t) => t.id === id);
            const label = live?.title ?? s.board[id]?.label;
            if (!label) return {};
            const signature = sig ? { supervisor: { name: sig.name, at: Date.now(), image: sig.image } } : {};
            return {
              ...(live
                ? { tasks: s.tasks.map((t) => (t.id === id ? { ...t, checked: true, lease: null, signatures: { ...t.signatures, ...signature } } : t)) }
                : { board: { ...s.board, [id]: { ...s.board[id], status: 'completed' as const } } }),
              ...evStaff(s, 'task_checked', `${label} checked and completed${sig ? ` · signed by ${sig.name}` : ''}`),
              ...toast(`${label} checked · ready to load`),
            };
          }),
        scanBay: (code) => void get().dispatch('bay', { v: code }),
        hereAtBay: () => void get().dispatch('bay', { reason: 'manual' }),
        signTask: (id, role, name, image) =>
          set((s) => {
            const sig = { name, at: Date.now(), image };
            const patch = (t: PickTask) => (t.id === id ? { ...t, signatures: { ...t.signatures, [role]: sig } } : t);
            const t = s.tasks.find((x) => x.id === id);
            return {
              tasks: s.tasks.map(patch),
              localTasks: s.localTasks[id] ? { ...s.localTasks, [id]: patch(s.localTasks[id]) } : s.localTasks,
              events: [...s.events, { id: uid(), at: sig.at, who: name, type: 'signed', detail: { task: id, text: `${t?.title ?? id} signed by ${name} (${role})` }, synced: true }],
              ...toast('Signed · saved with the task'),
            };
          }),
        loadTask: (id, driver, image) =>
          set((s) => {
            const t = s.tasks.find((x) => x.id === id);
            if (!t) return {};
            if (!t.checked) return toast('Check the task before it is loaded');
            const at = Date.now();
            const nos = taskOrderNos(t);
            return {
              tasks: s.tasks.map((x) => (x.id === id ? { ...x, loadedAt: at, signatures: { ...x.signatures, driver: { name: driver, at, image } } } : x)),
              erp: { ...s.erp, orders: s.erp.orders.map((o) => (nos.has(o.orderNo) ? { ...o, loadedAt: at } : o)) },
              ...evStaff(s, 'task_loaded', `${t.title} loaded on ${RUNS[t.run]} · driver ${driver}`),
              ...toast(`Loaded · ${driver} signed for ${nos.size} order${nos.size === 1 ? '' : 's'}`),
            };
          }),
        sendBack: (id, reason) =>
          set((s) => {
            const t = s.tasks.find((x) => x.id === id);
            if (!t || t.status !== 'done' || t.loadedAt) return toast('Only finished tasks that are not loaded can be sent back');
            // Put the picked cartons back and reopen every line for a full re-pick.
            const stock = { ...s.stock, [t.site]: { ...s.stock[t.site] } };
            for (const l of t.lines) if (l.done) stock[t.site][l.code] = (stock[t.site][l.code] ?? 0) + (l.picked ?? 0);
            const reopened: PickTask = {
              ...t,
              status: 'paused',
              checked: false,
              finishedAt: 0,
              idx: 0,
              lease: null,
              returned: (t.returned ?? 0) + 1,
              signatures: {},
              lines: t.lines.map((l) => ({ ...l, done: false, picked: null, qty: l.req, scan: null, manual: false, ubd: [], flags: [], bayAt: undefined, bayManual: undefined })),
            };
            return {
              tasks: s.tasks.map((x) => (x.id === id ? reopened : x)),
              stock,
              events: [...s.events, { id: uid(), at: Date.now(), who: actor(s), type: 'task_returned', detail: { task: id, picker: t.assignee, text: `${t.title} sent back to ${t.assignee}: ${reason}` }, synced: true }],
              ...toast(`Sent back to ${t.assignee} for a re-pick · ${s.costs.repickMin} min re-pick cost recorded`),
            };
          }),
        markDelivered: (orderNo) =>
          set((s) => {
            const o = s.erp.orders.find((x) => x.orderNo === orderNo);
            if (!o) return {};
            const at = Date.now();
            const late = deliveryState({ ...o, deliveredAt: at }, at) === 'delivered_late';
            const penalty = late ? ` late · ${s.costs.latePenalty} dollar penalty` : ' on time';
            return {
              erp: { ...s.erp, orders: s.erp.orders.map((x) => (x.orderNo === orderNo ? { ...x, deliveredAt: at, status: 'delivered' as const } : x)) },
              ...evStaff(s, 'order_delivered', `${orderNo} delivered${penalty}`),
              ...toast(late ? `${orderNo} delivered late · penalty recorded` : `${orderNo} delivered on time`),
            };
          }),
        rescheduleOrder: (orderNo, run, date) =>
          set((s) => {
            const o = s.erp.orders.find((x) => x.orderNo === orderNo);
            if (!o) return {};
            if (!SITES[o.site].runs.includes(run)) return toast(`${RUNS[run]} doesn’t leave from ${SITES[o.site].name}`);
            return {
              // A new version: an unstarted task is rebuilt on the next pull with the new run.
              erp: { ...s.erp, orders: s.erp.orders.map((x) => (x.orderNo === orderNo ? { ...x, run, deliveryDate: date, version: x.version + 1, loadedAt: undefined } : x)) },
              ...evStaff(s, 'order_rescheduled', `${orderNo} moved to ${RUNS[run]} on ${date}`),
              ...toast(`${orderNo} moved to ${RUNS[run]} · ${date}`),
            };
          }),
        notifyCustomer: (orderNo, note) =>
          set((s) => {
            const o = s.erp.orders.find((x) => x.orderNo === orderNo);
            const name = o ? s.erp.customers[o.customer]?.name ?? o.customer : orderNo;
            return { ...evStaff(s, 'customer_notified', `${name} told about ${orderNo}: ${note}`), ...toast(`${name} notified`) };
          }),
        setCosts: (patch) => set((s) => ({ costs: { ...s.costs, ...patch } })),
        resolveDiscrepancy: (id, mode) =>
          set((s) => {
            const close = (d: Discrepancy) => (d.id === id ? { ...d, status: 'closed' as const } : d);
            const d = [...s.discrepancies, ...s.liveDiscrepancies].find((x) => x.id === id);
            return {
              ...evStaff(s, 'discrepancy_resolved', `${mode === 'ok' ? 'Accepted' : 'Sent back'}: ${d?.text ?? id}`),
              discrepancies: s.discrepancies.map(close),
              liveDiscrepancies: s.liveDiscrepancies.map(close),
              ...toast(mode === 'ok' ? 'Accepted · the ERP order will be adjusted' : 'Sent back to the picker for a recount'),
            };
          }),
        releaseLease: (taskId) =>
          set((s) => {
            const t = s.tasks.find((x) => x.id === taskId);
            if (!t?.lease) return toast('This task isn’t locked.');
            const now = Date.now();
            return {
              tasks: s.tasks.map((x) =>
                x.id === taskId
                  ? { ...x, lease: null, ...(x.status === 'active' ? { status: 'paused' as const, elapsed: x.elapsed + (now - x.activeSince) } : {}) }
                  : x,
              ),
              ...evStaff(s, 'reassign', `Lock on ${t.title} released from ${t.lease.device}`),
              ...toast(`Lock released · ${t.title} can be reopened or reallocated`),
            };
          }),
        simulateSecondDevice: (taskId) =>
          set((s) => {
            const t = s.tasks.find((x) => x.id === taskId);
            if (!t) return {};
            const block = leaseBlock(t, 'iPad-99', t.assignee, Date.now());
            const text = block ? `iPad-99 tried to open ${t.title}: blocked. ${block}` : `iPad-99 could open ${t.title}: it wasn’t locked. Once it starts, every other iPad is blocked.`;
            return {
              ...(block ? { conflicts: cap([...s.conflicts, { id: uid(), at: Date.now(), device: 'iPad-99', who: t.assignee, taskId, text: `open blocked: ${block}` }], 100) } : {}),
              ...logSync(s, 'device', 'iPad-99', !block, text),
              ...toast(text),
            };
          }),

        /* ----- admin ----- */
        setMethod: (m) =>
          set((s) => {
            if (s.method === m) return {};
            const t = curTask(s);
            const leaving = t && t.method !== m && (s.screen === 'task' || s.screen === 'summary');
            // Regroup the work nobody has started; anything already picked stays as it is.
            const kept = s.tasks.filter((x) => !(regroupable(x) && x.method === s.method));
            const freed = s.tasks.length - kept.length;
            const b = applyBuild({ ...s, tasks: kept, orders: s.erp.orders }, m);
            return {
              method: m,
              tasks: b.tasks,
              board: b.board,
              boardOrder: b.boardOrder,
              ...(freed || b.built ? evStaff(s, 'setting', `Regrouped ${b.orders} order${b.orders === 1 ? '' : 's'} into ${b.built} ${METHOD_LABEL[m].toLowerCase()} task${b.built === 1 ? '' : 's'}`) : {}),
              ...(leaving ? { screen: 'tasks' as const, sheetOpen: false } : {}),
              ...evStaff(s, 'setting', `Picking method set to ${METHOD_LABEL[m]}`),
              ...toast(`Picking method set to “${METHOD_LABEL[m]}”${b.built ? ` · ${b.orders} order${b.orders === 1 ? '' : 's'} regrouped into ${b.built} task${b.built === 1 ? '' : 's'} to allocate` : ''}`),
            };
          }),
        setBenchmark: (zone, n) => set((s) => ({ benchmarks: { ...s.benchmarks, [zone]: Math.max(0, Math.round(n || 0)) } })),
        addUser: (u) => {
          const s = get();
          const name = u.name.trim();
          const email = u.email.trim().toLowerCase();
          if (!name || !email) return 'Name and email are required.';
          if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email address.';
          if (s.users.some((x) => x.email === email)) return 'A user with this email already exists.';
          if (s.users.some((x) => x.name.toLowerCase() === name.toLowerCase())) return 'A user with this name already exists.';
          if (!/^\d{4}$/.test(u.pin)) return 'PIN must be 4 digits.';
          if (u.password.length < 6) return 'Password must be at least 6 characters.';
          if (!s.roles[u.role]) return 'Choose a role.';
          const badge = String(Math.max(1000, ...s.users.map((x) => Number(x.badge) || 0)) + 1);
          set({
            users: [...s.users, { ...u, name, email, badge, id: email.split('@')[0] + '-' + uid().slice(0, 4), active: true, homeSite: u.homeSite ?? DEFAULT_SITE, sites: [...new Set([u.homeSite ?? DEFAULT_SITE, ...(u.sites ?? [])])] }],
            ...evStaff(s, 'setting', `User ${name} created as ${u.role}`),
            ...toast(`${name} created as ${u.role}`),
          });
          return null;
        },
        updateUser: (id, patch) =>
          set((s) => {
            const u = s.users.find((x) => x.id === id);
            if (!u) return {};
            if (u.id === s.users.find((x) => x.name === s.session?.name)?.id && patch.role && patch.role !== u.role && !(s.roles[patch.role] ?? []).includes('users.manage'))
              return toast('You can’t remove your own user-management access.');
            return {
              users: s.users.map((x) => (x.id === id ? { ...x, ...patch } : x)),
              ...evStaff(s, 'setting', `${u.name} updated${patch.role ? ` · role ${patch.role}` : ''}`),
            };
          }),
        toggleUserActive: (id) =>
          set((s) => {
            const u = s.users.find((x) => x.id === id);
            if (!u) return {};
            if (u.name === s.session?.name) return toast('You can’t deactivate your own account.');
            return {
              users: s.users.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
              ...evStaff(s, 'setting', `${u.name} ${u.active ? 'deactivated' : 'reactivated'}`),
              ...toast(`${u.name} ${u.active ? 'deactivated · can no longer sign in' : 'reactivated'}`),
            };
          }),
        togglePermission: (role, perm) =>
          set((s) => {
            if (role === 'Admin' && ADMIN_LOCKED.includes(perm)) return toast('Admin always keeps user and role management.');
            const has = (s.roles[role] ?? []).includes(perm);
            return {
              roles: { ...s.roles, [role]: has ? s.roles[role].filter((p) => p !== perm) : [...s.roles[role], perm] },
              ...evStaff(s, 'setting', `${role}: ${has ? 'removed' : 'granted'} ${perm}`),
            };
          }),
        addRole: (name, copyFrom) => {
          const n = name.trim();
          const s = get();
          if (!n || s.roles[n]) {
            set(toast(n ? `Role ${n} already exists` : 'Enter a role name'));
            return false;
          }
          set({ roles: { ...s.roles, [n]: [...(s.roles[copyFrom] ?? [])] }, ...evStaff(s, 'setting', `Role ${n} created from ${copyFrom}`), ...toast(`Role “${n}” created`) });
          return true;
        },
        deleteRole: (name) =>
          set((s) => {
            if (BUILT_IN_ROLES.includes(name)) return toast('Built-in roles can’t be deleted.');
            if (s.users.some((u) => u.role === name)) return toast('Move users off this role first.');
            const roles = { ...s.roles };
            delete roles[name];
            return { roles, ...evStaff(s, 'setting', `Role ${name} deleted`), ...toast(`Role “${name}” deleted`) };
          }),
        addLocation: (code, zone, site) => {
          const c = code.trim().toUpperCase();
          if (!/^[A-Z]{2}-\d{2}-[A-Z]\d$/.test(c)) {
            set(toast('Use the format ZZ-00-A0, e.g. FZ-04-A1'));
            return false;
          }
          if (get().locations.some((l) => l.code === c && l.site === site)) {
            set(toast(`${c} already exists at ${SITES[site].name}`));
            return false;
          }
          set((s) => ({ locations: [...s.locations, { code: c, zone, active: true, site }], ...evStaff(s, 'setting', `Location ${c} added at ${SITES[site].name}`), ...toast(`Location ${c} added`) }));
          return true;
        },
        toggleLocation: (code, site) =>
          set((s) => {
            const l = s.locations.find((x) => x.code === code && x.site === site);
            if (!l) return {};
            const inUse = Object.values(PRODUCTS).some((p) => p.location === code);
            if (l.active && inUse) return toast(`${code} still holds stock. Re-slot the product before deactivating.`);
            return {
              locations: s.locations.map((x) => (x.code === code && x.site === site ? { ...x, active: !x.active } : x)),
              ...evStaff(s, 'setting', `Location ${code} at ${SITES[site].name} ${l.active ? 'deactivated' : 'reactivated'}`),
            };
          }),

        /* ----- ERP integration ----- */
        erpPull: (quiet = false) =>
          set((s) => {
            if (s.offline) return quiet ? {} : toast('This device is offline. ERP sync runs from the server.');
            const board = { ...s.board };
            const boardOrder = [...s.boardOrder];
            const imported = { ...s.imported };
            let nw = 0;
            let upd = 0;
            const changedNos = new Set<string>();
            for (const o of s.erp.orders) {
              const v = imported[o.orderNo];
              if (v === undefined) {
                if (o.status === 'dispatched') continue;
                imported[o.orderNo] = o.version;
                nw++;
              } else if (o.version > v) {
                // A changed order: drop its unstarted task so it is rebuilt with the new quantities.
                changedNos.add(o.orderNo);
                imported[o.orderNo] = o.version;
                upd++;
              }
            }
            const dup = s.erp.resent.length;
            const nextCustomers = effectiveCustomers(s.erp.customers, s.ubd);
            const ubdChanges = Object.keys(nextCustomers).filter((k) => nextCustomers[k].ubdRequired !== s.customers[k]?.ubdRequired).length;
            const pending = unpushed(s);
            const stock = Object.fromEntries(
              (Object.keys(s.erp.stock) as SiteCode[]).map((site) => [
                site,
                Object.fromEntries(Object.keys(s.erp.stock[site]).map((k) => [k, s.erp.stock[site][k] - (pending[site]?.[k] ?? 0)])),
              ]),
            ) as StockBySite;
            const kept = s.tasks.filter((t) => !(regroupable(t) && [...taskOrderNos(t)].some((no) => changedNos.has(no))));
            const built = applyBuild({ tasks: kept, board, boardOrder, imported, customers: s.erp.customers, orders: s.erp.orders }, s.method);
            const changed = nw + upd + dup + ubdChanges + built.built > 0 || JSON.stringify(stock) !== JSON.stringify(s.stock);
            if (quiet && !changed) return { erp: { ...s.erp, lastPull: Date.now() }, lastSync: Date.now() };
            const text = `Orders: ${nw} new, ${upd} updated, ${dup} duplicate${dup === 1 ? '' : 's'} skipped · customers: ${ubdChanges} UBD change${ubdChanges === 1 ? '' : 's'} · stock: ${Object.keys(stock).length} products · ${s.locations.length} locations · 4 runs`;
            return {
              tasks: built.tasks,
              board: built.board,
              boardOrder: built.boardOrder,
              imported,
              customers: nextCustomers,
              stock,
              erp: { ...s.erp, resent: [], lastPull: Date.now() },
              lastSync: Date.now(),
              ...logSync(s, 'pull', 'orders, products, customers, locations, runs', true, text),
              ...(nw ? evStaff(s, 'erp_sync', `Pulled ${nw} new order${nw === 1 ? '' : 's'} from the ERP`) : {}),
              ...(quiet && !nw && !dup && !built.built ? {} : toast(`ERP pull · ${nw} new order${nw === 1 ? '' : 's'}${built.built ? ` · ${built.built} task${built.built === 1 ? '' : 's'} built to allocate` : ''} · ${dup} duplicate${dup === 1 ? '' : 's'} skipped`)),
            };
          }),
        erpPush: (quiet = false) =>
          set((s) => {
            if (s.offline) return quiet ? {} : toast('This device is offline. Picks are queued and pushed after reconnecting.');
            const orders = structuredClone(s.erp.orders);
            const byNo = new Map(orders.map((o) => [o.orderNo, o]));
            const erpStock = structuredClone(s.erp.stock);
            const pushed = { ...s.pushed };
            let picks = 0;
            let statuses = 0;
            let notes = 0;
            const bump = (no: string, target: ErpOrder['status']) => {
              const o = byNo.get(no);
              if (o && erpRank(target) > erpRank(o.status)) {
                o.status = target;
                statuses++;
              }
            };
            for (const t of s.tasks.filter((x) => inPlay(x, s.method))) {
              for (const l of t.lines) {
                const cur = l.done ? l.picked ?? 0 : 0;
                const key = `${t.id}:${l.code}`;
                const delta = cur - (pushed[key] ?? 0);
                if (delta !== 0) {
                  erpStock[t.site][l.code] = (erpStock[t.site][l.code] ?? 0) - delta;
                  pushed[key] = cur;
                  picks++;
                }
                const shares = splitPicked({ ...l, picked: cur });
                const ubdShares = splitUbd(l.ubd, shares);
                l.split.forEach((sp, j) => {
                  const o = byNo.get(sp.orderNo);
                  const ol = o?.lines.find((x) => x.code === l.code);
                  if (!o || !ol) return;
                  ol.picked = l.done ? shares[j] : null;
                  ol.ubd = l.done ? ubdShares[j] : [];
                  for (const f of l.flags) {
                    const note = `${PRODUCTS[l.code].name}: ${f}`;
                    if (!o.notes.includes(note)) {
                      o.notes.push(note);
                      notes++;
                    }
                  }
                });
              }
              for (const no of new Set(t.lines.flatMap((l) => l.split.map((x) => x.orderNo)))) bump(no, taskToErp(t));
            }
            for (const id of s.boardOrder) {
              const b = s.board[id];
              const no = orderNoOf(b);
              if (no) bump(no, boardToErp(b));
            }
            const changed = picks + statuses + notes > 0;
            if (quiet && !changed) return { erp: { ...s.erp, lastPush: Date.now() } };
            const text = `${picks} pick quantit${picks === 1 ? 'y' : 'ies'} · ${statuses} order status update${statuses === 1 ? '' : 's'} · ${notes} shortage/discrepancy note${notes === 1 ? '' : 's'} · idempotent (keyed by task + product)`;
            return {
              erp: { ...s.erp, orders, stock: erpStock, lastPush: Date.now() },
              pushed,
              lastSync: Date.now(),
              ...logSync(s, 'push', 'picks, statuses, flags', true, text),
              ...(quiet ? {} : toast(changed ? `Pushed to ERP · ${picks} picks · ${statuses} status updates · ${notes} notes` : 'ERP is up to date · nothing to push')),
            };
          }),
        setAutoSync: (on) => set((s) => ({ erp: { ...s.erp, autoSync: on }, ...evStaff(s, 'setting', `Automatic ERP sync ${on ? 'on' : 'off'}`), ...toast(`Automatic sync ${on ? 'on · every 10 seconds' : 'off · use Pull / Push'}`) })),
        setIntegrationMethod: (m) => set((s) => ({ erp: { ...s.erp, method: m }, ...evStaff(s, 'setting', `ERP integration method set to ${m}`) })),
        setIntegrationConfig: (key, v) => set((s) => ({ erp: { ...s.erp, config: { ...s.erp.config, [key]: v } } })),
        testConnection: () =>
          set((s) => {
            const ms = 90 + Math.floor(Math.random() * 120);
            const text = { api: 'REST API reachable · OAuth token OK', db: 'Read-only views reachable · write-back staging table OK', file: 'SFTP folder reachable · last file 2 min ago', ipaas: 'Middleware flow healthy · 0 failed messages' }[s.erp.method];
            return { ...logSync(s, 'pull', 'connection test', true, `${text} · ${ms} ms`), ...toast(`Connection OK · ${ms} ms · ${text}`) };
          }),
        erpCreateOrder: (customer, run, lines, site = DEFAULT_SITE) => {
          const s = get();
          const max = Math.max(...s.erp.orders.map((o) => Number(o.orderNo.slice(3)) || 0));
          const orderNo = `SO-${max + 1}`;
          const order: ErpOrder = {
            orderNo, site, deliveryDate: nextDeliveryDate(run, Date.now()), customer, run, status: 'new', createdAt: Date.now(), version: 1, notes: [],
            lines: lines.filter(([, q]) => q > 0).map(([code, qty]) => ({ code, qty, picked: null, ubd: [] })),
          };
          set({ erp: { ...s.erp, orders: [...s.erp.orders, order] }, ...toast(`${orderNo} created in the ERP · it reaches PickFlow on the next pull`) });
          return orderNo;
        },
        erpAddCustomer: ({ name, ubdRequired, site, run, address }) => {
          const s = get();
          const n = name.trim();
          if (n.length < 2) return { error: 'Enter the customer’s name.' };
          if (Object.values(s.erp.customers).some((c) => c.name.toLowerCase() === n.toLowerCase())) return { error: `${n} already exists.` };
          if (!SITES[site].runs.includes(run)) return { error: `${RUNS[run]} doesn’t leave from ${SITES[site].name}.` };
          const max = Math.max(100, ...Object.keys(s.erp.customers).map((k) => Number(k.slice(1)) || 0));
          const code = `C${max + 1}`;
          set({
            erp: { ...s.erp, customers: { ...s.erp.customers, [code]: { name: n, ubdRequired, site, run, address: address?.trim() || undefined } } },
            ...evStaff(s, 'erp_sync', `Customer ${n} (${code}) created in the ERP · ${SITES[site].name}, ${RUNS[run]}`),
            ...toast(`${n} created in the ERP · reaches PickFlow on the next pull`),
          });
          return code;
        },
        erpToggleCustomerUbd: (code) =>
          set((s) => {
            const c = s.erp.customers[code];
            return {
              erp: { ...s.erp, customers: { ...s.erp.customers, [code]: { ...c, ubdRequired: !c.ubdRequired } } },
              ...toast(`ERP: ${c.name} ${c.ubdRequired ? 'no longer requires' : 'now requires'} use-by dates · applied on the next pull`),
            };
          }),
        erpResend: (orderNo) =>
          set((s) => ({ erp: { ...s.erp, resent: [...s.erp.resent, orderNo] }, ...toast(`ERP re-sent ${orderNo} · PickFlow will recognise it as a duplicate`) })),
        erpSetStock: (code, n, site = DEFAULT_SITE) =>
          set((s) => ({ erp: { ...s.erp, stock: { ...s.erp.stock, [site]: { ...s.erp.stock[site], [code]: Math.max(0, Math.round(n || 0)) } } } })),
        erpDispatch: (orderNo) =>
          set((s) => {
            const o = s.erp.orders.find((x) => x.orderNo === orderNo);
            if (!o || o.status !== 'checked') return toast('Only checked orders can be dispatched.');
            return { erp: { ...s.erp, orders: s.erp.orders.map((x) => (x.orderNo === orderNo ? { ...x, status: 'dispatched' as const } : x)) }, ...toast(`${orderNo} dispatched on ${o.run}`) };
          }),

        setPeriod: (p) => set({ period: p }),
      };
    },
    {
      name: STORE_KEY,
      version: 11, // bump when the saved shape changes; older saved data is discarded
      migrate: () => ({ ...initialShared(), ...initialDevice() }) as unknown as PickState,
      storage: createJSONStorage(() => splitStorage),
      skipHydration: true,
      // Default shallow merge, plus: load the product use-by rules before anything renders with them.
      merge: (persisted, current) => {
        const next = { ...current, ...(persisted as Partial<PickState>) };
        setProductUbdOverrides(next.ubd?.products ?? {});
        return next;
      },
      partialize: (s) =>
        Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== 'function' && k !== 'toast')) as Partial<PickState>,
    },
  ),
);

export const STORE_STORAGE_KEY = STORE_KEY;

/* ================= Hooks ================= */

/** The task the picker currently has open (device copy while offline). */
export const useCurrentTask = () => useStore((s) => (s.taskId ? s.localTasks[s.taskId] ?? s.tasks.find((t) => t.id === s.taskId) ?? null : null));

/** Role of the signed-in user (live, so role changes apply straight away). */
export const useRole = () =>
  useStore((s) => (s.session ? s.users.find((u) => u.name === s.session!.name)?.role ?? s.session.role : undefined));

export const useCan = (perm: Permission) => {
  const role = useRole();
  return useStore((s) => !!role && (s.roles[role] ?? []).includes(perm));
};
