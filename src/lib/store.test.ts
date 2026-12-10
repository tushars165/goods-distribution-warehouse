import { beforeEach, describe, expect, it } from 'vitest';

// Minimal Web Storage stand-in so the persisted store can run under Node.
class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
Object.assign(globalThis, { localStorage: new MemStorage(), sessionStorage: new MemStorage() });

const { useStore } = await import('./store');
const S = () => useStore.getState();

beforeEach(() => {
  S().resetDemo();
  useStore.setState({ user: 'Priya S.', session: { name: 'Chris V.', role: 'Admin' }, deviceId: 'iPad-07' });
});

describe('offline outbox and duplicate guard', () => {
  it('queues commands offline and applies each exactly once', () => {
    S().openTask('T1');
    S().goOffline();
    S().scan();
    S().confirm();
    expect(S().outbox).toHaveLength(2);
    expect(S().tasks.find((t) => t.id === 'T1')!.lines[0].done).toBe(false); // server hasn't seen it
    expect(S().localTasks.T1.lines[0].done).toBe(true); // the iPad has

    S().goOnline();
    const t = S().tasks.find((x) => x.id === 'T1')!;
    expect(t.lines[0].done).toBe(true);
    expect(S().outbox).toHaveLength(0);
    const picks = S().events.filter((e) => e.type === 'pick').length;

    S().replayLastBatch(); // lost acknowledgement: the same commands arrive again
    expect(S().events.filter((e) => e.type === 'pick').length).toBe(picks);
    expect(S().syncLog.at(-1)!.text).toMatch(/2 duplicates ignored/);
  });

  it('blocks a second iPad from a task that is locked', () => {
    S().openTask('T1');
    useStore.setState({ deviceId: 'iPad-99' });
    expect(S().dispatch('pause')).toBe(false);
    expect(S().conflicts.at(-1)!.text).toMatch(/Already open on iPad-07/);
  });

  it('refuses to start a new task offline', () => {
    S().goOffline();
    S().openTask('T1');
    expect(S().screen).toBe('tasks');
    expect(S().outbox).toHaveLength(0);
  });
});

describe('ERP pull and push', () => {
  it('imports new orders once and skips re-sent duplicates', () => {
    const before = S().tasks.length;
    S().erpPull();
    // SO-48240, SO-48241 (Main) and SO-48247 (West) become real, unassigned pick tasks
    expect(S().tasks.length).toBe(before + 3);
    expect(S().tasks.find((t) => t.id === 'O-SO-48240')).toMatchObject({ assignee: '', status: 'assigned', method: 'order' });
    S().erpResend('SO-48240');
    S().erpPull();
    expect(S().tasks.length).toBe(before + 3);
    expect(S().syncLog.at(-1)!.text).toMatch(/1 duplicate skipped/);
  });

  it('pushes picks idempotently and moves the ERP order status forward', () => {
    S().openTask('T1');
    S().confirm(); // 2 CTN rice
    const erpBefore = S().erp.stock.MAIN.DG2001;
    S().erpPush();
    expect(S().erp.stock.MAIN.DG2001).toBe(erpBefore - 2);
    expect(S().erp.orders.find((o) => o.orderNo === 'SO-48213')!.status).toBe('picking');
    S().erpPush();
    expect(S().erp.stock.MAIN.DG2001).toBe(erpBefore - 2); // pushing again changes nothing
  });
});

