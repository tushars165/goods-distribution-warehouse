'use client';

import { CheckCircle2, Circle, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, useState } from 'react';
import { Chip, Panel, ProgressBar, Switch, type Tone } from '@/components/ui';
import { GUIDES, SITES } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { isoDay, reportRows } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { PhaseStatus, RolloutPhase } from '@/lib/types';

const STATUS: Record<PhaseStatus, [string, Tone]> = {
  not_started: ['Not started', 'neutral'],
  in_progress: ['In progress', 'info'],
  done: ['Done', 'good'],
  blocked: ['Blocked', 'bad'],
};
const fmt = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
const ms = (d: string) => new Date(`${d}T12:00`).getTime();

/** Gantt-style overview: one bar per step on a shared date axis, today marked. */
function Timeline({ phases }: { phases: RolloutPhase[] }) {
  const now = useNow(60000) ?? Date.now();
  const lo = Math.min(...phases.map((p) => ms(p.start)));
  const hi = Math.max(...phases.map((p) => ms(p.end)));
  const pos = (t: number) => `${((t - lo) / (hi - lo)) * 100}%`;
  const today = isoDay(now);
  return (
    <div className="gantt" aria-label="Rollout timeline">
      {phases.map((p, i) => (
        <div className="gantt-row" key={p.id}>
          <span className="gantt-name"><b>{i + 1}</b> {p.title}</span>
          <div className="gantt-track">
            <span
              className={`gantt-bar st-${p.status}`}
              style={{ left: pos(ms(p.start)), width: `calc(${pos(ms(p.end))} - ${pos(ms(p.start))})` } as CSSProperties}
              data-tip={`${p.title}: ${fmt(p.start)} – ${fmt(p.end)} · ${STATUS[p.status][0]}`}
            />
          </div>
        </div>
      ))}
      <div className="gantt-today" style={{ left: `calc(var(--gantt-label) + (100% - var(--gantt-label)) * ${(now - lo) / (hi - lo)})` }} aria-hidden>
        <span>Today {fmt(today)}</span>
      </div>
    </div>
  );
}

