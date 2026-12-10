'use client';

import { useState } from 'react';
import { Panel, ProgressBar, Segmented } from '@/components/ui';
import { RUNS } from '@/lib/data';
import type { BoardTask, RunCode } from '@/lib/types';
import { matchesFilter } from './KpiRow';

type By = 'picker' | 'run';
const COLS = [
  ['waiting', 'Waiting'],
  ['in_progress', 'In progress'],
  ['awaiting_check', 'Awaiting check'],
  ['completed', 'Completed'],
  ['discrepancy', 'Discrepancy'],
] as const;

/** Orders and cartons per picker or per delivery run, split by board status. */
export default function TotalsPanel({ rows }: { rows: BoardTask[] }) {
  const [by, setBy] = useState<By>('picker');
  const keys =
    by === 'picker'
      ? [...new Set(rows.map((r) => r.picker || ''))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
      : (Object.keys(RUNS) as RunCode[]);
  const groupOf = (k: string) => rows.filter((r) => (by === 'picker' ? (r.picker || '') === k : r.run === k));
  const sum = (rs: BoardTask[], f: (r: BoardTask) => number) => rs.reduce((a, r) => a + f(r), 0);

  return (
    <Panel
      title="Totals"
      sub={`Orders and cartons by ${by === 'picker' ? 'picker' : 'delivery run'}, split by status`}
      actions={<Segmented options={[['picker', 'By picker'], ['run', 'By run']] as const} value={by} onChange={setBy} label="Group totals" />}
      flush
    >
      <div className="table-wrap">
        <table className="tbl totals-tbl">
          <thead>
            <tr>
              <th>{by === 'picker' ? 'Picker' : 'Run'}</th>
              <th className="r">Tasks</th>
              <th className="r">Orders</th>
              <th>Cartons picked</th>
              {COLS.map(([k, l]) => <th key={k} className="r">{l}</th>)}
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const rs = groupOf(k);
              if (!rs.length) return null;
              const ctn = sum(rs, (r) => r.cartons);
              const picked = sum(rs, (r) => r.picked);
              return (
                <tr key={k || 'none'}>
                  <td><strong>{by === 'picker' ? k || 'Unassigned' : RUNS[k as RunCode]}</strong></td>
                  <td className="r num">{rs.length}</td>
                  <td className="r num">{sum(rs, (r) => r.orders)}</td>
                  <td>
                    <div className="prog-cell">
                      <ProgressBar value={picked} max={ctn} tone={picked === ctn ? 'good' : undefined} label={`${k} cartons`} />
                      <span className="num small" style={{ whiteSpace: 'nowrap' }}>{picked}/{ctn}</span>
                    </div>
                  </td>
                  {COLS.map(([c]) => {
                    const inC = rs.filter((r) => matchesFilter(r, c));
                    return (
                      <td key={c} className={`r num ${inC.length ? '' : 'muted'}`}>
                        {inC.length ? <>{sum(inC, (r) => r.orders)} <span className="small muted">/ {sum(inC, (r) => r.cartons)} CTN</span></> : '–'}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td><strong>All</strong></td>
              <td className="r num"><strong>{rows.length}</strong></td>
              <td className="r num"><strong>{sum(rows, (r) => r.orders)}</strong></td>
              <td className="num small"><strong>{sum(rows, (r) => r.picked)}/{sum(rows, (r) => r.cartons)} CTN</strong></td>
              {COLS.map(([c]) => {
                const inC = rows.filter((r) => matchesFilter(r, c));
                return <td key={c} className="r num"><strong>{sum(inC, (r) => r.orders)}</strong> <span className="small muted">/ {sum(inC, (r) => r.cartons)}</span></td>;
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="small muted" style={{ padding: '10px 18px' }}>Each status cell shows orders / cartons. Paused tasks count as in progress.</p>
    </Panel>
  );
}