describe('roles and users', () => {
  it('validates and creates users', () => {
    expect(S().addUser({ name: 'Alex P.', email: 'bad', role: 'Picker', pin: '1234', password: 'secret1' })).toMatch(/valid email/);
    expect(S().addUser({ name: 'Alex P.', email: 'alex@x.demo', role: 'Picker', pin: '12', password: 'secret1' })).toMatch(/PIN/);
    expect(S().addUser({ name: 'Alex P.', email: 'alex@x.demo', role: 'Picker', pin: '1234', password: 'secret1' })).toBeNull();
    // Pickers use the picker app (PIN); the admin panel turns them away.
    expect(S().login('alex@x.demo', 'secret1').ok).toBe(false);
    const alex = S().users.find((u) => u.name === 'Alex P.')!;
    expect(alex.badge).toBe('3002');
    expect(S().badgeLogin(alex.badge, '1234').ok).toBe(true);
    expect(S().session?.name).not.toBe('Alex P.');
    expect(S().addUser({ name: 'Kim O.', email: 'kim@x.demo', role: 'Supervisor', pin: '4321', password: 'secret2' })).toBeNull();
    expect(S().login('kim@x.demo', 'secret2').ok).toBe(true);
    expect(S().badgeLogin(S().users.find((u) => u.name === 'Kim O.')!.badge, '4321').ok).toBe(false);
  });
  it('keeps admin user management locked on', () => {
    S().togglePermission('Admin', 'users.manage');
    expect(S().roles.Admin).toContain('users.manage');
    S().togglePermission('Supervisor', 'reports.export');
    expect(S().roles.Supervisor).toContain('reports.export');
  });
});

describe('picker sign-in', () => {
  it('signs in by employee ID and PIN, and remembers recent IDs', () => {
    useStore.setState({ user: null, recent: [] });
    expect(S().badgeLogin('9999', '1234')).toEqual({ ok: false, error: 'No employee with ID 9999.' });
    expect(S().badgeLogin('2001', '1234').ok).toBe(false); // supervisor
    expect(S().badgeLogin('1001', '1234').ok).toBe(true);
    expect(S().user).toBe('Priya S.');
    expect(S().recent[0]).toBe('1001');
  });
  it('locks the iPad after five wrong PINs', () => {
    useStore.setState({ user: null, failed: 0, lockedUntil: 0 });
    for (let i = 0; i < 4; i++) expect(S().badgeLogin('1002', '0000').ok).toBe(false);
    const r = S().badgeLogin('1002', '0000');
    expect(r.ok || r.error).toMatch(/locked for 60 seconds/);
    expect(S().badgeLogin('1002', '1234').ok).toBe(false); // still locked
  });
});

describe('shifts', () => {
  it('clocks a picker in and out once, and logs both', () => {
    S().clockIn();
    S().clockIn(); // second tap is ignored
    const open = S().clocks.filter((c) => c.who === 'Priya S.' && c.out === null);
    expect(open).toHaveLength(1);
    S().clockOut();
    expect(S().clocks.find((c) => c.id === open[0].id)!.out).not.toBeNull();
    expect(S().events.filter((e) => e.who === 'Priya S.' && e.type.startsWith('clock_')).map((e) => e.type)).toEqual(['clock_in', 'clock_out']);
  });

  it('rosters and copies a week', () => {
    S().setShift('Priya S.', '2030-01-07', 'L');
    S().setShift('Priya S.', '2030-01-08', 'E');
    S().copyWeek('2030-01-14');
    expect(S().roster['Priya S.']['2030-01-14']).toBe('L');
    expect(S().roster['Priya S.']['2030-01-15']).toBe('E');
    S().setShift('Priya S.', '2030-01-14', null);
    expect(S().roster['Priya S.']['2030-01-14']).toBeUndefined();
  });
});

