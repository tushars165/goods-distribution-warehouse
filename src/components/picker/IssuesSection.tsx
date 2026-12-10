'use client';

import { Flag } from 'lucide-react';
import { useState } from 'react';
import { Chip } from '@/components/ui';
import { PRODUCTS } from '@/lib/data';
import { useStore } from '@/lib/store';
import { FLAG_KIND, type FlagKind, hm, ISSUE_ICON as ICON, useMyIssues, useMyTasks } from './shared';

export default function IssuesSection() {
  const lineAction = useStore((s) => s.lineAction);
  const mine = useMyTasks();
  const [kind, setKind] = useState<FlagKind | 'all'>('all');
  const rows = useMyIssues();
  const taskById = Object.fromEntries(mine.map((t) => [t.id, t]));
  const shown = rows.filter((r) => kind === 'all' || r.kind === kind);
  const openCount = rows.filter((r) => r.status === 'open').length;
  const current = mine.find((t) => t.status !== 'done');

  return (
    <div className="stack">
      <div className="pk-head">
        <div>
          <p className="small">Everything you flagged today. Supervisors see each one on their dashboard straight away.</p>
        </div>
        <Chip tone={openCount ? 'bad' : 'good'}>{openCount} open · {rows.length - openCount} resolved</Chip>
      </div>

      <div className="pk-issue-tiles">
        {FLAG_KIND.map(([k, label, tone]) => {
          const Icon = ICON[k];
          const n = rows.filter((r) => r.kind === k).length;
          const open = rows.filter((r) => r.kind === k && r.status === 'open').length;
          return (
            <button key={k} type="button" className={`pk-issue-tile t-${tone}`} aria-pressed={kind === k} onClick={() => setKind(kind === k ? 'all' : k)}>
              <Icon className="icon" />
              <strong className="num">{n}</strong>
              <span>{label}</span>
              <small>{open} open</small>
            </button>
          );
        })}
      </div>

      <div className="pk-home">
        <div className="panel">
          <div className="panel-h">
            <h2>{kind === 'all' ? 'All issues' : FLAG_KIND.find((f) => f[0] === kind)![1]}</h2>
            {kind !== 'all' && <button type="button" className="btn ghost" onClick={() => setKind('all')}>Show all</button>}
          </div>
          <div className="panel-b flush">
            {shown.map((r) => {
              const p = PRODUCTS[r.code];
              const t = taskById[r.taskId];
              const tone = FLAG_KIND.find((f) => f[0] === r.kind)![2];
              const Icon = ICON[r.kind];
              return (
                <div className="pk-row pk-issue" key={r.id}>
                  <span className={`pk-issue-ico t-${tone}`}><Icon className="icon" /></span>
                  <div className="grow">
                    <strong>{p.name}</strong>
                    <div className="what"><span className="mono">{p.location} · {r.code}</span> · {t.title}</div>
                  </div>
                  <div className="pk-issue-meta">
                    <Chip tone={tone}>{r.label}</Chip>
                    <span className="small muted num">{hm(r.at)} · {r.status === 'open' ? 'open' : 'resolved'}</span>
                  </div>
                </div>
              );
            })}
            {!shown.length && <p className="empty">No issues {kind === 'all' ? 'flagged yet' : 'of this kind'}. 👍</p>}
          </div>
        </div>

        <div className="panel">
          <div className="panel-h">
            <h2>Flag a line</h2>
            <span className="sub">{current ? current.title : 'No open task'}</span>
          </div>
          <div className="panel-b flush">
            {current?.lines.map((l, i) =>
              l.done ? null : (
                <div className="pk-row" key={l.code}>
                  <span className="li-st">{i + 1}</span>
                  <div className="grow">
                    <strong>{PRODUCTS[l.code].name}</strong>
                    <div className="what mono">{PRODUCTS[l.code].location} · {l.req} CTN</div>
                  </div>
                  <button type="button" className="btn touch warn" onClick={() => lineAction(current.id, i, 'flag')}>
                    <Flag className="icon" /> Flag
                  </button>
                </div>
              ),
            )}
            {current && current.lines.every((l) => l.done) && <p className="empty">Every line on this task is closed.</p>}
            {!current && <p className="empty">Nothing to flag right now.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
