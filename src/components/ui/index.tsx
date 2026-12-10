'use client';

import type { CSSProperties, ReactNode } from 'react';
import { ZONES } from '@/lib/data';
import type { BoardStatus, ZoneCode } from '@/lib/types';

export type Tone = 'neutral' | 'good' | 'info' | 'warn' | 'bad' | 'accent' | 'orange' | 'berry';

export function Chip({ tone = 'neutral', children, tip }: { tone?: Tone; children: ReactNode; tip?: string }) {
  return (
    <span className={`chip ${tone}`} data-tip={tip}>
      {children}
    </span>
  );
}

/** Zone colour always comes with the zone name. */
export function ZoneChip({ zone }: { zone: ZoneCode }) {
  return (
    <span className="zone" style={{ '--zc': `var(${ZONES[zone].color})` } as CSSProperties}>
      <i aria-hidden />
      {ZONES[zone].name}
    </span>
  );
}

export function ProgressBar({
  value,
  max,
  tone,
  large,
  label,
}: {
  value: number;
  max: number;
  tone?: 'good' | 'warn' | 'bad';
  large?: boolean;
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      className={`progress ${tone ?? ''} ${large ? 'lg' : ''}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  touch,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  touch?: boolean;
}) {
  return (
    <div className={`seg ${touch ? 'touch' : ''}`} role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} onClick={onChange} />;
}

export function Panel({
  title,
  sub,
  actions,
  children,
  flush,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`panel ${className ?? ''}`}>
      <div className="panel-h">
        <div>
          <h2>{title}</h2>
          {sub && <div className="sub">{sub}</div>}
        </div>
        {actions}
      </div>
      <div className={`panel-b ${flush ? 'flush' : ''}`}>{children}</div>
    </section>
  );
}

export const STATUS_META: Record<BoardStatus, { label: string; tone: Tone }> = {
  waiting: { label: 'Waiting', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'info' },
  paused: { label: 'Paused', tone: 'warn' },
  awaiting_check: { label: 'Awaiting check', tone: 'warn' },
  completed: { label: 'Completed', tone: 'good' },
  discrepancy: { label: 'Discrepancy', tone: 'bad' },
};

export function StatusChip({ status }: { status: BoardStatus }) {
  const m = STATUS_META[status];
  return <Chip tone={m.tone}>{m.label}</Chip>;
}
