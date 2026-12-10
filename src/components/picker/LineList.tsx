'use client';

import { PRODUCTS, ZONES } from '@/lib/data';
import { lineHasIssue, needsUbd, ubdOk } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { PickTask } from '@/lib/types';

export default function LineList({ task }: { task: PickTask }) {
  const customers = useStore((s) => s.customers);
  const goto = useStore((s) => s.goto);
  return (
    <nav className="linelist" aria-label="Pick lines">
      <h3>All lines</h3>
      <ol>
        {task.lines.map((l, i) => {
          const p = PRODUCTS[l.code];
          const issue = lineHasIssue(l) || !ubdOk(l, customers);
          const st = !l.done ? 'todo' : issue ? 'issue' : 'ok';
          return (
            <li key={l.code}>
              <button type="button" className="li" aria-current={i === task.idx} onClick={() => goto(i)}>
                <span className={`li-st ${st}`} aria-label={st === 'todo' ? 'To pick' : st === 'ok' ? 'Picked' : 'Needs attention'}>
                  {st === 'todo' ? i + 1 : st === 'ok' ? '✓' : '!'}
                </span>
                <span className="li-body">
                  <span className="li-name" style={{ display: 'block' }}>{p.name}</span>
                  <span className="li-meta mono">
                    {p.location} · {ZONES[p.zone].name}
                    {needsUbd(l, customers) && ' · UBD'}
                  </span>
                </span>
                <span className="li-qty">
                  {l.done ? l.picked : '–'}/{l.req}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
