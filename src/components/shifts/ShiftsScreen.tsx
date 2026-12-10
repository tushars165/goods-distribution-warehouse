'use client';

import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { useState } from 'react';
import { Chip, Panel, type Tone } from '@/components/ui';
import { SHIFT_TYPES, SITES } from '@/lib/data';
import { useNow } from '@/lib/hooks';
import { addDays, initials, isoDay, minutesLate, mondayOf, shiftHours } from '@/lib/logic';
import { useCan, useStore } from '@/lib/store';
import type { ShiftCode, SiteCode } from '@/lib/types';

const CODES = Object.keys(SHIFT_TYPES) as ShiftCode[];
const hm = (ms: number) => new Date(ms).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
const hrs = (c: ShiftCode) => shiftHours(SHIFT_TYPES[c].start, SHIFT_TYPES[c].end);

/**
 * Roster: which picker works which shift, week by week. Pickers see the same roster in
 * "My shifts" on the iPad and clock in against it; the allocation list on the dashboard
 * shows who is on shift right now.
 */
export default function ShiftsScreen() {
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const roster = useStore((s) => s.roster);
  const clocks = useStore((s) => s.clocks);
  const rosterSites = useStore((s) => s.rosterSites);
  const view = useStore((s) => s.adminSite);
  const { setShift, copyWeek } = useStore.getState();
  const canEdit = useCan('shifts.manage');
  const now = useNow(30000);
  const [week, setWeek] = useState(() => isoDay(mondayOf(Date.now())));
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(`${week}T12:00`), i));
  const isoDays = days.map(isoDay);
  const today = isoDay(now ?? Date.now());
  const allPickers = users.filter((u) => u.active && (roles[u.role] ?? []).includes('tasks.pick') && !(roles[u.role] ?? []).includes('dashboard.view'));
  // A site view lists everyone allowed to work there; "All sites" lists everyone.
  const pickers = view === 'all' ? allPickers : allPickers.filter((u) => (u.sites ?? [u.homeSite]).includes(view));
  const homeOf = (name: string) => users.find((u) => u.name === name)?.homeSite ?? 'MAIN';
  const siteOf = (name: string, date: string): SiteCode => rosterSites[name]?.[date] ?? homeOf(name);
  /** The shift counts in this view: any site in "All sites", else only shifts worked here. */
  const here = (name: string, date: string) => view === 'all' || siteOf(name, date) === view;

  // Today's attendance
  const att = pickers.map((u) => {
    const rostered = roster[u.name]?.[today];
    const code = rostered && here(u.name, today) ? rostered : undefined;
    const mine = clocks.filter((c) => c.who === u.name && c.date === today && (view === 'all' || c.site === view));
    const open = mine.find((c) => c.out === null);
    const first = mine[0];
    const late = code && first ? minutesLate(first.in, today, SHIFT_TYPES[code].start) : 0;
    const started = code && now ? now > new Date(`${today}T${SHIFT_TYPES[code].start}`).getTime() : false;
    let st: [string, Tone];
    if (open) st = late ? [`In · ${late} min late`, 'warn'] : ['In · on time', 'good'];
    else if (first) st = ['Clocked out', 'neutral'];
    else if (code && started) st = ['Not clocked in', 'bad'];
    else if (code) st = ['Due later', 'info'];
    else if (rostered) st = [`At ${SITES[siteOf(u.name, today)].short} today`, 'neutral'];
    else st = ['Off today', 'neutral'];
    return { u, code, first, open, st, site: first?.site ?? (rostered ? siteOf(u.name, today) : undefined) };
  });
  const rosteredToday = att.filter((a) => a.code).length;
  const inNow = att.filter((a) => a.open).length;
  const lateNow = att.filter((a) => a.open && a.st[1] === 'warn').length;
  const missing = att.filter((a) => a.st[0] === 'Not clocked in').length;

  const shiftWeek = (n: number) => setWeek(isoDay(addDays(new Date(`${week}T12:00`), n * 7)));
  const weekLabel = `${days[0].toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <main className="page">
      <div className="page-head">
        <p className="lede">Build the weekly roster. Pickers see their shifts on the iPad, clock in against them, and supervisors allocate tasks to whoever is on shift.</p>
      </div>

      <div className="kpi-4">
        <div className="kpi"><div className="k-label">Rostered today</div><div className="k-val num">{rosteredToday}</div><div className="k-sub">of {pickers.length} pickers</div></div>
        <div className="kpi"><div className="k-label"><span className="dot good" /> Clocked in now</div><div className="k-val num">{inNow}</div><div className="k-sub">available for tasks</div></div>
        <div className="kpi"><div className="k-label"><span className="dot warn" /> Late today</div><div className="k-val num">{lateNow}</div><div className="k-sub">more than 5 min after start</div></div>
        <div className="kpi"><div className="k-label"><span className="dot bad" /> Not clocked in</div><div className="k-val num">{missing}</div><div className="k-sub">shift has started</div></div>
      </div>

      <div className="stack">
        <Panel
          title={`Weekly roster${view === 'all' ? ' · all sites' : ` · ${SITES[view].name}`}`}
          sub={weekLabel}
          actions={
            <div className="row">
              <button type="button" className="icon-btn" onClick={() => shiftWeek(-1)} aria-label="Previous week"><ChevronLeft className="icon" /></button>
              <button type="button" className="btn" onClick={() => setWeek(isoDay(mondayOf(Date.now())))}>This week</button>
              <button type="button" className="icon-btn" onClick={() => shiftWeek(1)} aria-label="Next week"><ChevronRight className="icon" /></button>
              {canEdit && (
                <button type="button" className="btn" onClick={() => copyWeek(week)} data-tip="Replace this week with last week's shifts">
                  <Copy className="icon" /> Copy last week
                </button>
              )}
            </div>
          }
          flush
        >
          <div className="table-wrap">
            <table className="tbl roster">
              <thead>
                <tr>
                  <th>Picker</th>
                  {days.map((d, i) => (
                    <th key={i} className={isoDays[i] === today ? 'today' : ''}>
                      {d.toLocaleDateString('en-AU', { weekday: 'short' })}
                      <div className="num">{d.getDate()}</div>
                    </th>
                  ))}
                  <th className="r">Hours</th>
                </tr>
              </thead>
              <tbody>
                {pickers.map((u) => {
                  const row = roster[u.name] ?? {};
                  const total = isoDays.reduce((a, d) => a + (row[d] && here(u.name, d) ? hrs(row[d]) : 0), 0);
                  return (
                    <tr key={u.id}>
                      <td>
                        <span className="row" style={{ flexWrap: 'nowrap' }}>
                          <span className="avatar" aria-hidden>{initials(u.name)}</span>
                          <strong style={{ whiteSpace: 'nowrap' }}>{u.name}</strong>
                        </span>
                      </td>
                      {isoDays.map((d) => {
                        const where = siteOf(u.name, d);
                        const away = !!row[d] && !here(u.name, d); // working at another site that day
                        const code = away ? undefined : row[d];
                        return (
                          <td key={d} className={d === today ? 'today' : ''}>
                            <select
                              className={`roster-cell ${code ? `s-${code}` : 'off'}`}
                              value={code ?? ''}
                              disabled={!canEdit}
                              onChange={(e) => setShift(u.name, d, (e.target.value || null) as ShiftCode | null, view === 'all' ? where : view)}
                              aria-label={`${u.name} on ${d}`}
                              data-tip={away ? `${SHIFT_TYPES[row[d]].label} shift at ${SITES[where].name}. Choosing a shift here moves them.` : undefined}
                            >
                              <option value="">Off</option>
                              {CODES.map((c) => (
                                <option key={c} value={c}>{SHIFT_TYPES[c].label} {SHIFT_TYPES[c].start}</option>
                              ))}
                            </select>
                            {away && <span className="roster-away">@ {SITES[where].short}</span>}
                            {!away && code && where !== homeOf(u.name) && <span className="roster-away visit">@ {SITES[where].short}</span>}
                          </td>
                        );
                      })}
                      <td className="r num"><strong>{total.toFixed(1)}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                {CODES.map((c) => (
                  <tr key={c}>
                    <td className="small"><span className={`roster-key s-${c}`} /> {SHIFT_TYPES[c].label} cover</td>
                    {isoDays.map((d) => {
                      const n = pickers.filter((u) => roster[u.name]?.[d] === c && here(u.name, d)).length;
                      return <td key={d} className={`num small ${d === today ? 'today' : ''} ${n ? '' : 'muted'}`}>{n || '–'}</td>;
                    })}
                    <td />
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
          <div className="legend" style={{ padding: '10px 18px 14px' }}>
            {CODES.map((c) => (
              <span key={c}><i className={`s-${c}`} /> {SHIFT_TYPES[c].label} {SHIFT_TYPES[c].start}–{SHIFT_TYPES[c].end} ({hrs(c)} h)</span>
            ))}
          </div>
        </Panel>

        <Panel title={`Attendance today${view === 'all' ? '' : ` · ${SITES[view].name}`}`} sub={new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })} flush>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Picker</th><th>Shift</th><th>Site</th><th>Clocked in</th><th>Clocked out</th><th>Device</th><th>Status</th></tr>
              </thead>
              <tbody>
                {att.map(({ u, code, first, st, site }) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{code ? <Chip tone={SHIFT_TYPES[code].tone}>{SHIFT_TYPES[code].label} {SHIFT_TYPES[code].start}–{SHIFT_TYPES[code].end}</Chip> : <span className="muted">Off</span>}</td>
                    <td className="small">{site ? SITES[site].short : '—'}</td>
                    <td className="num">{first ? hm(first.in) : '—'}</td>
                    <td className="num">{first?.out ? hm(first.out) : '—'}</td>
                    <td className="small muted">{first?.device ?? '—'}</td>
                    <td><Chip tone={st[1]}>{st[0]}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="callout">
          <h3>How shifts connect to picking</h3>
          <ul>
            <li>The roster above is the source of truth. Each picker sees it on the iPad under <strong>My shifts</strong>, as a month calendar.</li>
            <li>Pickers clock in and out on the iPad. The time is checked against the rostered start: more than 5 minutes after counts as late.</li>
            <li>On the dashboard, the picker list in <strong>Pick tasks</strong> marks who is clocked in, on shift but not in, or off, so work goes to people who are here.</li>
            <li>Clock-outs pause any running task, so productivity reports only count active picking time.</li>
            <li>Pick a warehouse at the top to roster it. Only pickers allowed at that site are listed; a shift chosen there is worked at that site, and “@ North” marks a day someone works away from their home site.</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
