'use client';

import { CheckCircle2, ChevronDown, Circle, Mail, MessageSquarePlus, Phone } from 'lucide-react';
import { useState } from 'react';
import { Chip, ProgressBar, type Tone } from '@/components/ui';
import { GUIDES, SUPPORT } from '@/lib/data';
import { useStore } from '@/lib/store';
import type { FeedbackStatus } from '@/lib/types';
import { FEEDBACK_KIND } from './FeedbackSheet';

export const FB_STATUS: Record<FeedbackStatus, [string, Tone]> = {
  new: ['New', 'info'],
  planned: ['Being worked on', 'warn'],
  fixed: ['Fixed', 'good'],
  wont: ['Not planned', 'neutral'],
};

/** Short guides with a "done" tick (the training record), your feedback and how to get help. */
export default function HelpSection({ onFeedback }: { onFeedback: () => void }) {
  const user = useStore((s) => s.user);
  const training = useStore((s) => s.training);
  const feedback = useStore((s) => s.feedback);
  const completeGuide = useStore((s) => s.completeGuide);
  const [open, setOpen] = useState<string | null>(null);
  const guides = GUIDES.filter((g) => g.for === 'picker');
  const done = (user && training[user]) || {};
  const doneCount = guides.filter((g) => done[g.id]).length;
  const mine = feedback.filter((f) => f.who === user);

  return (
    <div className="stack">
      <div className="pk-head">
        <p className="small">Short guides for every part of picking. Tick each one off when you’ve done it; your supervisor sees your training record.</p>
        <button type="button" className="btn touch primary" onClick={onFeedback}><MessageSquarePlus className="icon" /> Send feedback</button>
      </div>

      <div className="pk-home">
        <div className="panel">
          <div className="panel-h">
            <h2>Training guides</h2>
            <span className="sub">{doneCount} of {guides.length} done</span>
          </div>
          <div className="panel-b stack">
            <ProgressBar value={doneCount} max={guides.length} tone={doneCount === guides.length ? 'good' : undefined} label="Guides completed" />
            <ul className="guides">
              {guides.map((g) => {
                const isOpen = open === g.id;
                const at = done[g.id];
                return (
                  <li key={g.id} className={at ? 'done' : ''}>
                    <button type="button" className="guide-h" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen}>
                      {at ? <CheckCircle2 className="icon ok" /> : <Circle className="icon" />}
                      <span className="grow"><strong>{g.title}</strong><small>{g.minutes} min</small></span>
                      <ChevronDown className="icon" style={{ transform: isOpen ? 'rotate(180deg)' : undefined }} />
                    </button>
                    {isOpen && (
                      <div className="guide-b">
                        <ol>{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                        <button type="button" className={`btn touch ${at ? '' : 'good'}`} onClick={() => completeGuide(g.id)}>
                          {at ? `Done ${new Date(at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })} · undo` : 'I’ve done this'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="stack">
          <div className="panel">
            <div className="panel-h"><h2>Your feedback</h2><span className="sub">{mine.length} sent</span></div>
            <div className="panel-b flush">
              {mine.map((f) => {
                const kind = FEEDBACK_KIND.find((k) => k[0] === f.category)!;
                return (
                  <div className="pk-row fb-row" key={f.id}>
                    <div className="grow">
                      <div className="row" style={{ gap: 6 }}>
                        <Chip>{kind[1]}</Chip>
                        <Chip tone={FB_STATUS[f.status][1]}>{FB_STATUS[f.status][0]}</Chip>
                        <span className="small muted">{new Date(f.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })} · {f.screen}</span>
                      </div>
                      <p style={{ marginTop: 6 }}>{f.text}</p>
                      {f.reply && <p className="fb-reply small">{f.reply}</p>}
                    </div>
                  </div>
                );
              })}
              {!mine.length && <p className="empty">Nothing sent yet. Tell us what slows you down.</p>}
            </div>
          </div>
          <div className="panel">
            <div className="panel-h"><h2>Need help now?</h2></div>
            <div className="panel-b stack">
              <p className="small">Ask your supervisor first. For iPad or app problems:</p>
              <p className="row"><Phone className="icon" /> <strong>{SUPPORT.phone}</strong></p>
              <p className="row"><Mail className="icon" /> <strong>{SUPPORT.email}</strong></p>
              <p className="small muted">{SUPPORT.hours}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
