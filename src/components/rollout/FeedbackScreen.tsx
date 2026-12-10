'use client';

import { useState } from 'react';
import { FEEDBACK_KIND } from '@/components/picker/FeedbackSheet';
import { FB_STATUS } from '@/components/picker/HelpSection';
import { Chip, Panel, Segmented } from '@/components/ui';
import { SITES } from '@/lib/data';
import { useCan, useStore } from '@/lib/store';
import type { FeedbackCategory, FeedbackStatus } from '@/lib/types';

type Filter = 'open' | 'all' | FeedbackStatus;

/** Everything pickers sent from the iPads: triage it, reply, and mark it fixed. */
export default function FeedbackScreen() {
  const feedback = useStore((s) => s.feedback);
  const users = useStore((s) => s.users);
  const view = useStore((s) => s.adminSite);
  const setStatus = useStore((s) => s.setFeedbackStatus);
  const canEdit = useCan('rollout.manage');
  const [filter, setFilter] = useState<Filter>('open');
  const [cat, setCat] = useState<FeedbackCategory | 'all'>('all');
  const inSite = feedback.filter((f) => view === 'all' || f.site === view);
  const shown = inSite.filter(
    (f) => (filter === 'all' || (filter === 'open' ? f.status === 'new' || f.status === 'planned' : f.status === filter)) && (cat === 'all' || f.category === cat),
  );
  const pilot = new Set(users.filter((u) => u.pilot).map((u) => u.name));

  return (
    <main className="page">
      <div className="page-head">
        <p className="lede">Feedback pickers send from the iPad, with the screen they were on. Replies show up in their Help &amp; training section.</p>
      </div>

      <div className="kpi-4">
        {(['new', 'planned', 'fixed', 'wont'] as FeedbackStatus[]).map((s) => (
          <button key={s} type="button" className="kpi" aria-pressed={filter === s} onClick={() => setFilter(filter === s ? 'open' : s)}>
            <div className="k-label">{FB_STATUS[s][0]}</div>
            <div className="k-val num">{inSite.filter((f) => f.status === s).length}</div>
            <div className="k-sub">{s === 'new' ? 'waiting for triage' : s === 'planned' ? 'being worked on' : s === 'fixed' ? 'released to the iPads' : 'decided against'}</div>
          </button>
        ))}
      </div>

      <Panel
        title="Feedback"
        sub={`${shown.length} shown`}
        actions={
          <div className="row">
            <Segmented options={[['open', 'Open'], ['all', 'All']] as const} value={filter === 'all' ? 'all' : 'open'} onChange={(v) => setFilter(v)} label="Status" />
            <select className="input" value={cat} onChange={(e) => setCat(e.target.value as FeedbackCategory | 'all')} aria-label="Kind">
              <option value="all">All kinds</option>
              {FEEDBACK_KIND.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        }
        flush
      >
        {shown.map((f) => {
          const kind = FEEDBACK_KIND.find((k) => k[0] === f.category)!;
          const Icon = kind[2];
          return (
            <div className="fb-item" key={f.id}>
              <span className={`fb-ico c-${f.category}`}><Icon className="icon" /></span>
              <div className="grow">
                <div className="row" style={{ gap: 6 }}>
                  <strong>{f.who}</strong>
                  {pilot.has(f.who) && <Chip tone="accent">Pilot</Chip>}
                  <span className="small muted">
                    {SITES[f.site]?.short} · {f.screen} · {new Date(f.at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p style={{ margin: '6px 0' }}>{f.text}</p>
                <input
                  className="input"
                  defaultValue={f.reply ?? ''}
                  placeholder="Reply to the picker (shown on their iPad)"
                  disabled={!canEdit}
                  onBlur={(e) => e.target.value !== (f.reply ?? '') && setStatus(f.id, f.status, e.target.value)}
                  aria-label={`Reply to ${f.who}`}
                />
              </div>
              <div className="fb-side">
                <Chip>{kind[1]}</Chip>
                <select className="input" value={f.status} disabled={!canEdit} onChange={(e) => setStatus(f.id, e.target.value as FeedbackStatus)} aria-label="Status">
                  {(Object.keys(FB_STATUS) as FeedbackStatus[]).map((s) => <option key={s} value={s}>{FB_STATUS[s][0]}</option>)}
                </select>
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="empty">Nothing here.</p>}
      </Panel>
    </main>
  );
}
