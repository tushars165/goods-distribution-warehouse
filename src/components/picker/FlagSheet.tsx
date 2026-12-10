'use client';

import { useEffect } from 'react';
import { PRODUCTS } from '@/lib/data';
import { FLAG_LABEL, type FlagReason, useCurrentTask, useStore } from '@/lib/store';

const HINT: Record<FlagReason, string> = {
  oos: 'Nothing at the location. Line is closed at 0 CTN.',
  dmg: 'Some cartons are damaged.',
  short: 'Not enough stock for the full quantity.',
  sub: 'Customer may accept a substitute product.',
  sup: 'Call a supervisor to this location.',
};

export default function FlagSheet() {
  const open = useStore((s) => s.sheetOpen);
  const task = useCurrentTask();
  const p = task ? PRODUCTS[task.lines[task.idx].code] : null;
  const { flag, closeSheet } = useStore.getState();
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && closeSheet();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, closeSheet]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={closeSheet}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Flag an issue" onClick={(e) => e.stopPropagation()}>
        <div className="grab" aria-hidden />
        <h3 style={{ fontSize: '1.3rem' }}>Flag an issue{p ? ` · ${p.name}` : ' with this line'}</h3>
        {p && <p className="mono small">{p.location} · {task!.lines[task!.idx].req} CTN required</p>}
        <p className="muted small">The supervisor sees it straight away on their dashboard.</p>
        <div className="sheet-opts">
          {(Object.keys(FLAG_LABEL) as FlagReason[]).map((r) => (
            <button key={r} type="button" className={`btn lg ${r === 'oos' ? 'danger' : ''}`} onClick={() => flag(r)}>
              <span>
                {FLAG_LABEL[r]}
                <br />
                <span className="small muted" style={{ fontWeight: 400 }}>
                  {HINT[r]}
                </span>
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="btn touch ghost" onClick={closeSheet}>
          Cancel
        </button>
      </div>
    </div>
  );
}
