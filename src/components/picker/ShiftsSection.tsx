'use client';

import { ChevronLeft, ChevronRight, LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Chip } from '@/components/ui';
import { SHIFT_TYPES, SITES } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { addDays, atTime, fmtDuration, isoDay, minutesLate, mondayOf, shiftHours } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { ShiftCode } from '@/lib/types';
import { hm, useMyShift } from './shared';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Big clock-in / clock-out card for today. Used on the dashboard too. */
export function ClockCard({ compact }: { compact?: boolean }) {
  const { shift, open, todays, today, shiftSite, here, siteName } = useMyShift();
  const elsewhere = !!shiftSite && shiftSite !== here;
  const { clockIn, clockOut, setSection } = useStore.getState();
  const now = useNow(1000);
  const worked = todays.reduce((a, c) => a + ((c.out ?? now ?? c.in) - c.in), 0);
  const late = open && shift ? minutesLate(todays[0]?.in ?? open.in, today, shift.start) : 0;
  const startsIn = shift && now ? Math.round((atTime(today, shift.start) - now) / 60000) : null;

  return (
    <section className={`clockcard ${open ? 'on' : ''} ${compact ? 'compact' : ''}`} aria-label="Today's shift">
      <div className="clockcard-info">
        <span className="clockcard-k">{open ? 'On shift' : 'Today'}</span>
        <strong>{shift ? `${shift.label} shift · ${shift.start}–${shift.end}` : 'No shift rostered today'}</strong>
        {shiftSite && (
          <span className={`small ${elsewhere ? 'late' : 'muted'}`}>
            {elsewhere ? `Rostered at ${siteName(shiftSite)} today · this iPad is at ${siteName(here)}` : `At ${siteName(shiftSite)}`}
          </span>
        )}
        <span className="small muted">
          {open
            ? <>Clocked in at {hm(todays[0]?.in ?? open.in)}{open.site !== here ? ` (${siteName(open.site)})` : ''}{late ? <> · <span className="late">{late} min late</span></> : ' · on time'}</>
            : todays.length
              ? `Clocked out · ${fmtDuration(worked)} worked today`
              : shift && startsIn !== null
                ? startsIn > 0 ? `Starts in ${startsIn >= 60 ? `${Math.floor(startsIn / 60)}h ${startsIn % 60}m` : `${startsIn} min`}` : 'Your shift has started'
                : 'You can still clock in if your supervisor asked you to work.'}
        </span>
      </div>
      {open && <span className="clockcard-timer num" aria-label="Time on shift">{fmtDuration(worked)}</span>}
      <div className="row">
        {compact && (
          <button type="button" className="btn ghost" onClick={() => setSection('shifts')}>My shifts</button>
        )}
        {open ? (
          <button type="button" className="btn lg" onClick={clockOut}><LogOut className="icon" /> Clock out</button>
        ) : (
          <button type="button" className="btn lg primary" onClick={clockIn}><LogIn className="icon" /> Clock in</button>
        )}
      </div>
    </section>
  );
}