function PhaseCard({ p, n, canEdit }: { p: RolloutPhase; n: number; canEdit: boolean }) {
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const { updatePhase, togglePhaseItem, addPhaseItem } = useStore.getState();
  const [text, setText] = useState('');
  const staff = users.filter((u) => (roles[u.role] ?? []).includes('dashboard.view')).map((u) => u.name);
  const done = p.checklist.filter((c) => c.done).length;
  return (
    <article className={`phase st-${p.status}`}>
      <div className="phase-h">
        <span className="phase-n">{p.status === 'done' ? '✓' : n}</span>
        <div className="grow">
          <h3>{p.title}</h3>
          <p className="small muted">{p.goal}</p>
        </div>
        <Chip tone={STATUS[p.status][1]}>{STATUS[p.status][0]}</Chip>
      </div>
      <div className="phase-meta">
        <label>Status
          <select className="input" value={p.status} disabled={!canEdit} onChange={(e) => updatePhase(p.id, { status: e.target.value as PhaseStatus })}>
            {(Object.keys(STATUS) as PhaseStatus[]).map((k) => <option key={k} value={k}>{STATUS[k][0]}</option>)}
          </select>
        </label>
        <label>Owner
          <select className="input" value={p.owner} disabled={!canEdit} onChange={(e) => updatePhase(p.id, { owner: e.target.value })}>
            {[...new Set([p.owner, ...staff])].map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
        <label>Start<input className="input" type="date" value={p.start} disabled={!canEdit} onChange={(e) => e.target.value && updatePhase(p.id, { start: e.target.value })} /></label>
        <label>End<input className="input" type="date" value={p.end} disabled={!canEdit} onChange={(e) => e.target.value && updatePhase(p.id, { end: e.target.value })} /></label>
      </div>
      <div className="prog-cell">
        <ProgressBar value={done} max={Math.max(1, p.checklist.length)} tone={done === p.checklist.length ? 'good' : undefined} label={`${p.title} checklist`} />
        <span className="num small">{done}/{p.checklist.length}</span>
      </div>
      <ul className="phase-list">
        {p.checklist.map((c) => (
          <li key={c.id}>
            <button type="button" disabled={!canEdit} onClick={() => togglePhaseItem(p.id, c.id)} aria-pressed={c.done}>
              {c.done ? <CheckCircle2 className="icon ok" /> : <Circle className="icon" />}
              <span className={c.done ? 'struck' : ''}>{c.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {canEdit && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            addPhaseItem(p.id, text);
            setText('');
          }}
        >
          <input className="input" style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a checklist item" aria-label={`New item for ${p.title}`} />
          <button type="submit" className="btn" disabled={!text.trim()}><Plus className="icon" /> Add</button>
        </form>
      )}
    </article>
  );
}

/** Pilot group vs everyone else on today's figures, scan accuracy, feedback and training. */
function Pilot() {
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const events = useStore((s) => s.events);
  const feedback = useStore((s) => s.feedback);
  const training = useStore((s) => s.training);
  const updateUser = useStore((s) => s.updateUser);
  const canEdit = useCan('rollout.manage');
  const pickers = users.filter((u) => u.active && (roles[u.role] ?? []).includes('tasks.pick') && !(roles[u.role] ?? []).includes('dashboard.view'));
  const guides = GUIDES.filter((g) => g.for === 'picker');
  const group = (pilot: boolean) => {
    const names = pickers.filter((u) => !!u.pilot === pilot).map((u) => u.name);
    const rows = reportRows('today', names);
    const ctn = rows.reduce((a, r) => a + r.cartons, 0);
    const min = rows.reduce((a, r) => a + r.activeMin, 0);
    const orders = rows.reduce((a, r) => a + r.orders, 0);
    const disc = rows.reduce((a, r) => a + r.discrepancies, 0);
    const picks = events.filter((e) => e.type === 'pick' && e.who && names.includes(e.who));
    const scanned = picks.filter((e) => !(e.detail as { manual?: boolean }).manual).length;
    const trained = names.reduce((a, n) => a + guides.filter((g) => training[n]?.[g.id]).length, 0);
    return {
      n: names.length,
      rate: min ? ctn / (min / 60) : 0,
      discPer100: orders ? (disc / orders) * 100 : 0,
      scan: picks.length ? Math.round((scanned / picks.length) * 100) : null,
      feedback: feedback.filter((f) => names.includes(f.who)).length,
      trained: names.length ? Math.round((trained / (names.length * guides.length)) * 100) : 0,
    };
  };
  const a = group(true);
  const b = group(false);
  const rows: [string, string, string][] = [
    ['Pickers', String(a.n), String(b.n)],
    ['Cartons per hour (today)', a.rate.toFixed(1), b.rate.toFixed(1)],
    ['Discrepancies per 100 orders', a.discPer100.toFixed(1), b.discPer100.toFixed(1)],
    ['Lines confirmed by scan', a.scan === null ? '–' : `${a.scan}%`, b.scan === null ? '–' : `${b.scan}%`],
    ['Feedback sent', String(a.feedback), String(b.feedback)],
    ['Training guides done', `${a.trained}%`, `${b.trained}%`],
  ];
  return (
    <div className="grid-2">
      <Panel title="Pilot group" sub="Pickers trying PickFlow first. Change this here or in Users & roles." flush>
        {pickers.map((u) => (
          <div className="sw-row" key={u.id}>
            <div className="grow"><strong>{u.name}</strong><div className="small muted">{SITES[u.homeSite].name}</div></div>
            {u.pilot && <Chip tone="accent">Pilot</Chip>}
            <Switch checked={!!u.pilot} onChange={() => canEdit && updateUser(u.id, { pilot: !u.pilot })} label={`${u.name} in pilot`} />
          </div>
        ))}
      </Panel>
      <Panel title="Pilot vs everyone else" sub="Same day, same measures" flush>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Measure</th><th className="r">Pilot</th><th className="r">Others</th></tr></thead>
            <tbody>
              {rows.map(([k, x, y]) => (
                <tr key={k}><td>{k}</td><td className="r num"><strong>{x}</strong></td><td className="r num">{y}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ padding: '10px 18px' }}>Scan rate comes from live picks in PickFlow; the other figures from today’s productivity report.</p>
      </Panel>
    </div>
  );
}

function TrainingLog() {
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const training = useStore((s) => s.training);
  const completeGuide = useStore((s) => s.completeGuide);
  const canEdit = useCan('rollout.manage');
  const pickers = users.filter((u) => u.active && (roles[u.role] ?? []).includes('tasks.pick') && !(roles[u.role] ?? []).includes('dashboard.view'));
  const guides = GUIDES.filter((g) => g.for === 'picker');
  return (
    <Panel title="Training log" sub="Pickers tick guides off on the iPad; mark in-person training here" flush>
      <div className="table-wrap">
        <table className="tbl training">
          <thead>
            <tr>
              <th>Picker</th>
              {guides.map((g) => <th key={g.id} className="c">{g.title}</th>)}
              <th className="r">Done</th>
            </tr>
          </thead>
          <tbody>
            {pickers.map((u) => {
              const t = training[u.name] ?? {};
              const n = guides.filter((g) => t[g.id]).length;
              return (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong> {u.pilot && <Chip tone="accent">Pilot</Chip>}</td>
                  {guides.map((g) => (
                    <td key={g.id} className="c">
                      <button
                        type="button"
                        className={`tr-cell ${t[g.id] ? 'on' : ''}`}
                        disabled={!canEdit}
                        onClick={() => completeGuide(g.id, u.name)}
                        aria-label={`${g.title} for ${u.name}: ${t[g.id] ? 'done' : 'not done'}`}
                        data-tip={t[g.id] ? `Done ${new Date(t[g.id]).toLocaleDateString('en-AU')}` : 'Mark as done'}
                      >
                        {t[g.id] ? '✓' : ''}
                      </button>
                    </td>
                  ))}
                  <td className="r num"><strong>{n}</strong>/{guides.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function RolloutScreen() {
  const phases = useStore((s) => s.rollout);
  const feedback = useStore((s) => s.feedback);
  const users = useStore((s) => s.users);
  const canEdit = useCan('rollout.manage');
  const now = useNow(60000) ?? Date.now();
  const items = phases.flatMap((p) => p.checklist);
  const doneItems = items.filter((c) => c.done).length;
  const current = phases.find((p) => p.status === 'in_progress') ?? phases.find((p) => p.status !== 'done');
  const full = phases.find((p) => p.id === 'p8');
  const daysToFull = full ? Math.ceil((ms(full.start) - now) / 864e5) : null;
  const openFb = feedback.filter((f) => f.status === 'new' || f.status === 'planned').length;
  const pilots = users.filter((u) => u.pilot).length;

  return (
    <main className="page">
      <div className="page-head">
        <p className="lede">The delivery plan from ERP review to full rollout and support: where each step stands, who owns it, and what is left.</p>
        <Link href="/feedback" className="btn"><MessageSquare className="icon" /> Feedback inbox{openFb ? ` (${openFb})` : ''}</Link>
      </div>

      <div className="kpi-4">
        <div className="kpi">
          <div className="k-label">Overall progress</div>
          <div className="k-val num">{Math.round((doneItems / Math.max(1, items.length)) * 100)}%</div>
          <div className="k-sub">{doneItems} of {items.length} checklist items · {phases.filter((p) => p.status === 'done').length}/{phases.length} steps done</div>
        </div>
        <div className="kpi">
          <div className="k-label"><span className="dot info" /> Current step</div>
          <div className="k-val" style={{ fontSize: '1.15rem', marginTop: 8 }}>{current ? `${phases.indexOf(current) + 1}. ${current.title}` : 'All done'}</div>
          <div className="k-sub">{current ? `${current.owner} · until ${fmt(current.end)}` : ''}</div>
        </div>
        <div className="kpi">
          <div className="k-label">Full rollout</div>
          <div className="k-val num">{daysToFull === null ? '–' : daysToFull > 0 ? `${daysToFull} d` : 'Live'}</div>
          <div className="k-sub">{full ? `starts ${fmt(full.start)} · all ${Object.keys(SITES).length} warehouses` : ''}</div>
        </div>
        <div className="kpi">
          <div className="k-label">Pilot and feedback</div>
          <div className="k-val num">{pilots}</div>
          <div className="k-sub">pilot pickers · {openFb} feedback item{openFb === 1 ? '' : 's'} open</div>
        </div>
      </div>

      <div className="stack">
        <Panel title="Timeline" sub="One bar per step; the dashed line is today">
          <Timeline phases={phases} />
        </Panel>

        <div className="phases">
          {phases.map((p, i) => <PhaseCard key={p.id} p={p} n={i + 1} canEdit={canEdit} />)}
        </div>

        <Pilot />
        <TrainingLog />
      </div>
    </main>
  );
}
