'use client';

import { ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Chip, ZoneChip } from '@/components/ui';
import { PRODUCTS } from '@/lib/data';
import { useStore } from '@/lib/store';
import { useMyTasks } from './shared';

/**
 * Scan any carton. PickFlow finds the open line it belongs to, confirms the barcode
 * and jumps straight to that line. Bluetooth scanners type into the field and press Enter.
 */
export default function ScanSection() {
  const scanAny = useStore((s) => s.scanAny);
  const autoTime = useStore((s) => s.autoTime);
  const mine = useMyTasks();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const submit = (v: string) => {
    const r = scanAny(v);
    if (!r.ok) {
      setErr(r.error);
      setCode('');
      input.current?.focus();
    }
  };
  const expected = mine
    .filter((t) => t.status !== 'done')
    .flatMap((t) => t.lines.filter((l) => !l.done).map((l) => ({ t, l })))
    .slice(0, 8);

  return (
    <div className="stack">
      <div className="pk-head">
        <div>
          <p className="small">Scan any carton on your list. PickFlow finds the line, confirms the product and opens it ready to pick.</p>
        </div>
        <Chip tone={autoTime ? 'good' : 'neutral'}>{autoTime ? 'Scanning starts the task' : 'Manual timing'}</Chip>
      </div>

      <form
        className={`pk-scan ${err ? 'err' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          submit(code);
        }}
      >
        <ScanLine className="icon pk-scan-ico" aria-hidden />
        <input
          ref={input}
          className="input mono"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Scan or type a barcode"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setErr('');
          }}
          aria-label="Barcode"
        />
        <button type="submit" className="btn lg primary">Find line</button>
      </form>
      {err && <p className="note bad" role="alert">✕ {err}</p>}

      <div className="panel">
        <div className="panel-h">
          <h2>Cartons on your list</h2>
          <span className="sub">Tap one to simulate a scan</span>
        </div>
        <div className="panel-b flush">
          {expected.map(({ t, l }) => {
            const p = PRODUCTS[l.code];
            return (
              <button type="button" key={t.id + l.code} className="pk-row pk-row-btn" onClick={() => submit(p.barcode)}>
                <span className="mono pk-loc">{p.location}</span>
                <div className="grow">
                  <strong>{p.name}</strong>
                  <div className="what"><span className="mono">{p.barcode}</span> · {t.title}</div>
                </div>
                <ZoneChip zone={p.zone} />
                <span className="num small"><strong>{l.req}</strong> CTN</span>
              </button>
            );
          })}
          {!expected.length && <p className="empty">Nothing left to scan.</p>}
        </div>
      </div>
    </div>
  );
}