describe('task builder', () => {
  it('turns waiting ERP orders into allocatable tasks at start', () => {
    const t = S().tasks.find((x) => x.id === 'O-SO-48229')!;
    expect(t.lines.map((l) => l.code)).toEqual(['BK0212', 'DA0410', 'FZ1042']); // ambient, chilled, frozen
    expect(S().board.D6).toBeUndefined(); // the static waiting row is replaced by the real task
    S().reassign('O-SO-48229', 'Priya S.');
    S().openTask('O-SO-48229');
    expect(S().tasks.find((x) => x.id === 'O-SO-48229')!.status).toBe('active');
  });

  it('regroups unstarted work when the method changes and keeps started work', () => {
    S().reassign('O-SO-48233', 'Priya S.');
    S().openTask('O-SO-48233'); // started: must survive the switch
    S().erpPull();
    S().setMethod('run');
    const ids = S().tasks.map((t) => t.id);
    expect(ids).toContain('O-SO-48233');
    expect(ids).not.toContain('O-SO-48229');
    const r4 = S().tasks.find((t) => t.method === 'run' && t.run === 'R4' && t.site === 'MAIN' && t.id.startsWith('R-'))!;
    const milk = r4.lines.find((l) => l.code === 'DA0410');
    expect(milk?.split.map((x) => x.orderNo)).toEqual(['SO-48229']);
    // built tasks never share an order
    const nos = S().tasks.filter((t) => /^[ORZ]-/.test(t.id) && t.method === 'run' || t.id === 'O-SO-48233').flatMap((t) => [...new Set(t.lines.flatMap((l) => l.split.map((x) => x.orderNo)))]);
    expect(new Set(nos).size).toBe(nos.length);
    S().setMethod('zone');
    expect(S().tasks.some((t) => t.id.startsWith('Z-MAIN-FZ-'))).toBe(true);
  });
});

describe('use-by date settings', () => {
  const t1 = () => S().tasks.find((t) => t.id === 'T1')!;
  const milk = () => t1().lines.find((l) => l.code === 'DA0410')!;
  const rice = () => t1().lines.find((l) => l.code === 'DG2001')!;

  it('master switch turns the requirement off and on', async () => {
    const { needsUbd } = await import('./logic');
    expect(needsUbd(milk(), S().customers)).toBe(true);
    S().setUbdEnabled(false);
    expect(needsUbd(milk(), S().customers)).toBe(false);
    S().setUbdEnabled(true);
    expect(needsUbd(milk(), S().customers)).toBe(true);
  });

  it('customer and product overrides apply on top of the ERP', async () => {
    const { needsUbd } = await import('./logic');
    S().setCustomerUbd('C101', false);
    expect(needsUbd(milk(), S().customers)).toBe(false);
    S().erpPull(); // a pull keeps the override
    expect(needsUbd(milk(), S().customers)).toBe(false);
    S().setCustomerUbd('C101', null);
    expect(needsUbd(milk(), S().customers)).toBe(true);
    expect(needsUbd(rice(), S().customers)).toBe(false);
    S().setProductUbd('DG2001', true);
    expect(needsUbd(rice(), S().customers)).toBe(true);
    S().setProductUbd('DG2001', null);
    expect(needsUbd(rice(), S().customers)).toBe(false);
  });
});

describe('multiple warehouses', () => {
  it('builds tasks per site from each order\'s warehouse', () => {
    const north = S().tasks.find((t) => t.id === 'O-SO-48245')!;
    expect(north.site).toBe('NORTH');
    S().setMethod('run');
    const runs = S().tasks.filter((t) => t.method === 'run' && t.id.startsWith('R-'));
    // no run task mixes orders from two warehouses
    for (const t of runs) {
      const sites = new Set(t.lines.flatMap((l) => l.split.map((x) => S().erp.orders.find((o) => o.orderNo === x.orderNo)!.site)));
      expect([...sites]).toEqual([t.site]);
    }
  });

  it('only lets pickers sign in at sites they may work at, and keeps tasks on their site', () => {
    useStore.setState({ user: null });
    S().setDeviceSite('WEST');
    expect(S().badgeLogin('1001', '1234').ok).toBe(false); // Priya: Main + North only
    S().setDeviceSite('NORTH');
    expect(S().badgeLogin('1001', '1234').ok).toBe(true);
    S().reassign('O-SO-48233', 'Priya S.'); // a Main warehouse task
    S().openTask('O-SO-48233');
    expect(S().tasks.find((t) => t.id === 'O-SO-48233')!.status).toBe('assigned'); // not opened on a North iPad
    S().clockIn();
    expect(S().clocks.at(-1)!.site).toBe('NORTH');
  });

  it('keeps stock separate per site', () => {
    const mainRice = S().stock.MAIN.DG2001;
    const northRice = S().stock.NORTH.DG2001;
    S().openTask('T1'); // Main warehouse
    S().confirm(); // 2 CTN rice
    expect(S().stock.MAIN.DG2001).toBe(mainRice - 2);
    expect(S().stock.NORTH.DG2001).toBe(northRice);
  });
});

