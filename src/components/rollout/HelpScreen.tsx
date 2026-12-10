'use client';

import { Mail, Phone } from 'lucide-react';
import { Panel } from '@/components/ui';
import { GUIDES, SUPPORT } from '@/lib/data';

/** Help for office staff, plus the same picker guides the iPads show (handy when training someone). */
export default function HelpScreen() {
  const staff = GUIDES.filter((g) => g.for === 'staff');
  const picker = GUIDES.filter((g) => g.for === 'picker');
  const list = (gs: typeof GUIDES) => (
    <div className="help-grid">
      {gs.map((g) => (
        <article className="help-card" key={g.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>{g.title}</h3>
            <span className="small muted">{g.minutes} min</span>
          </div>
          <ol>{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        </article>
      ))}
    </div>
  );
  return (
    <main className="page">
      <div className="page-head">
        <p className="lede">Short guides for supervisors and admins, the guides pickers see on the iPad, and who to call.</p>
      </div>
      <div className="stack">
        <Panel title="For supervisors and admins">{list(staff)}</Panel>
        <Panel title="For pickers" sub="The same guides appear under Help & training on every iPad. Their progress is in Rollout → Training log.">{list(picker)}</Panel>
        <Panel title="Support">
          <div className="row" style={{ gap: 24 }}>
            <span className="row"><Phone className="icon" /> <strong>{SUPPORT.phone}</strong></span>
            <span className="row"><Mail className="icon" /> <strong>{SUPPORT.email}</strong></span>
            <span className="muted">{SUPPORT.hours}</span>
          </div>
        </Panel>
      </div>
    </main>
  );
}
