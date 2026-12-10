'use client';

import { needsUbd, ubdSum, ubdTarget } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickLine } from '@/lib/types';

export default function UbdBlock({ line }: { line: PickLine }) {
  const customers = useStore((s) => s.customers);
  const { ubdAdd, ubdScan, ubdSetDate, ubdQty, ubdRemove } = useStore.getState();
  if (!needsUbd(line, customers)) return null;

  const target = ubdTarget(line);
  const sum = ubdSum(line);
  const allDated = line.ubd.every((b) => !!b.date);
  const complete = target === 0 || (sum === target && allDated && line.ubd.length > 0);
  const who = line.split.filter((s) => customers[s.customer]?.ubdRequired).map((s) => customers[s.customer].name);

  return (
    <div className={`ubd ${complete ? 'done' : ''}`}>
      <div className="ubd-h">
        <span>{complete ? '✓ Use-by dates recorded' : '⚑ Use-by dates required'}</span>
        <span className="num">
          {sum} of {target} CTN dated
        </span>
      </div>
      <p className="small">
        Required for {who.join(', ')}. Scan the GS1-128 label on each carton, or enter the date by hand.
        {sum > target && <strong> Batches add up to more than the picked quantity.</strong>}
        {!allDated && <strong> Every batch needs a date.</strong>}
      </p>
      {line.ubd.map((b, i) => (
        <div className="ubd-batch" key={i}>
          <label className="sr-only" htmlFor={`ubd-${i}`}>
            Use-by date for batch {i + 1}
          </label>
          <input id={`ubd-${i}`} type="date" value={b.date} onChange={(e) => ubdSetDate(i, e.target.value)} />
          <div className="stepper sm">
            <button type="button" onClick={() => ubdQty(i, -1)} disabled={b.qty <= 0} aria-label="One carton fewer">
              −
            </button>
            <output aria-live="polite">{b.qty}</output>
            <button type="button" onClick={() => ubdQty(i, 1)} aria-label="One carton more">
              +
            </button>
          </div>
          <span className="small muted">CTN</span>
          <span className="spacer" />
          <button type="button" className="btn ghost sm" onClick={() => ubdRemove(i)} aria-label={`Remove batch ${i + 1}`}>
            ✕
          </button>
        </div>
      ))}
      {!complete && (
        <div className="row">
          <button type="button" className="btn touch primary" onClick={ubdScan}>
            Scan GS1 label
          </button>
          <button type="button" className="btn touch" onClick={ubdAdd}>
            + Add date by hand
          </button>
        </div>
      )}
    </div>
  );
}
