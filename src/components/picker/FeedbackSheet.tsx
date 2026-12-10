'use client';

import { Bug, Gauge, HelpCircle, Lightbulb } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import type { FeedbackCategory } from '@/lib/types';

export const FEEDBACK_KIND: [FeedbackCategory, string, typeof Bug][] = [
  ['bug', 'Something’s wrong', Bug],
  ['slow', 'Too slow', Gauge],
  ['confusing', 'Confusing', HelpCircle],
  ['idea', 'Idea', Lightbulb],
];

/** Quick feedback from the floor: a category, a sentence, and the screen it's about. */
export default function FeedbackSheet({ open, screen, onClose }: { open: boolean; screen: string; onClose: () => void }) {
  const sendFeedback = useStore((s) => s.sendFeedback);
  const [cat, setCat] = useState<FeedbackCategory>('idea');
  const [text, setText] = useState('');
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Send feedback"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (sendFeedback(cat, text, screen)) {
            setText('');
            onClose();
          }
        }}
      >
        <div className="grab" aria-hidden />
        <h3 style={{ fontSize: '1.3rem' }}>Send feedback</h3>
        <p className="muted small">About: {screen}. Your supervisor and the PickFlow team read every message.</p>
        <div className="fb-kinds" role="radiogroup" aria-label="Kind of feedback">
          {FEEDBACK_KIND.map(([k, label, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={cat === k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>
              <Icon className="icon" />
              {label}
            </button>
          ))}
        </div>
        <textarea
          className="input"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What happened, or what would make picking easier?"
          aria-label="Your feedback"
          autoFocus
        />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn touch ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn touch primary" disabled={text.trim().length < 3}>Send</button>
        </div>
      </form>
    </div>
  );
}