export default function ShiftsSection() {
  const { roster, user, siteOn, home, siteName } = useMyShift();
  const clocks = useStore((s) => s.clocks);
  const now = useNow(60000) ?? Date.now();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [picked, setPicked] = useState(() => isoDay(Date.now()));
  const today = isoDay(now);

  // Six-week grid starting on the Monday on or before the 1st.
  const start = mondayOf(month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const mine = clocks.filter((c) => c.who === user);
  const worked = (date: string) => mine.filter((c) => c.date === date).reduce((a, c) => a + ((c.out ?? now) - c.in), 0);

  const week = Array.from({ length: 7 }, (_, i) => isoDay(addDays(mondayOf(now), i)));
  const weekRostered = week.reduce((a, d) => a + (roster[d] ? shiftHours(SHIFT_TYPES[roster[d]].start, SHIFT_TYPES[roster[d]].end) : 0), 0);
  const weekWorked = week.reduce((a, d) => a + worked(d), 0) / 3600000;
  const weekShifts = week.filter((d) => roster[d]).length;

  const pc = roster[picked] as ShiftCode | undefined;
  const pClocks = mine.filter((c) => c.date === picked);

  return (
    <div className="stack">
      <div className="pk-head">
        <p className="small">Your roster comes from your supervisor. Clock in when you arrive and out when you leave.</p>
      </div>

      <ClockCard />

      <div className="pk-stats">
        <div><span><strong>{weekShifts}</strong><small>shifts this week</small></span></div>
        <div><span><strong>{weekRostered.toFixed(1)} h</strong><small>rostered this week</small></span></div>
        <div><span><strong>{weekWorked.toFixed(1)} h</strong><small>clocked this week</small></span></div>
      </div>

      <div className="pk-home">
        <div className="panel cal">
          <div className="panel-h">
            <h2>{month.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })}</h2>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft className="icon" /></button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const d = new Date();
                  setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setPicked(isoDay(d));
                }}
              >
                Today
              </button>
              <button type="button" className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight className="icon" /></button>
            </div>
          </div>
          <div className="panel-b">
            <div className="cal-grid" role="grid" aria-label="Shift calendar">
              {WEEKDAYS.map((w) => <span key={w} className="cal-wd" role="columnheader">{w}</span>)}
              {days.map((d) => {
                const iso = isoDay(d);
                const code = roster[iso];
                const out = d.getMonth() !== month.getMonth();
                const w = worked(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    role="gridcell"
                    className={`cal-day ${out ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === picked ? 'sel' : ''}`}
                    aria-selected={iso === picked}
                    aria-label={`${d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}: ${code ? `${SHIFT_TYPES[code].label} shift` : 'off'}`}
                    onClick={() => setPicked(iso)}
                  >
                    <span className="cal-n">{d.getDate()}</span>
                    {code ? (
                      <span className={`cal-shift s-${code}`}>
                        <b>{SHIFT_TYPES[code].label}</b>
                        <small>{siteOn(iso) !== home ? `@ ${SITES[siteOn(iso)].short}` : SHIFT_TYPES[code].start}</small>
                      </span>
                    ) : (
                      <span className="cal-off">Off</span>
                    )}
                    {w > 0 && <span className="cal-dot" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="legend" style={{ marginTop: 12 }}>
              {(Object.keys(SHIFT_TYPES) as ShiftCode[]).map((c) => (
                <span key={c}><i className={`s-${c}`} /> {SHIFT_TYPES[c].label} {SHIFT_TYPES[c].start}–{SHIFT_TYPES[c].end}</span>
              ))}
              <span><i className="dot-worked" /> Clocked</span>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-h">
            <h2>{new Date(`${picked}T12:00`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            {picked === today && <Chip tone="accent">Today</Chip>}
          </div>
          <div className="panel-b stack">
            {pc ? (
              <div className={`shift-detail s-${pc}`}>
                <strong>{SHIFT_TYPES[pc].label} shift</strong>
                <span className="num">{SHIFT_TYPES[pc].start} – {SHIFT_TYPES[pc].end}</span>
                <small>{siteName(siteOn(picked))} · {shiftHours(SHIFT_TYPES[pc].start, SHIFT_TYPES[pc].end).toFixed(1)} h incl. 30 min break</small>
              </div>
            ) : (
              <p className="muted">Day off.</p>
            )}
            <h3 className="pk-h">Clock record</h3>
            {pClocks.length ? (
              <ul className="clock-list">
                {pClocks.map((c) => {
                  const late = pc ? minutesLate(c.in, picked, SHIFT_TYPES[pc].start) : 0;
                  return (
                    <li key={c.id}>
                      <span className="num"><b>In</b> {hm(c.in)}</span>
                      <span className="num"><b>Out</b> {c.out ? hm(c.out) : '—'}</span>
                      <span className="small muted">{SITES[c.site]?.short ?? ''}</span>
                      <span className="num">{fmtDuration((c.out ?? now) - c.in)}</span>
                      {late > 0 ? <Chip tone="warn">{late} min late</Chip> : <Chip tone="good">On time</Chip>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="small muted">{picked > today ? 'Upcoming shift.' : 'No clock-ins recorded.'}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
