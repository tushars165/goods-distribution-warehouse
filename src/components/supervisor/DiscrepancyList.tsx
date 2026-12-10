'use client';

import { Chip, Panel } from '@/components/ui';
import { useCan, useStore } from '@/lib/store';

export default function DiscrepancyList() {
  const seed = useStore((s) => s.discrepancies);
  const live = useStore((s) => s.liveDiscrepancies);
  const resolve = useStore((s) => s.resolveDiscrepancy);
  const can = useCan('discrepancies.review');
  const liveIds = new Set(live.map((d) => d.id));
  const open = [...live].reverse().concat(seed).filter((d) => d.status === 'open');
  const closed = live.length + seed.length - open.length;
  return (
    <Panel title="Discrepancies" sub={`${open.length} open${closed ? ` · ${closed} resolved` : ''}`} flush>
      {open.length === 0 && <p className="empty">Nothing waiting for a decision.</p>}
      {open.map((d) => (
        <div className="disc" key={d.id}>
          <div className="disc-h">
            <Chip tone="bad">Open</Chip>
            {liveIds.has(d.id) && <Chip tone="info">● Live</Chip>}
            <span>
              {d.who} · {d.task}
            </span>
          </div>
          <p>{d.text}</p>
          {can && <div className="row">
            <button type="button" className="btn sm primary" onClick={() => resolve(d.id, 'ok')}>
              Accept
            </button>
            <button type="button" className="btn sm" onClick={() => resolve(d.id, 'back')}>
              Send back
            </button>
          </div>}
        </div>
      ))}
    </Panel>
  );
}
