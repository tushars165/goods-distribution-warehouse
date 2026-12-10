'use client';

import { Building2, CalendarCheck, Eye, EyeOff, IdCard, Route as RouteIcon, LayoutDashboard, Lock, LogIn, ScanLine, Truck, Wifi, WifiOff } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Splash from '@/components/shell/Splash';
import ThemeToggle from '@/components/shell/ThemeToggle';
import { COMPANY, RUN_INFO, RUNS, SITES } from '@/lib/data';
import { useHydrated, useNow } from '@/lib/hooks';
import { initials } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { SiteCode } from '@/lib/types';

/**
 * Simple picker sign-in for shared iPads: employee ID (typed or scanned from the badge) and a
 * 4-digit PIN on one screen. Names aren't listed, except people who recently used this iPad.
 */
export default function PickerLogin() {
  const hydrated = useHydrated();
  const router = useRouter();
  const user = useStore((s) => s.user);
  const users = useStore((s) => s.users);
  const recent = useStore((s) => s.recent);
  const deviceId = useStore((s) => s.deviceId);
  const site = useStore((s) => s.site);
  const setDeviceSite = useStore((s) => s.setDeviceSite);
  const offline = useStore((s) => s.offline);
  const lockedUntil = useStore((s) => s.lockedUntil);
  const { findPicker, badgeLogin } = useStore.getState();
  const now = useNow(1000);
  const [badge, setBadge] = useState('');
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const pinRef = useRef<HTMLInputElement>(null);
  const idRef = useRef<HTMLInputElement>(null);
  const locked = !!now && lockedUntil > now;

  useEffect(() => {
    if (hydrated && user) router.replace('/picker');
  }, [hydrated, user, router]);

  const submit = (b = badge, p = pin) => {
    if (locked) return;
    if (!b) {
      setError('Enter your employee ID or scan your badge.');
      return idRef.current?.focus();
    }
    const who = findPicker(b);
    if (!who.ok) {
      setError(who.error);
      return idRef.current?.focus();
    }
    if (p.length < 4) {
      setError(p ? 'Your PIN has 4 digits.' : '');
      return pinRef.current?.focus();
    }
    const r = badgeLogin(b, p);
    if (r.ok) router.replace('/picker');
    else {
      setError(r.error);
      setPin('');
      pinRef.current?.focus();
    }
  };

  if (!hydrated) return <Splash />;
  const recentUsers = recent.map((b) => users.find((u) => u.badge === b)).filter((u) => u && u.active) as typeof users;
  const who = badge ? users.find((u) => u.badge === badge) : undefined;

  return (
    <div className="pl2 pl3">
      <aside className="pl3-banner">
        <Image src="/images/warehouse-aisle.jpg" alt="" fill priority sizes="(max-width: 900px) 100vw, 46vw" />
        <Link href="/" className="pl2-brand" aria-label="PickFlow home">
          <span className="brand-mark" aria-hidden>P</span>
          <span>
            <strong>PickFlow</strong>
            <small>Warehouse picker app</small>
          </span>
        </Link>
        <div className="pl3-copy">
          <span className="pl3-eyebrow">{SITES[site].name} · {SITES[site].city}</span>
          <h2>Pick it right the first time.</h2>
          <p>Your tasks, the shortest route and every carton checked, on the iPad in your hand.</p>
          <ul className="pl3-feats">
            <li><ScanLine className="icon" /> Scan to confirm every product</li>
            <li><CalendarCheck className="icon" /> Use-by dates captured as you pick</li>
            <li><RouteIcon className="icon" /> Shortest walk through the warehouse</li>
            <li><WifiOff className="icon" /> Keeps working with no Wi-Fi</li>
          </ul>
        </div>
        <div className="pl3-runs" aria-label="Departures today">
          <span className="pl3-runs-h"><Truck className="icon" /> Departures today</span>
          {SITES[site].runs.map((r) => (
            <span key={r} className="pl3-run">
              <small>{RUNS[r]}</small>
              <b className="num">{RUN_INFO[r].departs}</b>
              <small>{RUN_INFO[r].dock}</small>
            </span>
          ))}
        </div>
      </aside>

      <div className="pl3-side">
      <header className="pl2-top">
        <span className="spacer" />
        <span className="pl2-meta hide-xs">
          <span className="num">{now ? new Date(now).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' }) : '—'}</span>
          <span>{deviceId}</span>
        </span>
        <span className={`chip ${offline ? 'warn' : 'good'}`}>
          {offline ? <WifiOff className="icon" style={{ width: 14 }} /> : <Wifi className="icon" style={{ width: 14 }} />} {offline ? 'Offline' : 'Online'}
        </span>
        <ThemeToggle className="icon-btn round" />
      </header>

      <main className="pl2-main">
        <form
          className="pl2-card"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          <div>
            <h1>Sign in</h1>
            <p className="muted">Start your shift with your employee ID and PIN.</p>
          </div>

          <label className="pl2-site">
            <Building2 className="icon" aria-hidden />
            <span>
              <small>This iPad is at</small>
              <select
                value={site}
                onChange={(e) => {
                  setDeviceSite(e.target.value as SiteCode);
                  setError('');
                }}
                aria-label="Warehouse this iPad is at"
              >
                {(Object.keys(SITES) as SiteCode[]).map((k) => (
                  <option key={k} value={k}>{SITES[k].name} · {SITES[k].city}</option>
                ))}
              </select>
            </span>
          </label>

          {recentUsers.length > 0 && (
            <div className="pl2-recent" aria-label="Recent on this iPad">
              {recentUsers.map((u) => (
                <button
                  key={u.badge}
                  type="button"
                  className={badge === u.badge ? 'on' : ''}
                  onClick={() => {
                    setBadge(u.badge);
                    setError('');
                    pinRef.current?.focus();
                  }}
                >
                  <span className="pl-av">{initials(u.name)}</span>
                  {u.name.split(' ')[0]}
                </button>
              ))}
            </div>
          )}

          <label className="pl2-field">
            <span>Employee ID</span>
            <span className="pl-input">
              <IdCard className="icon" />
              <input
                ref={idRef}
                autoFocus
                inputMode="numeric"
                autoComplete="off"
                name="employee-id"
                data-1p-ignore
                data-lpignore="true"
                placeholder="Type or scan your badge"
                value={badge}
                onChange={(e) => {
                  setBadge(e.target.value.replace(/\D/g, '').slice(0, 8));
                  setError('');
                }}
                onKeyDown={(e) => {
                  // Badge scanners type the ID and press Enter: move on to the PIN.
                  if (e.key === 'Enter' && pin.length < 4) {
                    e.preventDefault();
                    if (badge) pinRef.current?.focus();
                  }
                }}
                aria-invalid={!!error && !who}
              />
              {who ? <span className="pl2-who">{who.name}</span> : <ScanLine className="icon pl-scan" aria-hidden />}
            </span>
          </label>

          <label className="pl2-field">
            <span>PIN</span>
            <span className="pl-input">
              <Lock className="icon" />
              <input
                ref={pinRef}
                type="text"
                className={show ? '' : 'pin-mask'}
                inputMode="numeric"
                name="picker-pin"
                data-1p-ignore
                data-lpignore="true"
                autoComplete="off"
                placeholder="••••"
                value={pin}
                disabled={locked}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPin(v);
                  setError('');
                  if (v.length === 4 && badge) setTimeout(() => submit(badge, v), 80);
                }}
              />
              <button type="button" className="pl2-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide PIN' : 'Show PIN'}>
                {show ? <EyeOff className="icon" /> : <Eye className="icon" />}
              </button>
            </span>
          </label>

          {locked ? (
            <div className="pl-error" role="alert">
              <Lock className="icon" style={{ width: 15, verticalAlign: -2 }} /> Locked after too many attempts. Try again in {Math.ceil((lockedUntil - (now ?? 0)) / 1000)} s.
            </div>
          ) : (
            error && <div className="pl-error" role="alert">{error}</div>
          )}

          <button type="submit" className="btn primary lg block" disabled={locked}>
            <LogIn className="icon" /> Sign in
          </button>

          <div className="pl2-foot small">
            <span className="muted">Forgot your PIN? Ask your supervisor.</span>
            <Link href="/admin/login"><LayoutDashboard className="icon" /> Admin panel</Link>
          </div>
        </form>

        <p className="small muted">{COMPANY} · {SITES[site].name}, {SITES[site].city}</p>
      </main>
      </div>
    </div>
  );
}
