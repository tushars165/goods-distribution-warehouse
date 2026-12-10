import { describe, expect, it } from 'vitest';
import { BENCHMARKS, CUSTOMERS, PRODUCTS, seedTasks } from './data';
const PRODUCTS_LOC = (c: string) => PRODUCTS[c].location;
import {
  boardStatus,
  cph,
  elapsed,
  finishBlockers,
  fmtDuration,
  initials,
  needsUbd,
  nextOpenLine,
  reportRows,
  taskOrders,
  taskPicked,
  teamBenchmark,
  leaseBlock,
  splitPicked,
  splitUbd,
  routeMetres,
  describeEvent,
  taskRequired,
  ubdOk,
  ubdSum,
} from './logic';
import type { PickLine, PickTask } from './types';

const order = (): PickTask => seedTasks()[0]; // T1, Northgate Aged Care (UBD customer)
const run = (): PickTask => seedTasks()[1]; // T2, mixed customers

const pick = (l: PickLine, qty = l.req) => Object.assign(l, { done: true, qty, picked: qty });

describe('needsUbd', () => {
  it('is false for non-perishable products', () => {
    expect(needsUbd(order().lines[0])).toBe(false); // DG2001 rice
  });
  it('is true for perishable products when a customer requires UBD', () => {
    expect(needsUbd(order().lines[2])).toBe(true); // BK0105 for C101
  });
  it('is false when no customer on the line requires UBD', () => {
    expect(needsUbd(run().lines[5])).toBe(false); // DA0630 for C102 + C104
  });
  it('follows the admin customer setting', () => {
    const customers = structuredClone(CUSTOMERS);
    customers.C101.ubdRequired = false;
    expect(needsUbd(order().lines[2], customers)).toBe(false);
  });
});

describe('ubdOk', () => {
  it('passes for lines not yet picked', () => {
    expect(ubdOk(order().lines[2])).toBe(true);
  });
  it('fails when picked cartons are not all dated', () => {
    const l = pick(order().lines[2]);
    expect(ubdOk(l)).toBe(false);
    l.ubd = [{ date: '2026-12-10', qty: 2 }];
    expect(ubdOk(l)).toBe(false);
    l.ubd.push({ date: '', qty: 1 });
    expect(ubdSum(l)).toBe(3);
    expect(ubdOk(l)).toBe(false);
    l.ubd[1].date = '2026-12-12';
    expect(ubdOk(l)).toBe(true);
  });
  it('passes for lines picked at 0', () => {
    expect(ubdOk(pick(order().lines[2], 0))).toBe(true);
  });
});

describe('finishBlockers', () => {
  it('lists open lines and missing dates', () => {
    const t = order();
    expect(finishBlockers(t)).toEqual(['8 lines still to pick']);
    t.lines.forEach((l) => pick(l));
    expect(finishBlockers(t)).toEqual(['6 lines missing use-by dates']);
    t.lines.forEach((l) => (l.ubd = [{ date: '2026-12-10', qty: l.picked! }]));
    expect(finishBlockers(t)).toEqual([]);
  });
  it('uses singular wording for one line', () => {
    const t = order();
    t.lines.slice(1).forEach((l) => pick(l, 0));
    expect(finishBlockers(t)).toEqual(['1 line still to pick']);
  });
});

describe('task totals and status', () => {
  it('sums picked and required cartons', () => {
    const t = order();
    expect(taskRequired(t)).toBe(27);
    pick(t.lines[0]);
    pick(t.lines[1], 3);
    expect(taskPicked(t)).toBe(5);
  });
  it('maps task status to board status', () => {
    const t = order();
    expect(boardStatus(t)).toBe('waiting');
    expect(boardStatus({ ...t, status: 'active' })).toBe('in_progress');
    expect(boardStatus({ ...t, status: 'paused' })).toBe('paused');
    t.lines.forEach((l) => pick(l));
    expect(boardStatus({ ...t, status: 'done' })).toBe('awaiting_check');
    t.lines[3].flags.push('Damaged stock');
    expect(boardStatus({ ...t, status: 'done' })).toBe('discrepancy');
    expect(boardStatus({ ...t, status: 'done', checked: true })).toBe('completed');
  });
  it('counts distinct orders in a task', () => {
    expect(taskOrders(order())).toBe(1);
    expect(taskOrders(run())).toBe(3);
    expect(taskOrders(seedTasks()[2])).toBe(4);
  });
  it('treats a short pick as a discrepancy', () => {
    const t = order();
    t.lines.forEach((l) => pick(l));
    pick(t.lines[0], 1);
    expect(boardStatus({ ...t, status: 'done' })).toBe('discrepancy');
  });
  it('finds the next open line, wrapping', () => {
    const t = order();
    pick(t.lines[1]);
    expect(nextOpenLine(t, 0)).toBe(2);
    t.lines.forEach((l, i) => i !== 0 && pick(l));
    expect(nextOpenLine(t, 0)).toBe(0);
    pick(t.lines[0]);
    expect(nextOpenLine(t, 0)).toBe(-1);
  });
});

