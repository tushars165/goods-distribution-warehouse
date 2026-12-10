'use client';

import { Panel, ProgressBar } from '@/components/ui';
import { RUNS } from '@/lib/data';
import type { BoardTask, RunCode } from '@/lib/types';

export default function RunProgress({ rows }: { rows: BoardTask[] }) {
  return (
    <Panel title="Delivery runs" sub="Orders and cartons per truck" flush>
      <div style={{ padding: '6px 0' }}>
        {(Object.keys(RUNS) as RunCode[]).map((run) => {
          const rs = rows.filter((r) => r.run === run);
          const total = rs.reduce((a, r) => a + r.cartons, 0);
          const done = rs.reduce((a, r) => a + r.picked, 0);
          const orders = rs.reduce((a, r) => a + r.orders, 0);
          const pct = total ? Math.round((done / total) * 100) : 0;
          return (
            <div className="run-row" key={run}>
              <div className="row">
                <strong>{RUNS[run]}</strong>
                <span className="num small muted">
                  {orders} orders · {done}/{total} CTN · {pct}%
                </span>
              </div>
              <ProgressBar value={done} max={total} tone={pct === 100 ? 'good' : undefined} label={`${RUNS[run]} progress`} />
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
