'use client';

import { Lock } from 'lucide-react';
import { Chip, Segmented } from '@/components/ui';
import { PERIODS } from '@/lib/data';
import { fmtMinutes, reportRows, taskPicked, teamBenchmark } from '@/lib/logic';
import { useLiveFigures } from '@/lib/hooks';
import { type Period, useStore } from '@/lib/store';
import { useMyEvents, useMyIssues, useMyTasks } from './shared';

const PERIOD_OPTS = Object.entries(PERIODS).map(([k, v]) => [k as Period, v.label] as const);

/** The picker's own figures only: no names, no ranking against colleagues. */
export default function PerformanceSection() {
  const user = useStore((s) => s.user);
  const period = useStore((s) => s.period);
  const setPeriod = useStore((s) => s.setPeriod);
  const benchmarks = useStore((s) => s.benchmarks);
  const bench = teamBenchmark(benchmarks);
  const events = useMyEvents();
  const issues = useMyIssues();
  const mine = useMyTasks();
  const live = useLiveFigures();
  const r = user ? reportRows(period, [user], live)[0] : undefined;
  const finishedToday = live.finished.filter((f) => f.picker === user);

  // Live accuracy from this shift's own picks.
  const picks = events.filter((e) => e.type === 'pick');
  const scanned = picks.filter((e) => !(e.detail as { manual?: boolean }).manual).length;
  const wrong = events.filter((e) => e.type === 'scan_mismatch').length;
  const liveCtn = mine.reduce((a, t) => a + taskPicked(t), 0);
  const scanRate = picks.length ? Math.round((scanned / picks.length) * 100) : null;

  const rate = r?.cph ?? 0;
  const max = Math.max(60, rate, bench) * 1.1;
  const on = rate >= bench;

  return (
    <div className="stack">
      <div className="pk-head">
        <p className="small"><Lock className="icon" style={{ width: 13, verticalAlign: -2 }} /> Only you see these figures. Paused time and time between tasks aren’t counted.</p>
        <Segmented options={PERIOD_OPTS} value={period} onChange={setPeriod} label="Period" touch />
      </div>

      {r ? (
        <>
          <div className="panel">
            <div className="panel-b stack">
              <div className="perf-head">
                <div>
                  <span className="clockcard-k" style={{ color: 'var(--muted)' }}>Cartons per hour · {PERIODS[period].label.toLowerCase()}</span>
                  <div className="perf-big num">{rate.toFixed(1)}</div>
                </div>
                <Chip tone={on ? 'good' : 'warn'}>{on ? 'On target' : `${(bench - rate).toFixed(1)} below target`}</Chip>
                <span className={`num ${r.delta >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {r.delta >= 0 ? '▲' : '▼'} {Math.abs(r.delta * 100).toFixed(0)}% vs {PERIODS[period].prev}
                </span>
              </div>
              <div className="bench">
                <div className="bench-row" style={{ gridTemplateColumns: '70px minmax(0,1fr) 48px' }}>
                  <span>You</span>
                  <div className="bench-track">
                    <div className={`bench-fill ${on ? '' : 'below'}`} style={{ width: `${(rate / max) * 100}%` }} />
                    <div className="bench-mark" style={{ left: `${(bench / max) * 100}%` }} aria-hidden />
                  </div>
                  <span className="num" style={{ textAlign: 'right' }}>{rate.toFixed(1)}</span>
                </div>
              </div>
              <div className="legend" style={{ marginTop: 0 }}>
                <span><i className="line" /> Target {bench.toFixed(1)} CTN/hr (set from the zone benchmarks)</span>
              </div>
            </div>
          </div>

          <div className="pk-stats">
            <div><span><strong>{r.cartons.toLocaleString('en-AU')}</strong><small>cartons</small></span></div>
            <div><span><strong>{r.orders}</strong><small>orders</small></span></div>
            <div><span><strong>{r.tasks}</strong><small>tasks done</small></span></div>
            <div><span><strong>{fmtMinutes(r.activeMin)}</strong><small>active picking</small></span></div>
            <div><span><strong>{r.avgOrderMin.toFixed(1)} min</strong><small>per order</small></span></div>
            <div><span><strong>{r.gapMin.toFixed(1)} min</strong><small>between tasks</small></span></div>
            <div><span><strong>{r.discrepancies}</strong><small>discrepancies</small></span></div>
          </div>
        </>
      ) : (
        <div className="panel"><p className="empty">No figures yet. They appear after your first finished task.</p></div>
      )}

      <div className="panel">
        <div className="panel-h"><h2>Tasks you finished today</h2><span className="sub">Counted in your figures straight away</span></div>
        <div className="panel-b flush">
          {finishedToday.map((t) => {
            const rate = t.activeMin > 0 ? t.cartons / (t.activeMin / 60) : 0;
            return (
              <div className="pk-row" key={t.id}>
                <span className="num small muted" style={{ minWidth: 48 }}>{new Date(t.finishedAt).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}</span>
                <div className="grow">
                  <strong>{t.title}</strong>
                  <div className="what">{t.cartons} of {t.required} CTN · {t.orders} order{t.orders === 1 ? '' : 's'} · {fmtMinutes(Math.round(t.activeMin))} active</div>
                </div>
                <Chip tone={rate >= bench ? 'good' : 'warn'}>{rate.toFixed(1)} CTN/hr</Chip>
                {t.discrepancies > 0 && <Chip tone="bad">{t.discrepancies} issue{t.discrepancies === 1 ? '' : 's'}</Chip>}
                <Chip tone={t.checked ? 'good' : 'neutral'}>{t.checked ? 'Checked' : 'Awaiting check'}</Chip>
              </div>
            );
          })}
          {!finishedToday.length && <p className="empty">Finish a task and it shows up here with your time and rate.</p>}
        </div>
      </div>

      <div className="panel">
        <div className="panel-h"><h2>This shift, live</h2><span className="sub">From your picks on this iPad</span></div>
        <div className="panel-b">
          <div className="pk-stats" style={{ margin: 0 }}>
            <div><span><strong>{liveCtn}</strong><small>cartons picked now</small></span></div>
            <div><span><strong>{scanRate === null ? '–' : `${scanRate}%`}</strong><small>lines confirmed by scan</small></span></div>
            <div><span><strong>{wrong}</strong><small>wrong products caught</small></span></div>
            <div><span><strong>{issues.length}</strong><small>issues flagged</small></span></div>
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>Scanning each line keeps accuracy high; manual confirms are fine when a label won’t scan.</p>
        </div>
      </div>
    </div>
  );
}
