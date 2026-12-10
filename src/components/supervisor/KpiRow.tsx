'use client';

import { STATUS_META } from '@/components/ui';
import { type BoardFilter, useStore } from '@/lib/store';
import type { BoardTask } from '@/lib/types';

const CARDS: Exclude<BoardFilter, 'all'>[] = ['waiting', 'in_progress', 'awaiting_check', 'completed', 'discrepancy'];

/** Paused tasks count as "in progress" on the board. */
export const matchesFilter = (r: BoardTask, f: BoardFilter) =>
  f === 'all' || r.status === f || (f === 'in_progress' && r.status === 'paused');

export default function KpiRow({ rows }: { rows: BoardTask[] }) {
  const filter = useStore((s) => s.filter);
  const setFilter = useStore((s) => s.setFilter);
  return (
    <div className="kpi-row">
      {CARDS.map((c) => {
        const inC = rows.filter((r) => matchesFilter(r, c));
        const ctn = inC.reduce((a, r) => a + r.cartons, 0);
        const orders = inC.reduce((a, r) => a + r.orders, 0);
        const m = STATUS_META[c];
        return (
          <button key={c} type="button" className="kpi" aria-pressed={filter === c} onClick={() => setFilter(c)}>
            <span className="k-label">
              <span className={`dot ${m.tone}`} aria-hidden />
              {m.label}
            </span>
            <span className="k-val num" style={{ display: 'block' }}>{orders}</span>
            <span className="k-sub num">
              orders · {ctn} CTN · {inC.length} task{inC.length === 1 ? '' : 's'}
            </span>
          </button>
        );
      })}
    </div>
  );
}