describe('customers', () => {
  it('adds a customer in the ERP that reaches PickFlow and can be ordered for', () => {
    expect(S().erpAddCustomer({ name: 'Northgate Aged Care', ubdRequired: true, site: 'MAIN', run: 'R1' })).toEqual({ error: expect.stringMatching(/already exists/) });
    expect(S().erpAddCustomer({ name: 'Sunrise Aged Care', ubdRequired: true, site: 'WEST', run: 'R1' })).toEqual({ error: expect.stringMatching(/doesn’t leave/) });
    const code = S().erpAddCustomer({ name: 'Sunrise Aged Care', ubdRequired: true, site: 'NORTH', run: 'R3' }) as string;
    expect(S().customers[code]).toBeUndefined(); // not until the next pull
    S().erpPull();
    expect(S().customers[code]).toMatchObject({ name: 'Sunrise Aged Care', ubdRequired: true });
    const no = S().erpCreateOrder(code, 'R3', [['DA0410', 2]], 'NORTH');
    S().erpPull();
    expect(S().tasks.find((t) => t.id === `O-${no}`)).toMatchObject({ site: 'NORTH', title: `${no} · Sunrise Aged Care` });
  });
});

describe('rollout', () => {
  it('tracks checklist items, feedback and training', () => {
    const p5 = () => S().rollout.find((p) => p.id === 'p5')!;
    const before = p5().checklist.filter((c) => c.done).length;
    S().togglePhaseItem('p5', p5().checklist.find((c) => !c.done)!.id);
    expect(p5().checklist.filter((c) => c.done).length).toBe(before + 1);
    S().addPhaseItem('p5', 'Freezer scanner check');
    expect(p5().checklist.at(-1)!.text).toBe('Freezer scanner check');
    S().updatePhase('p5', { status: 'done' });
    expect(p5().status).toBe('done');

    expect(S().sendFeedback('slow', 'ok', 'Pick')).toBe(false); // too short
    expect(S().sendFeedback('slow', 'Pick list scrolls slowly', 'Pick')).toBe(true);
    const fb = S().feedback[0];
    expect(fb).toMatchObject({ who: 'Priya S.', site: 'MAIN', status: 'new', screen: 'Pick' });
    S().setFeedbackStatus(fb.id, 'fixed', 'Faster scrolling released');
    expect(S().feedback[0]).toMatchObject({ status: 'fixed', reply: 'Faster scrolling released' });

    S().completeGuide('g-ubd');
    expect(S().training['Priya S.']['g-ubd']).toBeGreaterThan(0);
    S().completeGuide('g-ubd'); // tapping again undoes it
    expect(S().training['Priya S.']['g-ubd']).toBeUndefined();
  });
});

describe('reporting after a task is finished', () => {
  it('adds finished work to today\'s report straight away', async () => {
    const { liveFigures, reportRows } = await import('./logic');
    const before = reportRows('today', ['Priya S.'], liveFigures(S().tasks, S().events, Date.now()))[0];
    S().setUbdEnabled(false); // keep the test to cartons only
    S().openTask('T1');
    for (let i = 0; i < 8; i++) S().confirm(); // auto timing finishes the task on the last line
    const t1 = S().tasks.find((t) => t.id === 'T1')!;
    expect(t1.status).toBe('done');
    const live = liveFigures(S().tasks, S().events, Date.now());
    expect(live.finished.map((f) => f.id)).toContain('T1');
    expect(live.pickers['Priya S.'].cartons).toBe(27);
    const after = reportRows('today', ['Priya S.'], live)[0];
    expect(after.tasks).toBe(before.tasks + 1);
    expect(after.cartons).toBe(before.cartons + 27);
    expect(Object.values(live.hours).reduce((a, b) => a + b, 0)).toBe(27);
  });
});