describe('time and rates', () => {
  it('excludes paused time from elapsed', () => {
    const t = { ...order(), elapsed: 60_000, status: 'active' as const, activeSince: 1_000 };
    expect(elapsed(t, 31_000)).toBe(90_000);
    expect(elapsed({ ...t, status: 'paused' }, 99_000)).toBe(60_000);
  });
  it('computes cartons per active hour', () => {
    expect(cph(60, 30)).toBe(120);
    expect(cph(10, 0)).toBe(0);
  });
  it('formats durations', () => {
    expect(fmtDuration(0)).toBe('0:00');
    expect(fmtDuration(65_000)).toBe('1:05');
    expect(fmtDuration(3_725_000)).toBe('1:02:05');
  });
  it('builds initials', () => {
    expect(initials('Priya S.')).toBe('PS');
    expect(initials('Tomás R.')).toBe('TR');
  });
});

describe('reportRows', () => {
  it('sorts by CTN/hr and totals 1,124 cartons today', () => {
    const rows = reportRows('today');
    expect(rows[0].name).toBe('Priya S.');
    expect(rows.reduce((a, r) => a + r.cartons, 0)).toBe(1124);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].cph).toBeGreaterThanOrEqual(rows[i].cph);
  });
  it('scales week figures with a small per-picker variation', () => {
    const priya = reportRows('week').find((r) => r.name === 'Priya S.')!;
    expect(priya.cartons).toBe(Math.round(236 * 4.8 * (1 - 2 * 0.012)));
  });
});

describe('benchmarks, roles and audit', () => {
  it('weights the team benchmark from zone benchmarks (defaults give 38)', () => {
    expect(teamBenchmark(BENCHMARKS)).toBeCloseTo(38, 0);
    expect(teamBenchmark({ ...BENCHMARKS, FZ: 60 })).toBeGreaterThan(teamBenchmark(BENCHMARKS));
  });
  it('reports average minutes per order', () => {
    const priya = reportRows('today').find((r) => r.name === 'Priya S.')!;
    expect(priya.avgOrderMin).toBeCloseTo(322 / 14);
  });
  it('describes pick events', () => {
    const text = describeEvent({ id: 'x', at: 0, who: 'Priya S.', type: 'pick', detail: { code: 'DG2001', qty: 2, req: 2, manual: true }, synced: true });
    expect(text).toBe('Basmati Rice 10kg: 2 of 2 CTN · manual confirm');
  });
});

describe('locks, ERP split and route', () => {
  it('blocks a second iPad while the lease is valid', () => {
    const t = { ...order(), lease: { device: 'iPad-1', picker: 'Priya S.', expiresAt: 1000 } };
    expect(leaseBlock(t, 'iPad-2', 'Priya S.', 500)).toMatch(/Already open on iPad-1/);
    expect(leaseBlock(t, 'iPad-1', 'Priya S.', 500)).toBeNull();
    expect(leaseBlock(t, 'iPad-2', 'Priya S.', 2000)).toBeNull(); // expired
    expect(leaseBlock(t, 'iPad-1', 'Aaron K.', 500)).toMatch(/allocated to Priya/);
  });
  it('fills customer splits in order and shares UBD batches', () => {
    const l = pick(run().lines[2], 4); // CH1120 splits 3,2,1
    expect(splitPicked(l)).toEqual([3, 1, 0]);
    expect(splitUbd([{ date: 'a', qty: 2 }, { date: 'b', qty: 2 }], [3, 1, 0])).toEqual([
      [{ date: 'a', qty: 2 }, { date: 'b', qty: 1 }],
      [{ date: 'b', qty: 1 }],
      [],
    ]);
  });
  it('estimates a walking distance for the pick route', () => {
    expect(routeMetres(order().lines.map((l) => l.code === 'x' ? '' : PRODUCTS_LOC(l.code)))).toBeGreaterThan(50);
  });
});