describe('bay check-in, sign-off, loading and delivery', () => {
  it('checks the bay and blocks confirming when the bay scan is required', () => {
    S().openTask('T1');
    S().scanBay('DG-99-Z9');
    expect(S().events.at(-1)!.type).toBe('bay_mismatch');
    S().setCosts({ bayScan: 'required' });
    S().confirm();
    expect(S().tasks.find((t) => t.id === 'T1')!.lines[0].done).toBe(false); // blocked
    S().scanBay('DG-04-C1');
    expect(S().tasks.find((t) => t.id === 'T1')!.lines[0].bayAt).toBeGreaterThan(0);
    S().confirm();
    expect(S().tasks.find((t) => t.id === 'T1')!.lines[0].done).toBe(true);
  });

  it('sends a wrong pick back, then checks, signs and loads it', async () => {
    const { errorCosts } = await import('./logic');
    S().setUbdEnabled(false);
    S().openTask('T1');
    for (let i = 0; i < 8; i++) S().confirm();
    const rice = S().stock.MAIN.DG2001;
    S().sendBack('T1', 'Wrong product picked');
    const t = () => S().tasks.find((x) => x.id === 'T1')!;
    expect(t().status).toBe('paused');
    expect(t().lines.every((l) => !l.done)).toBe(true);
    expect(S().stock.MAIN.DG2001).toBe(rice + 2); // cartons back in stock
    const c = errorCosts(S().events, S().erp.orders, S().costs, Date.now());
    expect(c.pickers.find((r) => r.name === 'Priya S.')!.repicks).toBe(1);

    S().openTask('T1');
    for (let i = 0; i < 8; i++) S().confirm();
    S().signTask('T1', 'picker', 'Priya S.', 'data:image/png;base64,AA');
    S().checkTask('T1', { name: 'Dana M.', image: 'data:image/png;base64,BB' });
    S().loadTask('T1', 'Lee', 'data:image/png;base64,CC');
    expect(t().signatures).toMatchObject({ picker: { name: 'Priya S.' }, supervisor: { name: 'Dana M.' }, driver: { name: 'Lee' } });
    expect(S().erp.orders.find((o) => o.orderNo === 'SO-48213')!.loadedAt).toBeGreaterThan(0);
    S().markDelivered('SO-48213');
    expect(S().erp.orders.find((o) => o.orderNo === 'SO-48213')!.status).toBe('delivered');
  });

  it('classifies delivery against the promised window and reschedules', async () => {
    const { deliveryState, atTime } = await import('./logic');
    const o = { run: 'R1' as const, deliveryDate: '2030-01-07', status: 'allocated' as const };
    const dep = atTime('2030-01-07', '13:30');
    expect(deliveryState(o, dep - 3 * 3600e3)).toBe('on_track');
    expect(deliveryState(o, dep - 20 * 60e3)).toBe('at_risk');
    expect(deliveryState(o, dep + 10 * 60e3)).toBe('missed_run');
    expect(deliveryState(o, dep + 3 * 3600e3)).toBe('late');
    expect(deliveryState({ ...o, deliveredAt: dep + 50 * 60e3 }, dep + 4 * 3600e3)).toBe('delivered');
    expect(deliveryState({ ...o, deliveredAt: dep + 3 * 3600e3 }, dep + 4 * 3600e3)).toBe('delivered_late');

    S().rescheduleOrder('SO-48229', 'R4', '2030-01-08');
    S().erpPull(); // the unstarted task is rebuilt for the new run/date
    expect(S().erp.orders.find((x) => x.orderNo === 'SO-48229')).toMatchObject({ deliveryDate: '2030-01-08', version: 2 });
    expect(S().tasks.filter((t) => t.lines.some((l) => l.split.some((x) => x.orderNo === 'SO-48229')) && t.id.startsWith('O-'))).toHaveLength(1);
  });
});
